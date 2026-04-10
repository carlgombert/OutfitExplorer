import { authHeaders, apiFetch } from "./auth";

const API_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export interface NotificationActor {
  username: string;
  avatar_data?: string;
}

export interface AppNotification {
  id: string;
  type:
    | "comment"
    | "reply"
    | "mention"
    | "like_comment_group"
    | "like_group"
    | "like"
    | "friend_request"
    | "friend_accepted";
  actor_username: string;
  actor_avatar_data?: string;
  outfit_id?: string;
  outfit_name?: string;
  comment_id?: string;
  other_count?: number;
  all_actors?: NotificationActor[];
  friendship_status?: "pending" | "accepted" | "rejected";
  is_read: boolean;
  created_at: string;
}

export interface PaginatedNotifications {
  data: AppNotification[];
  meta: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchNotifications(
  page = 1,
  size = 20,
): Promise<PaginatedNotifications> {
  const q = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  const res = await apiFetch(
    `${API_BASE}/notifications?${q.toString()}`,
    { headers: authHeaders() },
  );
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return res.json();
}

export async function fetchUnreadCount(): Promise<{ count: number }> {
  const res = await apiFetch(`${API_BASE}/notifications/unread-count`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch unread count");
  return res.json();
}

export async function markNotificationsRead(
  ids: string[] | "all",
): Promise<void> {
  const body =
    ids === "all" ? { all: true } : { ids };
  const res = await apiFetch(`${API_BASE}/notifications/mark-read`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Failed to mark notifications read");
}
