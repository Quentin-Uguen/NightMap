import axios from "axios";
import type { Place, CreatePlaceDto, Visit, CreateVisitDto, Barathon, BarathonStop } from "@nightmap/types";

export interface GroupMemberWithUser {
  userId: string;
  role: "admin" | "member";
  joinedAt: string;
  user: { id: string; name: string; image: string | null };
}

export interface GroupWithMembers {
  id: string;
  name: string;
  inviteCode: string;
  createdById: string;
  createdAt: string;
  role: "admin" | "member";
  members: GroupMemberWithUser[];
  _count: { barathons: number };
}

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

export const visitsApi = {
  byPlace: (placeId: string) =>
    api.get<Visit[]>(`/api/visits?placeId=${placeId}`).then((r) => r.data),
  create: (dto: CreateVisitDto) =>
    api.post<Visit>("/api/visits", dto).then((r) => r.data),
};

// Type enrichi avec les stops peuplés (réponse API)
export interface BarathonWithStops extends Barathon {
  stops: (BarathonStop & { place: Place })[];
}

export const barathonsApi = {
  list: () => api.get<BarathonWithStops[]>("/api/barathons").then((r) => r.data),
  get: (id: string) => api.get<BarathonWithStops>(`/api/barathons/${id}`).then((r) => r.data),
  create: (dto: { name: string; stops: { placeId: string }[]; groupId?: string }) =>
    api.post<BarathonWithStops>("/api/barathons", dto).then((r) => r.data),
  updateStatus: (id: string, status: "draft" | "active" | "completed") =>
    api.patch<BarathonWithStops>(`/api/barathons/${id}`, { status }).then((r) => r.data),
  update: (id: string, dto: { name?: string; stops?: { placeId: string }[]; status?: "draft" | "active" | "completed"; groupId?: string | null }) =>
    api.patch<BarathonWithStops>(`/api/barathons/${id}`, dto).then((r) => r.data),
  delete: (id: string) => api.delete(`/api/barathons/${id}`),
  checkStop: (barathonId: string, stopId: string, done: boolean) =>
    api.patch<any>(`/api/barathons/${barathonId}/stops/${stopId}`, { done }),
};

export interface UserStats {
  placesCount: number;
  visitsCount: number;
  barathonsCompleted: number;
  groupsCount: number;
  recentVisits: (Visit & { place: { id: string; name: string; type: string } })[];
}

export const statsApi = {
  get: () => api.get<UserStats>("/api/stats").then((r) => r.data),
};

// ─── Amis & Users ────────────────────────────────────────────────────────────

export interface FriendUser { id: string; name: string; email: string; image: string | null }
export interface Friend { id: string; since: string; friend: FriendUser }
export interface FriendRequest { id: string; sentAt: string; from: FriendUser }
export interface SentRequest { id: string; sentAt: string; to: FriendUser }

export const friendsApi = {
  list:     () => api.get<Friend[]>("/api/friends").then((r) => r.data),
  requests: () => api.get<FriendRequest[]>("/api/friends/requests").then((r) => r.data),
  sent:     () => api.get<SentRequest[]>("/api/friends/sent").then((r) => r.data),
  request:  (dto: { email?: string; username?: string; userId?: string }) =>
    api.post<{ id: string; to?: FriendUser; accepted?: boolean; friend?: FriendUser }>("/api/friends/request", dto).then((r) => r.data),
  accept:   (id: string) => api.post<{ id: string; friend: FriendUser }>(`/api/friends/${id}/accept`).then((r) => r.data),
  remove:   (id: string) => api.delete(`/api/friends/${id}`),
};

export interface MeUser { id: string; name: string; email: string; image: string | null; username: string | null }
export interface SearchedUser { id: string; name: string; username: string | null; image: string | null }
export type UserRelation = "self" | "friend" | "pending_sent" | "pending_received" | "none";
export interface PublicProfile {
  id: string; name: string; username: string | null; image: string | null;
  stats: { placesCount: number; visitsCount: number; barathonsCount: number; potesCount: number };
  relation: UserRelation;
}

export const usersApi = {
  me:       () => api.get<MeUser>("/api/users/me").then((r) => r.data),
  setUsername: (username: string) =>
    api.patch<MeUser>("/api/users/me/username", { username }).then((r) => r.data),
  setAvatar: (image: string | null) =>
    api.patch<MeUser>("/api/users/me/avatar", { image }).then((r) => r.data),
  search:   (q: string) => api.get<SearchedUser[]>("/api/users/search", { params: { q } }).then((r) => r.data),
  public:   (id: string) => api.get<PublicProfile>(`/api/users/${id}/public`).then((r) => r.data),
};

// Participants barathon
export interface BarathonParticipant { id: string; name: string; image: string | null; isCreator: boolean }
export const barathonParticipantsApi = {
  list:   (barathonId: string) => api.get<BarathonParticipant[]>(`/api/barathons/${barathonId}/participants`).then((r) => r.data),
  add:    (barathonId: string, userId: string) => api.post<BarathonParticipant>(`/api/barathons/${barathonId}/participants`, { userId }).then((r) => r.data),
  remove: (barathonId: string, userId: string) => api.delete(`/api/barathons/${barathonId}/participants/${userId}`),
};

export const groupsApi = {
  list: () => api.get<GroupWithMembers[]>("/api/groups").then((r) => r.data),
  create: (name: string) => api.post<GroupWithMembers>("/api/groups", { name }).then((r) => r.data),
  join: (inviteCode: string) =>
    api.post<GroupWithMembers>("/api/groups/join", { inviteCode }).then((r) => r.data),
  invite: (id: string, userId: string) =>
    api.post<GroupMemberWithUser>(`/api/groups/${id}/invite`, { userId }).then((r) => r.data),
  leave: (id: string) => api.delete(`/api/groups/${id}/leave`),
  delete: (id: string) => api.delete(`/api/groups/${id}`),
  places: (id: string) => api.get<(Place & { visits: any[] })[]>(`/api/groups/${id}/places`).then((r) => r.data),
  barathons: (id: string) => api.get<BarathonWithStops[]>(`/api/groups/${id}/barathons`).then((r) => r.data),
  availableBarathons: (id: string) => api.get<BarathonWithStops[]>(`/api/groups/${id}/barathons`, { params: { available: "1" } }).then((r) => r.data),
};

export default api;
