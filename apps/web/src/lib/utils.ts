import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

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
