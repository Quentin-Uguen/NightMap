import type { Place } from "@nightmap/types";
import { PLACE_TYPE_LABELS, PLACE_TYPE_COLORS } from "@/lib/utils";
import { T } from "@/lib/theme";

interface PlaceCardProps {
  place: Place;
  userLocation?: [number, number] | null; // [lng, lat]
  onClose: () => void;
  onDetail: () => void;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLng = (lng2 - lng1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export default function PlaceCard({ place, userLocation, onClose, onDetail }: PlaceCardProps) {
  const color = PLACE_TYPE_COLORS[place.type] ?? PLACE_TYPE_COLORS.other;
  const letter = place.name[0]?.toUpperCase() ?? "?";

  const distance =
    userLocation != null
      ? formatDistance(haversineKm(userLocation[1], userLocation[0], place.lat, place.lng))
      : null;

  return (
    <div
      className="absolute bottom-28 left-4 right-4 z-20"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <div
        style={{
          background: T.surface,
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: `1px solid ${T.border}`,
          borderRadius: 20,
          padding: 14,
          display: "flex",
          gap: 12,
          alignItems: "center",
          boxShadow: `0 0 32px ${T.cyan}33, 0 12px 30px rgba(0,0,0,.5)`,
        }}
      >
        {/* Avatar lettre — fidèle au design */}
        <div style={{
          width: 52, height: 52, borderRadius: 14, flexShrink: 0,
          background: `linear-gradient(135deg, ${color.hex}, ${T.violet})`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 28, fontWeight: 900, color: "#fff",
          boxShadow: `0 0 16px ${color.hex}88`,
        }}>
          {letter}
        </div>

        {/* Infos */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {place.name}
            </span>
            <span style={{
              background: `${T.cyan}22`, color: T.cyan,
              fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 4, letterSpacing: 0.3,
              flexShrink: 0,
            }}>
              OUVERT
            </span>
          </div>
          <div style={{ fontSize: 12, color: T.textDim, marginTop: 2 }}>
            {PLACE_TYPE_LABELS[place.type]}{distance ? ` · ${distance}` : ""}
          </div>
          {/* Étoiles */}
          <div style={{ display: "flex", gap: 1, marginTop: 4, alignItems: "center" }}>
            {[1,2,3,4].map(i => (
              <span key={i} style={{ color: T.magenta, fontSize: 12, textShadow: `0 0 6px ${T.magenta}` }}>★</span>
            ))}
            <span style={{ color: T.textMute, fontSize: 12 }}>★</span>
          </div>
        </div>

        {/* Bouton fermer */}
        <button
          onClick={onClose}
          style={{
            width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
            background: "rgba(255,255,255,.05)",
            border: `1px solid ${T.border}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={T.textMute} strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12"/>
          </svg>
        </button>

        {/* Bouton détail — circle gradient fidèle au design */}
        <button
          onClick={onDetail}
          style={{
            width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
            background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: `0 0 12px ${T.magenta}`,
            cursor: "pointer",
            transition: "transform .15s",
            border: "none",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6"/>
          </svg>
        </button>
      </div>
    </div>
  );
}
