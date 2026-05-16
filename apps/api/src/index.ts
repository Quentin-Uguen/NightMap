import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import websocket from "@fastify/websocket";
import { auth } from "./lib/auth.js";
import { placesRoutes } from "./routes/places.js";
import { visitsRoutes } from "./routes/visits.js";
import { barathonsRoutes } from "./routes/barathons.js";
import { groupsRoutes } from "./routes/groups.js";
import { statsRoutes } from "./routes/stats.js";
import { friendsRoutes } from "./routes/friends.js";
import { liveRoutes } from "./routes/live.js";
import { usersRoutes } from "./routes/users.js";

const app = Fastify({ logger: true });

const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:5173";
const PORT = Number(process.env.PORT ?? 3001);

await app.register(cors, {
  origin: FRONTEND_URL,
  credentials: true,
});

await app.register(cookie);
await app.register(websocket);

// Déléguer les routes Better Auth via l'API Web Fetch
// (toNodeHandler consomme request.raw après que Fastify a déjà lu le stream)
app.all("/api/auth/*", async (request, reply) => {
  // Preflight CORS
  if (request.method === "OPTIONS") {
    return reply
      .header("Access-Control-Allow-Origin", FRONTEND_URL)
      .header("Access-Control-Allow-Credentials", "true")
      .header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
      .header("Access-Control-Allow-Headers", "Content-Type, Authorization")
      .status(204)
      .send();
  }

  // Reconstruire un Web Request à partir du body déjà parsé par Fastify
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (value !== undefined) {
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body != null;
  const webRequest = new Request(`http://localhost:${PORT}${request.url}`, {
    method: request.method,
    headers,
    body: hasBody ? JSON.stringify(request.body) : undefined,
  });

  const response = await auth.handler(webRequest);

  reply
    .header("Access-Control-Allow-Origin", FRONTEND_URL)
    .header("Access-Control-Allow-Credentials", "true")
    .status(response.status);

  response.headers.forEach((value, key) => reply.header(key, value));

  const buf = await response.arrayBuffer();
  return reply.send(buf.byteLength > 0 ? Buffer.from(buf) : null);
});

await app.register(placesRoutes, { prefix: "/api" });
await app.register(visitsRoutes, { prefix: "/api" });
await app.register(barathonsRoutes, { prefix: "/api" });
await app.register(groupsRoutes, { prefix: "/api" });
await app.register(statsRoutes, { prefix: "/api" });
await app.register(friendsRoutes, { prefix: "/api" });
await app.register(usersRoutes, { prefix: "/api" });
await app.register(liveRoutes);

const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: "0.0.0.0" });
