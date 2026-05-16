import type { PlaceType } from "@nightmap/types";
import { T } from "@/lib/theme";

const FILTERS: { label: string; value: PlaceType | "all"; emoji: string }[] = [
  { label: "Tous",       value: "all",         emoji: "✨" },
  { label: "Bars",       value: "bar",         emoji: "🍺" },
  { label: "Cocktails",  value: "cocktail_bar", emoji: "🍸" },
  { label: "Clubs",      value: "nightclub",   emoji: "🎵" },
  { label: "Rooftops",   value: "rooftop",     emoji: "🌆" },
  { label: "Caves",      value: "beer_hall",   emoji: "🍻" },
];

interface MapFiltersProps {
  active: PlaceType | "all";
  onChange: (v: PlaceType | "all") => void;
}

export default function MapFilters({ active, onChange }: MapFiltersProps) {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-hide px-1 py-0.5">
      {FILTERS.map((f) => (
        <button
          key={f.value}
          onClick={() => onChange(f.value)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all shrink-0"
          style={active === f.value
            ? {
                background: `linear-gradient(135deg, ${T.violet}, ${T.magenta})`,
                color: "#fff",
                border: `1px solid ${T.violet}99`,
                boxShadow: `0 0 14px ${T.violet}55`,
              }
            : {
                background: T.surface,
                color: T.textDim,
                border: `1px solid ${T.border}`,
                backdropFilter: "blur(16px)",
              }
          }
        >
          <span>{f.emoji}</span>
          {f.label}
        </button>
      ))}
    </div>
  );
}
