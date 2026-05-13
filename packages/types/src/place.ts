export type PlaceType =
  | "bar"
  | "cocktail_bar"
  | "nightclub"
  | "rooftop"
  | "beer_hall"
  | "other";

export interface Place {
  id: string;
  name: string;
  type: PlaceType;
  lat: number;
  lng: number;
  address?: string | null;
  googlePlaceId?: string | null;
  createdBy: string;
  createdAt: Date;
}

export interface CreatePlaceDto {
  name: string;
  type: PlaceType;
  lat: number;
  lng: number;
  address?: string;
  googlePlaceId?: string;
}
