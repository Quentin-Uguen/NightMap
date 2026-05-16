import { Sun, Moon } from "lucide-react";
import { T, useTheme } from "@/lib/theme";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useReverseGeocode } from "@/hooks/useReverseGeocode";

const BtnStyle: React.CSSProperties = {
  width: 44, height: 44, borderRadius: 14,
  background: T.surface,
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
  border: `1px solid ${T.border}`,
  display: "flex", alignItems: "center", justifyContent: "center",
  boxShadow: T.shadow,
  flexShrink: 0,
  cursor: "pointer",
};

interface NavbarProps {
  /** @deprecated la ville est désormais résolue globalement via géoloc ; conservé pour compat éventuelle */
  city?: string;
}

export default function Navbar({ city }: NavbarProps) {
  const { theme, toggle } = useTheme();
  const { position, permission, retry } = useGeolocation();
  const { data: detectedCity } = useReverseGeocode(position);
  // Si l'override est passé, on l'utilise. Sinon, ville détectée ou null (loader).
  // On n'affiche "Paris" que si la permission est explicitement refusée et qu'aucune ville n'a été résolue.
  const displayCity = city ?? detectedCity ?? (permission === "denied" ? "Position bloquée" : null);
  const isLocating = !displayCity && permission !== "denied";

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4"
      style={{ height: 56, paddingTop: "env(safe-area-inset-top)", background: "transparent" }}
    >
      {/* Ville (à gauche) */}
      <button
        onClick={permission === "denied" ? retry : undefined}
        style={{
          ...BtnStyle,
          width: "auto",
          padding: "0 14px",
          gap: 8,
          boxShadow: T.shadowCyan,
          cursor: permission === "denied" ? "pointer" : "default",
        }}
        title={permission === "denied" ? "Activer la géolocalisation" : undefined}
      >
        {isLocating ? (
          <>
            <span style={{
              width: 14, height: 14, borderRadius: "50%",
              border: `2px solid ${T.cyan}`,
              borderTopColor: "transparent",
              animation: "spin 0.8s linear infinite",
              display: "inline-block",
            }}/>
            <span style={{ fontSize: 11, color: T.textDim, whiteSpace: "nowrap" }}>localisation…</span>
          </>
        ) : (
          <>
            <span style={{
              width: 8, height: 8, borderRadius: "50%",
              background: permission === "denied" ? "#f87171" : T.cyan,
              boxShadow: `0 0 8px ${permission === "denied" ? "#f87171" : T.cyan}`,
              flexShrink: 0,
              display: "inline-block",
            }}/>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.text, whiteSpace: "nowrap", maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>
              {displayCity}
            </span>
          </>
        )}
      </button>

      {/* Toggle thème (à droite) */}
      <button
        onClick={toggle}
        aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
        style={{
          ...BtnStyle,
          boxShadow: theme === "dark"
            ? `0 0 14px rgba(168,85,247,.25)`
            : `0 0 14px rgba(252,211,77,.35)`,
        }}
      >
        {theme === "dark" ? (
          <Sun size={20} color="#fbbf24" strokeWidth={2.2} />
        ) : (
          <Moon size={20} color={T.violet} strokeWidth={2.2} />
        )}
      </button>
    </header>
  );
}
