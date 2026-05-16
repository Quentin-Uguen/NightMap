import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

export async function friendsRoutes(app: FastifyInstance) {
  // GET /friends — liste des amitiés acceptées
  app.get("/friends", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });
    const userId = session.user.id;

    const friendships = await prisma.friendship.findMany({
      where: {
        status: "accepted",
        OR: [{ requesterId: userId }, { receiverId: userId }],
      },
      include: {
        requester: { select: { id: true, name: true, email: true, image: true } },
        receiver:  { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Renvoyer un format aplati { id (friendshipId), friend: {...} }
    return friendships.map((f) => ({
      id: f.id,
      since: f.updatedAt,
      friend: f.requesterId === userId ? f.receiver : f.requester,
    }));
  });

  // GET /friends/requests — demandes reçues en attente
  app.get("/friends/requests", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const requests = await prisma.friendship.findMany({
      where: { receiverId: session.user.id, status: "pending" },
      include: { requester: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { createdAt: "desc" },
    });

    return requests.map((r) => ({ id: r.id, sentAt: r.createdAt, from: r.requester }));
  });

  // GET /friends/sent — demandes envoyées en attente
  app.get("/friends/sent", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const sent = await prisma.friendship.findMany({
      where: { requesterId: session.user.id, status: "pending" },
      include: { receiver: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { createdAt: "desc" },
    });

    return sent.map((r) => ({ id: r.id, sentAt: r.createdAt, to: r.receiver }));
  });

  // POST /friends/request — envoyer une demande par email, username ou userId
  app.post<{ Body: { email?: string; username?: string; userId?: string } }>("/friends/request", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { userId, username, email } = request.body;
    let receiver = null as Awaited<ReturnType<typeof prisma.user.findUnique>> | null;
    if (userId) {
      receiver = await prisma.user.findUnique({ where: { id: userId } });
    } else if (username) {
      receiver = await prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } });
    } else if (email) {
      const e = email.trim().toLowerCase();
      if (e === session.user.email.toLowerCase()) return reply.status(400).send({ error: "Tu ne peux pas t'ajouter toi-même" });
      receiver = await prisma.user.findUnique({ where: { email: e } });
    } else {
      return reply.status(400).send({ error: "userId, username ou email requis" });
    }
    if (!receiver) return reply.status(404).send({ error: "Utilisateur introuvable" });
    if (receiver.id === session.user.id) return reply.status(400).send({ error: "Tu ne peux pas t'ajouter toi-même" });

    // Existe déjà dans un sens ou l'autre ?
    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: session.user.id, receiverId: receiver.id },
          { requesterId: receiver.id, receiverId: session.user.id },
        ],
      },
    });
    if (existing) {
      if (existing.status === "accepted") return reply.status(409).send({ error: "Vous êtes déjà amis" });
      if (existing.requesterId === session.user.id) return reply.status(409).send({ error: "Demande déjà envoyée" });
      // Demande croisée → accepter direct
      const accepted = await prisma.friendship.update({
        where: { id: existing.id },
        data: { status: "accepted" },
        include: { requester: { select: { id: true, name: true, email: true, image: true } } },
      });
      return reply.status(200).send({ id: accepted.id, accepted: true, friend: accepted.requester });
    }

    const friendship = await prisma.friendship.create({
      data: { requesterId: session.user.id, receiverId: receiver.id, status: "pending" },
      include: { receiver: { select: { id: true, name: true, email: true, image: true } } },
    });
    return reply.status(201).send({ id: friendship.id, to: friendship.receiver });
  });

  // POST /friends/:id/accept
  app.post<{ Params: { id: string } }>("/friends/:id/accept", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const friendship = await prisma.friendship.findUnique({ where: { id: request.params.id } });
    if (!friendship) return reply.status(404).send({ error: "Demande introuvable" });
    if (friendship.receiverId !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });
    if (friendship.status !== "pending") return reply.status(400).send({ error: "Déjà traitée" });

    const updated = await prisma.friendship.update({
      where: { id: friendship.id },
      data: { status: "accepted" },
      include: { requester: { select: { id: true, name: true, email: true, image: true } } },
    });
    return { id: updated.id, friend: updated.requester };
  });

  // DELETE /friends/:id — refuser, retirer ou annuler une demande
  app.delete<{ Params: { id: string } }>("/friends/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const friendship = await prisma.friendship.findUnique({ where: { id: request.params.id } });
    if (!friendship) return reply.status(404).send({ error: "Introuvable" });
    if (friendship.requesterId !== session.user.id && friendship.receiverId !== session.user.id) {
      return reply.status(403).send({ error: "Accès refusé" });
    }

    await prisma.friendship.delete({ where: { id: friendship.id } });
    return reply.status(204).send();
  });
}
