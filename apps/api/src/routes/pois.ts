import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { auth } from "../lib/auth.js";
import { cellsInRadius, scheduleRefreshIfNeeded, CELL_TTL_MS } from "../lib/overpass.js";

export async function poisRoutes(app: FastifyInstance) {
  /**
   * GET /api/pois?lat=…&lng=…&radius=…
   * Retourne les POIs en cache autour d'un point, et déclenche un refresh en background
   * pour les cellules stales (> 7 jours) ou jamais fetchées.
   */
  app.get<{ Querystring: { lat?: string; lng?: string; radius?: string } }>("/pois", async (request, reply) => {
    const session = await auth.api.getSession({ headers: request.headers as any });
    if (!session) return reply.status(401).send({ error: "Non authentifié" });

    const lat = parseFloat(request.query.lat ?? "");
    const lng = parseFloat(request.query.lng ?? "");
    const radius = Math.min(50_000, Math.max(500, parseInt(request.query.radius ?? "25000", 10)));
    if (!isFinite(lat) || !isFinite(lng)) {
      return reply.status(400).send({ error: "lat et lng requis" });
    }

    const cellIds = cellsInRadius(lat, lng, radius);

    // Récupérer en parallèle : POIs dans le radius + état des cellules
    const [cells, pois] = await Promise.all([
      prisma.poiCell.findMany({ where: { id: { in: cellIds } } }),
      prisma.poiSnapshot.findMany({
        where: { cellId: { in: cellIds } },
        select: { osmId: true, name: true, type: true, lat: true, lng: true, address: true },
      }),
    ]);

    // Filtrer les POIs vraiment dans le radius (les cellules dépassent le disque)
    const radiusDegLng = radius / (111_000 * Math.max(0.1, Math.cos(lat * Math.PI / 180)));
    const radiusDegLat = radius / 111_000;
    const inRadius = pois.filter((p) => {
      const dLat = (p.lat - lat) / radiusDegLat;
      const dLng = (p.lng - lng) / radiusDegLng;
      return dLat * dLat + dLng * dLng <= 1;
    });

    // Si des cellules sont stales/inconnues, lancer un refresh asynchrone
    const now = Date.now();
    const knownMap = new Map(cells.map((c) => [c.id, c.refreshedAt?.getTime() ?? 0]));
    const staleCells = cellIds.filter((id) => {
      const ts = knownMap.get(id);
      return !ts || now - ts > CELL_TTL_MS;
    });
    if (staleCells.length > 0) {
      console.log(`[POIs] ${staleCells.length} cellule(s) à refresh en background`);
      scheduleRefreshIfNeeded(prisma, staleCells);
    }

    // Métadonnées : combien de cellules fraîches sur le total
    const freshCount = cellIds.length - staleCells.length;

    // Renvoyer le format que le frontend attend : { id, name, type, lat, lng, address }
    return {
      pois: inRadius.map((p) => ({
        id: p.osmId,
        name: p.name,
        type: p.type,
        lat: p.lat,
        lng: p.lng,
        address: p.address ?? undefined,
      })),
      stats: {
        totalCells: cellIds.length,
        freshCells: freshCount,
        refreshing: staleCells.length,
      },
    };
  });
}
