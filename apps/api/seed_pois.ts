import { prisma } from "./src/lib/prisma.js";
import { refreshCell, cellsInRadius } from "./src/lib/overpass.js";

async function main() {
  const lat = 48.67, lng = -4.01;
  const cells = cellsInRadius(lat, lng, 25000);
  console.log(`${cells.length} cellules à fetcher autour de ${lat},${lng}`);
  let total = 0;
  for (const cellId of cells) {
    await refreshCell(prisma, cellId);
    const c = await prisma.poiCell.findUnique({ where: { id: cellId } });
    total += c?.poiCount ?? 0;
  }
  console.log(`Total POIs en BDD pour cette zone : ${total}`);
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
