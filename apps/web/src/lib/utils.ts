import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const PLACE_TYPE_COLORS: Record<string, { bg: string; glow: string; hex: string; gradient: string; darkHex: string }> = {
  bar:          { bg: "bg-neon-purple",  glow: "shadow-neon-purple",  hex: "#A855F7", gradient: "linear-gradient(135deg,#C084FC,#A855F7)", darkHex: "#7C3AED" },
  cocktail_bar: { bg: "bg-neon-pink",    glow: "shadow-neon-pink",    hex: "#EC4899", gradient: "linear-gradient(135deg,#F472B6,#EC4899)", darkHex: "#BE185D" },
  nightclub:    { bg: "bg-neon-cyan",    glow: "shadow-neon-cyan",    hex: "#22d3ee", gradient: "linear-gradient(135deg,#67e8f9,#22d3ee)", darkHex: "#0891B2" },
  rooftop:      { bg: "bg-neon-cyan",    glow: "shadow-neon-cyan",    hex: "#10B981", gradient: "linear-gradient(135deg,#34D399,#10B981)", darkHex: "#059669" },
  beer_hall:    { bg: "bg-amber-500",    glow: "shadow-amber-500/50", hex: "#F59E0B", gradient: "linear-gradient(135deg,#FCD34D,#F59E0B)", darkHex: "#D97706" },
  other:        { bg: "bg-white/40",     glow: "",                    hex: "#9CA3AF", gradient: "linear-gradient(135deg,#9CA3AF,#6B7280)", darkHex: "#4B5563" },
};

export const PLACE_TYPE_LABELS: Record<string, string> = {
  bar: "Bar",
  cocktail_bar: "Bar à cocktails",
  nightclub: "Boîte de nuit",
  rooftop: "Rooftop",
  beer_hall: "Cave à bière",
  other: "Autre",
};

export const PLACE_TYPE_EMOJI: Record<string, string> = {
  bar: "🍺",
  cocktail_bar: "🍸",
  nightclub: "🎵",
  rooftop: "🌆",
  beer_hall: "🍻",
  other: "📍",
};
