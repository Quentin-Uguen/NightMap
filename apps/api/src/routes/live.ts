import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

// Type minimal compatible avec @fastify/websocket — pas besoin du package "ws"
interface WSLike {
  readyState: number;
  OPEN: number;
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
  on: (event: "message" | "close", cb: (...args: any[]) => void) => void;
}

interface Conn {
  ws: WSLike;
  userId: string;
  user: { id: string; name: string; image: string | null };
  lastPosition?: { lat: number; lng: number; ts: number };
}
const rooms = new Map<string, Set<Conn>>();

function broadcast(barathonId: string, payload: unknown, exceptUserId?: string) {
  const room = rooms.get(barathonId);
  if (!room) return;
  const data = JSON.stringify(payload);
  for (const conn of room) {
    if (exceptUserId && conn.userId === exceptUserId) continue;
    if (conn.ws.readyState === conn.ws.OPEN) {
      try { conn.ws.send(data); } catch { /* ignore */ }
    }
  }
}

export async function liveRoutes(app: FastifyInstance) {
  // WS /ws/barathon/:id — partage de position temps réel entre participants
  app.get<{ Params: { id: string } }>("/ws/barathon/:id", { websocket: true }, async (socket, req) => {
    const barathonId = req.params.id;

    const session = await auth.api.getSession({ headers: req.headers as any });
    if (!session) {
      socket.close(4001, "Non authentifié");
      return;
    }

    const barathon = await prisma.barathon.findUnique({
      where: { id: barathonId },
      include: { participants: true },
    });
    if (!barathon) { socket.close(4004, "Barathon introuvable"); return; }

    const isAllowed =
      barathon.createdById === session.user.id ||
      barathon.participants.some((p) => p.userId === session.user.id);
    if (!isAllowed) { socket.close(4003, "Accès refusé"); return; }

    if (barathon.status !== "active") { socket.close(4002, "Barathon non actif"); return; }

    const userRecord = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, image: true },
    });
    if (!userRecord) { socket.close(4004, "Utilisateur introuvable"); return; }

    const conn: Conn = { ws: socket as unknown as WSLike, userId: session.user.id, user: userRecord };

    let room = rooms.get(barathonId);
    if (!room) { room = new Set(); rooms.set(barathonId, room); }
    room.add(conn);

    // Envoyer au nouveau l'état actuel (dernières positions connues des autres)
    for (const other of room) {
      if (other.userId === conn.userId) continue;
      if (other.lastPosition) {
        socket.send(JSON.stringify({
          type: "peer_position",
          user: other.user,
          ...other.lastPosition,
        }));
      } else {
        socket.send(JSON.stringify({ type: "peer_joined", user: other.user }));
      }
    }

    // Notifier les autres qu'un nouveau participant arrive
    broadcast(barathonId, { type: "peer_joined", user: userRecord }, session.user.id);

    socket.on("message", (raw: Buffer | string) => {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg?.type === "position" && typeof msg.lat === "number" && typeof msg.lng === "number") {
        const pos = { lat: msg.lat, lng: msg.lng, ts: Date.now() };
        conn.lastPosition = pos;
        broadcast(barathonId, { type: "peer_position", user: userRecord, ...pos }, session.user.id);
      }
    });

    socket.on("close", () => {
      const r = rooms.get(barathonId);
      if (!r) return;
      r.delete(conn);
      if (r.size === 0) rooms.delete(barathonId);
      else broadcast(barathonId, { type: "peer_left", userId: session.user.id });
    });
  });
}
