import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

export async function statsRoutes(app: FastifyInstance) {
  app.get("/stats", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const userId = session.user.id;

    const [placesCount, visitsCount, barathonsCompleted, groupsCount, recentVisits] =
      await Promise.all([
        prisma.place.count({ where: { createdById: userId } }),
        prisma.visit.count({ where: { userId } }),
        prisma.barathon.count({ where: { createdById: userId, status: "completed" } }),
        prisma.groupMember.count({ where: { userId } }),
        prisma.visit.findMany({
          where: { userId },
          take: 10,
          orderBy: { visitedAt: "desc" },
          include: { place: { select: { id: true, name: true, type: true } } },
        }),
      ]);

    return { placesCount, visitsCount, barathonsCompleted, groupsCount, recentVisits };
  });
}
