import axios from "axios";
import type { Place, CreatePlaceDto } from "@nightmap/types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3001",
  withCredentials: true,
});

export const placesApi = {
  list: () => api.get<Place[]>("/api/places").then((r) => r.data),
  create: (dto: CreatePlaceDto) =>
    api.post<Place>("/api/places", dto).then((r) => r.data),
  delete: (id: string) => api.delete(`/api/places/${id}`),
};

export default api;
