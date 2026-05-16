import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

export async function barathonsRoutes(app: FastifyInstance) {
  // GET /barathons — barathons de l'utilisateur
  app.get("/barathons", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathons = await prisma.barathon.findMany({
      where: { createdById: session.user.id },
      include: { stops: { include: { place: true }, orderBy: { orderIndex: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
    return barathons;
  });

  // GET /barathons/:id
  app.get<{ Params: { id: string } }>("/barathons/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({
      where: { id: request.params.id },
      include: { stops: { include: { place: true }, orderBy: { orderIndex: "asc" } } },
    });
    if (!barathon) return reply.status(404).send({ error: "Barathon introuvable" });
    if (barathon.createdById !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });
    return barathon;
  });

  // POST /barathons — créer un barathon avec ses stops
  app.post<{
    Body: {
      name: string;
      stops: { placeId: string }[];
      groupId?: string;
    };
  }>("/barathons", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { name, stops, groupId } = request.body;

    if (groupId) {
      const member = await prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId: session.user.id } },
      });
      if (!member) return reply.status(403).send({ error: "Non membre de ce groupe" });
    }
    if (!name?.trim()) return reply.status(400).send({ error: "Nom requis" });
    if (!stops?.length) return reply.status(400).send({ error: "Au moins un stop requis" });

    // Vérifier que les places existent
    const placeIds = stops.map((s) => s.placeId);
    const places = await prisma.place.findMany({ where: { id: { in: placeIds } } });
    if (places.length !== placeIds.length) return reply.status(400).send({ error: "Un ou plusieurs lieux introuvables" });

    const barathon = await prisma.barathon.create({
      data: {
        name: name.trim(),
        createdById: session.user.id,
        groupId: groupId ?? null,
        status: "draft",
        stops: {
          create: stops.map((s, i) => ({
            placeId: s.placeId,
            orderIndex: i,
            done: false,
          })),
        },
      },
      include: { stops: { include: { place: true }, orderBy: { orderIndex: "asc" } } },
    });
    return reply.status(201).send(barathon);
  });

  // PATCH /barathons/:id — renommer, changer le statut, remplacer les étapes, ou (ré)assigner un groupe
  app.patch<{
    Params: { id: string };
    Body: {
      name?: string;
      status?: "draft" | "active" | "completed";
      stops?: { placeId: string }[];
      groupId?: string | null;
    };
  }>("/barathons/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({ where: { id: request.params.id } });
    if (!barathon) return reply.status(404).send({ error: "Introuvable" });
    if (barathon.createdById !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });

    const { name, status, stops, groupId } = request.body;

    // Si on (ré)assigne un groupe, vérifier que l'user en est membre
    if (groupId !== undefined && groupId !== null) {
      const isMember = await prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId: session.user.id } },
      });
      if (!isMember) return reply.status(403).send({ error: "Tu n'es pas membre de ce groupe" });
    }

    // Si on remplace les stops, vérifier que les places existent
    if (stops) {
      if (stops.length === 0) return reply.status(400).send({ error: "Au moins une étape requise" });
      const placeIds = stops.map((s) => s.placeId);
      const places = await prisma.place.findMany({ where: { id: { in: placeIds } } });
      if (places.length !== placeIds.length) return reply.status(400).send({ error: "Lieu introuvable" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (stops) {
        // Remplacer toutes les étapes (préserve done=true pour les places qui restent)
        const existing = await tx.barathonStop.findMany({ where: { barathonId: request.params.id } });
        const doneMap = new Map(existing.map((s) => [s.placeId, s.done]));
        await tx.barathonStop.deleteMany({ where: { barathonId: request.params.id } });
        await tx.barathonStop.createMany({
          data: stops.map((s, i) => ({
            barathonId: request.params.id,
            placeId: s.placeId,
            orderIndex: i,
            done: doneMap.get(s.placeId) ?? false,
          })),
        });
      }
      return tx.barathon.update({
        where: { id: request.params.id },
        data: {
          ...(name ? { name } : {}),
          ...(status ? { status } : {}),
          ...(groupId !== undefined ? { groupId } : {}),
        },
        include: { stops: { include: { place: true }, orderBy: { orderIndex: "asc" } } },
      });
    });
    return updated;
  });

  // PATCH /barathons/:id/stops/:stopId — marquer un stop comme fait
  app.patch<{
    Params: { id: string; stopId: string };
    Body: { done: boolean };
  }>("/barathons/:id/stops/:stopId", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({ where: { id: request.params.id } });
    if (!barathon || barathon.createdById !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });

    const stop = await prisma.barathonStop.update({
      where: { id: request.params.stopId },
      data: { done: request.body.done },
      include: { place: true },
    });
    return stop;
  });

  // GET /barathons/:id/participants — liste participants (créateur + invités)
  app.get<{ Params: { id: string } }>("/barathons/:id/participants", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({
      where: { id: request.params.id },
      include: {
        createdBy:    { select: { id: true, name: true, image: true } },
        participants: { include: { user: { select: { id: true, name: true, image: true } } } },
      },
    });
    if (!barathon) return reply.status(404).send({ error: "Introuvable" });

    const isAuthorized =
      barathon.createdById === session.user.id ||
      barathon.participants.some((p) => p.userId === session.user.id);
    if (!isAuthorized) return reply.status(403).send({ error: "Accès refusé" });

    const participants = [
      { ...barathon.createdBy, isCreator: true },
      ...barathon.participants
        .filter((p) => p.userId !== barathon.createdById)
        .map((p) => ({ ...p.user, isCreator: false })),
    ];
    return participants;
  });

  // POST /barathons/:id/participants — ajouter un ami au barathon
  app.post<{ Params: { id: string }; Body: { userId: string } }>("/barathons/:id/participants", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({ where: { id: request.params.id } });
    if (!barathon) return reply.status(404).send({ error: "Introuvable" });
    if (barathon.createdById !== session.user.id) return reply.status(403).send({ error: "Seul le créateur peut inviter" });

    const targetId = request.body.userId;
    if (!targetId) return reply.status(400).send({ error: "userId requis" });

    // Doit être ami avec la cible
    const areFriends = await prisma.friendship.findFirst({
      where: {
        status: "accepted",
        OR: [
          { requesterId: session.user.id, receiverId: targetId },
          { requesterId: targetId, receiverId: session.user.id },
        ],
      },
    });
    if (!areFriends) return reply.status(403).send({ error: "Tu n'es pas ami avec cette personne" });

    const participant = await prisma.barathonParticipant.upsert({
      where: { barathonId_userId: { barathonId: barathon.id, userId: targetId } },
      create: { barathonId: barathon.id, userId: targetId },
      update: {},
      include: { user: { select: { id: true, name: true, image: true } } },
    });
    return reply.status(201).send({ ...participant.user, isCreator: false });
  });

  // DELETE /barathons/:id/participants/:userId
  app.delete<{ Params: { id: string; userId: string } }>("/barathons/:id/participants/:userId", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({ where: { id: request.params.id } });
    if (!barathon) return reply.status(404).send({ error: "Introuvable" });
    // Créateur peut retirer n'importe qui ; un participant peut se retirer lui-même
    const isCreator = barathon.createdById === session.user.id;
    const isSelf    = request.params.userId === session.user.id;
    if (!isCreator && !isSelf) return reply.status(403).send({ error: "Accès refusé" });

    await prisma.barathonParticipant.delete({
      where: { barathonId_userId: { barathonId: barathon.id, userId: request.params.userId } },
    }).catch(() => {});
    return reply.status(204).send();
  });

  // DELETE /barathons/:id
  app.delete<{ Params: { id: string } }>("/barathons/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const barathon = await prisma.barathon.findUnique({ where: { id: request.params.id } });
    if (!barathon) return reply.status(404).send({ error: "Introuvable" });
    if (barathon.createdById !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });

    await prisma.barathon.delete({ where: { id: request.params.id } });
    return reply.status(204).send();
  });
}
