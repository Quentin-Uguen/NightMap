-- PoiSnapshot : cache des POIs Overpass
CREATE TABLE "PoiSnapshot" (
    "osmId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "PlaceType" NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "address" TEXT,
    "cellId" TEXT NOT NULL,
    "refreshedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PoiSnapshot_pkey" PRIMARY KEY ("osmId")
);
CREATE INDEX "PoiSnapshot_cellId_idx" ON "PoiSnapshot"("cellId");
CREATE INDEX "PoiSnapshot_lat_lng_idx" ON "PoiSnapshot"("lat", "lng");

-- PoiCell : métadonnées de refresh par cellule de grille
CREATE TABLE "PoiCell" (
    "id" TEXT NOT NULL,
    "refreshedAt" TIMESTAMP(3),
    "poiCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "PoiCell_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PoiCell_refreshedAt_idx" ON "PoiCell"("refreshedAt");
