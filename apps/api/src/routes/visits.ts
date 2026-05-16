import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

export async function visitsRoutes(app: FastifyInstance) {
  // GET /visits?placeId=xxx — visites d'un lieu par l'utilisateur connecté
  app.get<{ Querystring: { placeId?: string } }>("/visits", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { placeId } = request.query;
    const visits = await prisma.visit.findMany({
      where: {
        userId: session.user.id,
        ...(placeId ? { placeId } : {}),
      },
      include: { place: { select: { id: true, name: true, type: true } } },
      orderBy: { visitedAt: "desc" },
    });
    return visits;
  });

  // POST /visits — enregistrer une visite
  app.post<{
    Body: { placeId: string; rating?: number; note?: string; visitedAt?: string };
  }>("/visits", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { placeId, rating, note, visitedAt, groupId } = request.body as any;
    if (!placeId) return reply.status(400).send({ error: "placeId requis" });
    if (rating !== undefined && (rating < 1 || rating > 5)) {
      return reply.status(400).send({ error: "Note entre 1 et 5" });
    }

    const visit = await prisma.visit.create({
      data: {
        userId: session.user.id,
        placeId,
        rating,
        note,
        groupId: groupId ?? null,
        visitedAt: visitedAt ? new Date(visitedAt) : new Date(),
      },
    });
    return reply.status(201).send(visit);
  });

  // DELETE /visits/:id
  app.delete<{ Params: { id: string } }>("/visits/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const visit = await prisma.visit.findUnique({ where: { id: request.params.id } });
    if (!visit) return reply.status(404).send({ error: "Visite introuvable" });
    if (visit.userId !== session.user.id) return reply.status(403).send({ error: "Accès refusé" });

    await prisma.visit.delete({ where: { id: request.params.id } });
    return reply.status(204).send();
  });
}
