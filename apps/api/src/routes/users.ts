import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export async function usersRoutes(app: FastifyInstance) {
  // GET /users/me — récupérer mon profil étendu (avec username)
  app.get("/users/me", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, image: true, username: true },
    });
    if (!user) return reply.status(404).send({ error: "Introuvable" });
    return user;
  });

  // PATCH /users/me/username — choisir/changer son username
  app.patch<{ Body: { username: string } }>("/users/me/username", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const username = request.body.username?.trim().toLowerCase();
    if (!username) return reply.status(400).send({ error: "Username requis" });
    if (!USERNAME_REGEX.test(username)) {
      return reply.status(400).send({ error: "3-20 caractères, minuscules, chiffres et _ uniquement" });
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing && existing.id !== session.user.id) {
      return reply.status(409).send({ error: "Username déjà pris" });
    }

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { username },
      select: { id: true, name: true, email: true, image: true, username: true },
    });
    return updated;
  });

  // GET /users/search?q= — recherche par username, name, ou email
  app.get<{ Querystring: { q?: string } }>("/users/search", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const q = (request.query.q ?? "").trim().toLowerCase();
    if (q.length < 2) return [];

    const users = await prisma.user.findMany({
      where: {
        AND: [
          { id: { not: session.user.id } },
          {
            OR: [
              { username: { contains: q, mode: "insensitive" } },
              { name:     { contains: q, mode: "insensitive" } },
              { email:    { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      },
      select: { id: true, name: true, username: true, image: true },
      take: 12,
    });
    return users;
  });

  // GET /users/:id/public — profil public d'un user (stats + relation à toi + nb potes)
  app.get<{ Params: { id: string } }>("/users/:id/public", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const user = await prisma.user.findUnique({
      where: { id: request.params.id },
      select: {
        id: true, name: true, username: true, image: true,
        _count: { select: { places: true, visits: true, barathons: true } },
      },
    });
    if (!user) return reply.status(404).send({ error: "Introuvable" });

    // Compteur de potes (amitiés acceptées dans les deux sens)
    const potesCount = await prisma.friendship.count({
      where: {
        status: "accepted",
        OR: [{ requesterId: user.id }, { receiverId: user.id }],
      },
    });

    let relation: "self" | "friend" | "pending_sent" | "pending_received" | "none" = "none";
    if (user.id === session.user.id) relation = "self";
    else {
      const fs = await prisma.friendship.findFirst({
        where: {
          OR: [
            { requesterId: session.user.id, receiverId: user.id },
            { requesterId: user.id, receiverId: session.user.id },
          ],
        },
      });
      if (fs?.status === "accepted") relation = "friend";
      else if (fs?.status === "pending") {
        relation = fs.requesterId === session.user.id ? "pending_sent" : "pending_received";
      }
    }

    return {
      id: user.id,
      name: user.name,
      username: user.username,
      image: user.image,
      stats: {
        placesCount: user._count.places,
        visitsCount: user._count.visits,
        barathonsCount: user._count.barathons,
        potesCount,
      },
      relation,
    };
  });

  // PATCH /users/me/avatar — uploader une nouvelle photo de profil (dataURL ≤ 700 ko)
  app.patch<{ Body: { image: string | null } }>("/users/me/avatar", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const { image } = request.body;

    if (image === null) {
      const updated = await prisma.user.update({
        where: { id: session.user.id },
        data: { image: null },
        select: { id: true, name: true, email: true, image: true, username: true },
      });
      return updated;
    }

    if (typeof image !== "string" || !image.startsWith("data:image/")) {
      return reply.status(400).send({ error: "Image invalide (dataURL attendue)" });
    }
    // Limite ~700 ko (la chaîne base64 est ~33% plus longue que le binaire)
    if (image.length > 950_000) {
      return reply.status(413).send({ error: "Image trop grosse (max ~700 ko)" });
    }

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { image },
      select: { id: true, name: true, email: true, image: true, username: true },
    });
    return updated;
  });
}
