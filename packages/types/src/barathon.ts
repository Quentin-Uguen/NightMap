export type BarathonStatus = "draft" | "active" | "completed";

export interface Barathon {
  id: string;
  name: string;
  groupId: string;
  createdBy: string;
  status: BarathonStatus;
  createdAt: Date;
}

export interface BarathonStop {
  id: string;
  barathonId: string;
  placeId: string;
  orderIndex: number;
  done: boolean;
}
