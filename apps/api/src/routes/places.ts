import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

export async function placesRoutes(app: FastifyInstance) {
  // GET /places — tous les pins de l'utilisateur connecté
  app.get("/places", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const places = await prisma.place.findMany({
      where: { createdById: session.user.id },
      orderBy: { createdAt: "desc" },
    });
    return places;
  });

  // POST /places — ajouter un pin
  app.post<{
    Body: {
      name: string;
      type: string;
      lat: number;
      lng: number;
      address?: string;
    };
  }>("/places", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { name, type, lat, lng, address } = request.body;
    if (!name || !lat || !lng) {
      return reply.status(400).send({ error: "Champs manquants" });
    }

    const place = await prisma.place.create({
      data: {
        name,
        type: type as any,
        lat,
        lng,
        address,
        createdById: session.user.id,
      },
    });
    return reply.status(201).send(place);
  });

  // DELETE /places/:id — supprimer un pin
  app.delete<{ Params: { id: string } }>("/places/:id", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const place = await prisma.place.findUnique({
      where: { id: request.params.id },
    });

    if (!place) return reply.status(404).send({ error: "Lieu introuvable" });
    if (place.createdById !== session.user.id) {
      return reply.status(403).send({ error: "Accès refusé" });
    }

    await prisma.place.delete({ where: { id: request.params.id } });
    return reply.status(204).send();
  });
}
