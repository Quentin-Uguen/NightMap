import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

const include = {
  members: {
    include: { user: { select: { id: true, name: true, image: true } } },
    orderBy: { joinedAt: "asc" as const },
  },
  _count: { select: { barathons: true } },
};

export async function groupsRoutes(app: FastifyInstance) {
  // GET /groups
  app.get("/groups", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const memberships = await prisma.groupMember.findMany({
      where: { userId: session.user.id },
      include: { group: { include } },
    });
    return memberships.map((m) => ({ ...m.group, role: m.role }));
  });

  // POST /groups
  app.post<{ Body: { name: string } }>("/groups", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { name } = request.body;
    if (!name?.trim()) return reply.status(400).send({ error: "Nom requis" });

    const group = await prisma.group.create({
      data: {
        name: name.trim(),
        createdById: session.user.id,
        members: { create: { userId: session.user.id, role: "admin" } },
      },
      include,
    });
    return reply.status(201).send({ ...group, role: "admin" });
  });

  // POST /groups/join
  app.post<{ Body: { inviteCode: string } }>("/groups/join", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { inviteCode } = request.body;
    if (!inviteCode?.trim()) return reply.status(400).send({ error: "Code requis" });

    const group = await prisma.group.findUnique({ where: { inviteCode: inviteCode.trim() } });
    if (!group) return reply.status(404).send({ error: "Code invalide" });

    const existing = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId: session.user.id } },
    });
    if (existing) return reply.status(400).send({ error: "Déjà membre de ce groupe" });

    await prisma.groupMember.create({
      data: { groupId: group.id, userId: session.user.id, role: "member" },
    });

    const updated = await prisma.group.findUnique({ where: { id: group.id }, include });
    return { ...updated, role: "member" };
  });

  // DELETE /groups/:id/leave
  app.delete<{ Params: { id: string } }>("/groups/:id/leave", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: request.params.id, userId: session.user.id } },
    });
    if (!member) return reply.status(404).send({ error: "Non membre" });

    if (member.role === "admin") {
      const count = await prisma.groupMember.count({ where: { groupId: request.params.id } });
      if (count === 1) {
        await prisma.group.delete({ where: { id: request.params.id } });
        return reply.status(204).send();
      }
    }

    await prisma.groupMember.delete({
      where: { groupId_userId: { groupId: request.params.id, userId: session.user.id } },
    });
    return reply.status(204).send();
  });

  // GET /groups/:id/places — lieux visités par les membres du groupe
  app.get<{ Params: { id: string } }>("/groups/:id/places", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: request.params.id, userId: session.user.id } },
    });
    if (!member) return reply.status(403).send({ error: "Accès refusé" });

    const members = await prisma.groupMember.findMany({
      where: { groupId: request.params.id },
      select: { userId: true },
    });
    const userIds = members.map((m) => m.userId);

    const places = await prisma.place.findMany({
      where: { visits: { some: { userId: { in: userIds } } } },
      include: {
        visits: {
          where: { userId: { in: userIds } },
          include: { user: { select: { id: true, name: true, image: true } } },
          orderBy: { visitedAt: "desc" },
          take: 5,
        },
      },
    });
    return places;
  });

  // POST /groups/:id/invite — invite directe d'un ami (sans code)
  app.post<{ Params: { id: string }; Body: { userId: string } }>("/groups/:id/invite", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: request.params.id, userId: session.user.id } },
    });
    if (!member) return reply.status(403).send({ error: "Accès refusé" });

    const targetId = request.body.userId;
    if (!targetId) return reply.status(400).send({ error: "userId requis" });

    // Doit être ami avec la cible
    const friendship = await prisma.friendship.findFirst({
      where: {
        status: "accepted",
        OR: [
          { requesterId: session.user.id, receiverId: targetId },
          { requesterId: targetId, receiverId: session.user.id },
        ],
      },
    });
    if (!friendship) return reply.status(403).send({ error: "Vous n'êtes pas amis" });

    const existing = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: request.params.id, userId: targetId } },
    });
    if (existing) return reply.status(409).send({ error: "Déjà membre" });

    const added = await prisma.groupMember.create({
      data: { groupId: request.params.id, userId: targetId, role: "member" },
      include: { user: { select: { id: true, name: true, image: true } } },
    });
    return reply.status(201).send({
      userId: added.userId,
      role: added.role,
      joinedAt: added.joinedAt,
      user: added.user,
    });
  });

  // GET /groups/:id/barathons — barathons assignés à ce groupe (ou disponibles pour l'admin)
  app.get<{ Params: { id: string }; Querystring: { available?: string } }>("/groups/:id/barathons", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: request.params.id, userId: session.user.id } },
    });
    if (!member) return reply.status(403).send({ error: "Accès refusé" });

    if (request.query.available === "1") {
      // Mes barathons non encore assignés à ce groupe
      const list = await prisma.barathon.findMany({
        where: {
          createdById: session.user.id,
          OR: [{ groupId: null }, { groupId: { not: request.params.id } }],
        },
        include: { stops: { include: { place: true }, orderBy: { orderIndex: "asc" } } },
        orderBy: { createdAt: "desc" },
      });
      return list;
    }

    const list = await prisma.barathon.findMany({
      where: { groupId: request.params.id },
      include: { stops: { include: { place: true }, orderBy: { orderIndex: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
    return list;
  });

  // DELETE /groups/:id
  app.delete<{ Params: { id: string } }>("/groups/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const group = await prisma.group.findUnique({ where: { id: request.params.id } });
    if (!group) return reply.status(404).send({ error: "Introuvable" });
    if (group.createdById !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });

    await prisma.group.delete({ where: { id: request.params.id } });
    return reply.status(204).send();
  });
}
