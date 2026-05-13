export interface Visit {
  id: string;
  userId: string;
  placeId: string;
  groupId?: string | null;
  rating?: number | null;
  note?: string | null;
  visitedAt: Date;
}

export interface CreateVisitDto {
  placeId: string;
  groupId?: string;
  rating?: number;
  note?: string;
  visitedAt?: Date;
}
