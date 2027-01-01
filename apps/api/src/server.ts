import Fastify, { type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { Pool } from "pg";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { healthResponseSchema } from "@alpha/contracts";

const scrypt = promisify(scryptCallback);
const app = Fastify({ logger: true, bodyLimit: 32 * 1024 });
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 10, ...(process.env.DATABASE_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {}) }) : null;
const jwtSecret = process.env.JWT_SECRET && Buffer.byteLength(process.env.JWT_SECRET, "utf8") >= 32 ? new TextEncoder().encode(process.env.JWT_SECRET) : null;
const emailSchema = z.string().trim().email().max(254).transform(v => v.toLowerCase());
const registerSchema = z.object({ email: emailSchema, password: z.string().min(12).max(128), displayName: z.string().trim().min(2).max(60) });
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
const chatSchema = z.object({ conversationId: z.string().uuid().optional(), message: z.string().trim().min(1).max(12000) });
type AuthUser = { id: string; email: string; displayName: string };
type AuthRequest = FastifyRequest & { user?: AuthUser };

function infrastructure() {
  if (!pool || !jwtSecret) throw new Error("Database and JWT secret must be configured");
  return { db: pool, secret: jwtSecret };
}
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64) as Buffer;
  return salt.toString("hex") + ":" + key.toString("hex");
}
async function verifyPassword(password: string, stored: string) {
  const parts = stored.split(":");
  if (!parts[0] || !parts[1]) return false;
  const expected = Buffer.from(parts[1], "hex");
  const actual = await scrypt(password, Buffer.from(parts[0], "hex"), expected.length) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
async function createToken(user: AuthUser, secret: Uint8Array) {
  return new SignJWT({ email: user.email, displayName: user.displayName }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("7d").sign(secret);
}
async function authenticate(request: AuthRequest, reply: any) {
  const { secret } = infrastructure();
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return reply.code(401).send({ error: "Authentication required" });
  try {
    const result = await jwtVerify(header.slice(7), secret);
    if (!result.payload.sub || typeof result.payload.email !== "string" || typeof result.payload.displayName !== "string") throw new Error("Invalid token");
    request.user = { id: result.payload.sub, email: result.payload.email, displayName: result.payload.displayName };
  } catch {
    return reply.code(401).send({ error: "Invalid or expired session" });
  }
}
function currentUser(request: AuthRequest): AuthUser {
  if (!request.user) throw new Error("Authenticated user missing");
  return request.user;
}

await app.register(helmet);
await app.register(cors, { origin: (process.env.WEB_ORIGIN ?? "http://localhost:3000").split(",").map(v => v.trim()) });
await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });

app.get("/health", async (_request, reply) => {
  let database = false;
  if (pool) try { await pool.query("SELECT 1"); database = true; } catch { database = false; }
  const payload = healthResponseSchema.parse({ status: "ok", service: "alpha-api", timestamp: new Date().toISOString() });
  const authConfigured = Boolean(jwtSecret);
  return reply.code(database && authConfigured ? 200 : 503).send({ ...payload, database, authenticationConfigured: authConfigured, modelConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_MODEL) });
});
app.get("/", async () => ({ name: "ALPHA AI API", status: "core-foundation" }));

app.post("/v1/auth/register", { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } }, async (request, reply) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid registration details", details: parsed.error.flatten() });
  const { db, secret } = infrastructure();
  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const result = await db.query<{ id: string; email: string; display_name: string }>("INSERT INTO users (email, password_hash, display_name) VALUES ($1, $2, $3) RETURNING id, email, display_name", [parsed.data.email, passwordHash, parsed.data.displayName]);
    const row = result.rows[0]!;
    const user = { id: row.id, email: row.email, displayName: row.display_name };
    return reply.code(201).send({ token: await createToken(user, secret), user });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return reply.code(409).send({ error: "An account with this email already exists" });
    request.log.error(error);
    return reply.code(500).send({ error: "Could not create account" });
  }
});
app.post("/v1/auth/login", { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } }, async (request, reply) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid login details" });
  const { db, secret } = infrastructure();
  const result = await db.query<{ id: string; email: string; display_name: string; password_hash: string }>("SELECT id, email, display_name, password_hash FROM users WHERE email = $1", [parsed.data.email]);
  const row = result.rows[0];
  if (!row || !(await verifyPassword(parsed.data.password, row.password_hash))) return reply.code(401).send({ error: "Email or password is incorrect" });
  const user = { id: row.id, email: row.email, displayName: row.display_name };
  return { token: await createToken(user, secret), user };
});
app.get("/v1/me", { preHandler: authenticate }, async request => ({ user: currentUser(request as AuthRequest) }));
app.get("/v1/conversations", { preHandler: authenticate }, async request => {
  const { db } = infrastructure();
  const result = await db.query("SELECT id, title, created_at, updated_at FROM conversations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100", [currentUser(request as AuthRequest).id]);
  return { conversations: result.rows };
});
app.get("/v1/conversations/:id/messages", { preHandler: authenticate }, async (request, reply) => {
  const parsed = z.object({ id: z.string().uuid() }).safeParse(request.params);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid conversation ID" });
  const { db } = infrastructure();
  const user = currentUser(request as AuthRequest);
  const owner = await db.query("SELECT id FROM conversations WHERE id = $1 AND user_id = $2", [parsed.data.id, user.id]);
  if (!owner.rowCount) return reply.code(404).send({ error: "Conversation not found" });
  const result = await db.query("SELECT id, role, content, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at", [parsed.data.id]);
  return { messages: result.rows };
});
app.post("/v1/chat", { preHandler: authenticate, config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
  const parsed = chatSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid chat message", details: parsed.error.flatten() });
  const { db } = infrastructure();
  const user = currentUser(request as AuthRequest);
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  const baseUrl = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  if (!apiKey || !model) return reply.code(503).send({ error: "AI provider is not configured. Add AI_API_KEY and AI_MODEL to the server environment." });
  let conversationId = parsed.data.conversationId;
  if (conversationId) {
    const owned = await db.query("SELECT id FROM conversations WHERE id = $1 AND user_id = $2", [conversationId, user.id]);
    if (!owned.rowCount) return reply.code(404).send({ error: "Conversation not found" });
  } else {
    const created = await db.query<{ id: string }>("INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING id", [user.id, parsed.data.message.slice(0, 72)]);
    conversationId = created.rows[0]!.id;
  }
  const history = await db.query<{ role: "user" | "assistant"; content: string }>("SELECT role, content FROM (SELECT role, content, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 29) recent ORDER BY created_at ASC", [conversationId]);
  try {
    const response = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + apiKey },
      body: JSON.stringify({ model, messages: [{ role: "system", content: "You are ALPHA AI, a capable and honest assistant. Be clear about limitations. Never claim an external action was completed unless a tool confirms it." }, ...history.rows, { role: "user", content: parsed.data.message }] }),
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok) {
      request.log.error({ status: response.status }, "AI provider request failed");
      return reply.code(502).send({ error: "The AI provider could not complete the request. Try again shortly." });
    }
    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return reply.code(502).send({ error: "The AI provider returned an empty response" });
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("INSERT INTO messages (conversation_id, role, content) VALUES ($1, 'user', $2), ($1, 'assistant', $3)", [conversationId, parsed.data.message, answer]);
      await client.query("UPDATE conversations SET updated_at = NOW() WHERE id = $1 AND user_id = $2", [conversationId, user.id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    return { conversationId, message: { role: "assistant", content: answer } };
  } catch (error) {
    request.log.error(error);
    return reply.code(502).send({ error: "Chat request failed. Check provider availability and server configuration." });
  }
});

try {
  await app.listen({ port: Number(process.env.API_PORT ?? 4000), host: process.env.API_HOST ?? "0.0.0.0" });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
