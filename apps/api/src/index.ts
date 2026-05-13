import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import { auth } from "./lib/auth.js";
import { placesRoutes } from "./routes/places.js";
import { toNodeHandler } from "better-auth/node";
import type { IncomingMessage, ServerResponse } from "http";

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: process.env.FRONTEND_URL ?? "http://localhost:5173",
  credentials: true,
});

await app.register(cookie);

// Déléguer toutes les routes /api/auth/* à Better Auth
const betterAuthHandler = toNodeHandler(auth);
app.all("/api/auth/*", (request, reply) => {
  return new Promise<void>((resolve) => {
    betterAuthHandler(
      request.raw as IncomingMessage,
      reply.raw as ServerResponse,
    );
    reply.raw.on("finish", resolve);
  });
});

await app.register(placesRoutes, { prefix: "/api" });

const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: "0.0.0.0" });
