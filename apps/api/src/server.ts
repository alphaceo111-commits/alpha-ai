import Fastify, { type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { createClient, type SupabaseClient, type User as SupabaseUser } from "@supabase/supabase-js";
import { z } from "zod";
import { healthResponseSchema } from "@alpha/contracts";

const app = Fastify({ logger: true, bodyLimit: 32 * 1024 });
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
const chatSchema = z.object({ conversationId: z.string().uuid().optional(), message: z.string().trim().min(1).max(12000) });
type AuthRequest = FastifyRequest & { user?: SupabaseUser; db?: SupabaseClient };
function client() {
  if (!url || !key) throw new Error("Supabase URL and publishable key must be configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
function context(request: AuthRequest) {
  if (!request.user || !request.db) throw new Error("Authenticated user missing");
  return { user: request.user, db: request.db };
}
async function authenticate(request: AuthRequest, reply: any) {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return reply.code(401).send({ error: "Authentication required" });
  try {
    const token = header.slice(7);
    const authClient = client();
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user?.email) return reply.code(401).send({ error: "Invalid or expired session" });
    request.user = data.user;
    request.db = createClient(url!, key!, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  } catch { return reply.code(401).send({ error: "Invalid or expired session" }); }
}

await app.register(helmet);
await app.register(cors, { origin: (process.env.WEB_ORIGIN ?? "http://localhost:3000").split(",").map(v => v.trim()) });
await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });

app.get("/health", async (_request, reply) => {
  const configured = Boolean(url && key);
  const payload = healthResponseSchema.parse({ status: "ok", service: "alpha-api", timestamp: new Date().toISOString() });
  return reply.code(configured ? 200 : 503).send({ ...payload, supabaseConfigured: configured, modelConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_MODEL) });
});
app.get("/", async () => ({ name: "ALPHA AI API", status: "supabase-auth-foundation" }));

app.get("/v1/me", { preHandler: authenticate }, async request => {
  const { user, db } = context(request as AuthRequest);
  const { data, error } = await db.from("profiles").select("id,email,display_name").eq("id", user.id).maybeSingle();
  if (error) throw error;
  return { user: { id: user.id, email: user.email, displayName: data?.display_name ?? user.user_metadata?.display_name ?? user.email!.split("@")[0] } };
});
app.get("/v1/conversations", { preHandler: authenticate }, async request => {
  const { user, db } = context(request as AuthRequest);
  const { data, error } = await db.from("conversations").select("id,title,created_at,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(100);
  if (error) throw error;
  return { conversations: data ?? [] };
});
app.get("/v1/conversations/:id/messages", { preHandler: authenticate }, async (request, reply) => {
  const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid conversation ID" });
  const { db } = context(request as AuthRequest);
  const { data, error } = await db.from("messages").select("id,role,content,created_at").eq("conversation_id", parsed.data.id).order("created_at", { ascending: true });
  if (error) throw error;
  return { messages: data ?? [] };
});
app.post("/v1/chat", { preHandler: authenticate, config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
  const parsed = chatSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid chat message", details: parsed.error.flatten() });
  const { user, db } = context(request as AuthRequest);
  const apiKey = process.env.AI_API_KEY, model = process.env.AI_MODEL;
  const baseUrl = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  if (!apiKey || !model) return reply.code(503).send({ error: "AI provider is not configured. Add AI_API_KEY and AI_MODEL to the server environment." });
  let conversationId = parsed.data.conversationId;
  if (conversationId) {
    const { data, error } = await db.from("conversations").select("id").eq("id", conversationId).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!data) return reply.code(404).send({ error: "Conversation not found" });
  } else {
    const { data, error } = await db.from("conversations").insert({ user_id: user.id, title: parsed.data.message.slice(0, 72) }).select("id").single();
    if (error) throw error;
    conversationId = data.id;
  }
  const { data: history, error: historyError } = await db.from("messages").select("role,content,created_at").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(29);
  if (historyError) throw historyError;
  try {
    const response = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + apiKey },
      body: JSON.stringify({ model, messages: [
        { role: "system", content: "You are ALPHA AI, a capable and honest assistant. Be clear about limitations. Never claim an external action was completed unless a tool confirms it." },
        ...(history ?? []).reverse().map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
        { role: "user", content: parsed.data.message },
      ] }),
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok) { request.log.error({ status: response.status }, "AI provider request failed"); return reply.code(502).send({ error: "The AI provider could not complete the request. Try again shortly." }); }
    const result = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const answer = result.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return reply.code(502).send({ error: "The AI provider returned an empty response" });
    const { error: insertError } = await db.from("messages").insert([
      { conversation_id: conversationId, role: "user", content: parsed.data.message },
      { conversation_id: conversationId, role: "assistant", content: answer },
    ]);
    if (insertError) throw insertError;
    const { error: updateError } = await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("user_id", user.id);
    if (updateError) throw updateError;
    return { conversationId, message: { role: "assistant", content: answer } };
  } catch (error) { request.log.error(error); return reply.code(502).send({ error: "Chat request failed. Check provider availability and server configuration." }); }
});
try { await app.listen({ port: Number(process.env.API_PORT ?? 4000), host: process.env.API_HOST ?? "0.0.0.0" }); }
catch (error) { app.log.error(error); process.exit(1); }
