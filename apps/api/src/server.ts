import Fastify from "fastify";
import cors from "@fastify/cors";
import { healthResponseSchema } from "@alpha/contracts";

const app = Fastify({ logger: true });
const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "0.0.0.0";

await app.register(cors, {
  origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
});

app.get("/health", async (_request, reply) => {
  const payload = healthResponseSchema.parse({
    status: "ok",
    service: "alpha-api",
    timestamp: new Date().toISOString(),
  });
  return reply.code(200).send(payload);
});

app.get("/", async () => ({
  name: "ALPHA AI API",
  status: "foundation",
  message: "Core API is running. Model providers are not connected yet.",
}));

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
