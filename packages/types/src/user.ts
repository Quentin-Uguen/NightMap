export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  createdAt: Date;
}

export interface UserSession {
  user: User;
  token: string;
}
