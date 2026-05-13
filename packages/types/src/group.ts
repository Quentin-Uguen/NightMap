export type GroupRole = "admin" | "member";

export interface Group {
  id: string;
  name: string;
  inviteCode: string;
  createdBy: string;
  createdAt: Date;
}

export interface GroupMember {
  groupId: string;
  userId: string;
  joinedAt: Date;
  role: GroupRole;
}

export interface CreateGroupDto {
  name: string;
}
