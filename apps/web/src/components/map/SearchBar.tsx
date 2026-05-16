import { useState, useRef, useEffect } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { PLACE_TYPE_EMOJI } from "@/lib/utils";
import { T } from "@/lib/theme";

interface Suggestion {
  mapbox_id: string;
  name: string;
  full_address?: string;
  place_formatted?: string;
  maki?: string;
  poi_category_ids?: string[];
}

interface SearchBarProps {
  userLocation: [number, number] | null;
  onSelectResult: (lng: number, lat: number, name: string) => void;
}

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN ?? "";

// Session token stable par montage du composant (requis par l'API Search Box)
function newSessionToken() {
  return crypto.randomUUID();
}

function placeEmoji(cats?: string[]): string {
  if (!cats) return "📍";
  if (cats.some((c) => c.includes("nightclub") || c.includes("club"))) return PLACE_TYPE_EMOJI.nightclub;
  if (cats.some((c) => c.includes("cocktail"))) return PLACE_TYPE_EMOJI.cocktail_bar;
  if (cats.some((c) => c.includes("bar") || c.includes("pub"))) return PLACE_TYPE_EMOJI.bar;
  if (cats.some((c) => c.includes("rooftop"))) return PLACE_TYPE_EMOJI.rooftop;
  if (cats.some((c) => c.includes("beer"))) return PLACE_TYPE_EMOJI.beer_hall;
  return "🍸";
}

export default function SearchBar({ userLocation, onSelectResult }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionTokenRef = useRef(newSessionToken());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          q: query,
          access_token: MAPBOX_TOKEN,
          session_token: sessionTokenRef.current,
          language: "fr",
          limit: "6",
          types: "poi",
        });
        if (userLocation) {
          params.set("proximity", `${userLocation[0]},${userLocation[1]}`);
        }
        const res = await fetch(
          `https://api.mapbox.com/search/searchbox/v1/suggest?${params}`
        );
        const data = await res.json();
        setSuggestions(data.suggestions ?? []);
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 350);
  }, [query, userLocation]);

  async function handleSelect(suggestion: Suggestion) {
    // Retrieve pour obtenir les coordonnées
    const params = new URLSearchParams({
      access_token: MAPBOX_TOKEN,
      session_token: sessionTokenRef.current,
    });
    const res = await fetch(
      `https://api.mapbox.com/search/searchbox/v1/retrieve/${suggestion.mapbox_id}?${params}`
    );
    const data = await res.json();
    const coords = data.features?.[0]?.geometry?.coordinates as [number, number] | undefined;
    if (!coords) return;

    onSelectResult(coords[0], coords[1], suggestion.name);
    setQuery(suggestion.name);
    setOpen(false);
    setSuggestions([]);
    // Nouveau session token après sélection (bonne pratique API)
    sessionTokenRef.current = newSessionToken();
  }

  function handleClear() {
    setQuery("");
    setSuggestions([]);
    setOpen(false);
    inputRef.current?.focus();
  }

  return (
    <div className="relative w-full max-w-sm">
      <div className="flex items-center gap-2 glass rounded-2xl px-3 py-2.5 transition-colors shadow-card">
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: T.violet }} />
        ) : (
          <Search className="w-4 h-4 shrink-0" style={{ color: T.textMute }} />
        )}
        <input
          ref={inputRef}
          type="text"
          className="flex-1 bg-transparent text-sm outline-none"
          style={{ color: T.text }}
          placeholder="Chercher un bar, une boîte…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
        />
        {query && (
          <button onClick={handleClear} style={{ color: T.textMute }}>
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 glass rounded-2xl overflow-hidden shadow-card z-10">
          {suggestions.map((s) => (
            <button
              key={s.mapbox_id}
              className="w-full flex items-start gap-3 px-4 py-3 transition-colors text-left"
              onClick={() => handleSelect(s)}
            >
              <span className="text-lg shrink-0 mt-0.5">
                {placeEmoji(s.poi_category_ids)}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: T.text }}>{s.name}</p>
                <p className="text-xs truncate" style={{ color: T.textMute }}>
                  {s.full_address ?? s.place_formatted}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
