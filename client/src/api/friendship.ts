import { authHeaders, apiFetch } from "./auth";

const API_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export interface Friend {
  id: string;
  username: string;
  avatar_data?: string;
}

export async function sendFriendRequest(
  username: string,
): Promise<{ status: string }> {
  const res = await apiFetch(`${API_BASE}/friendship/request/${username}`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to send friend request");
  return res.json();
}

export async function acceptFriendRequest(
  username: string,
): Promise<{ status: string }> {
  const res = await apiFetch(`${API_BASE}/friendship/accept/${username}`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to accept friend request");
  return res.json();
}

export async function fetchFriends(username?: string): Promise<Friend[]> {
  const url = username
    ? `${API_BASE}/friendship/friends/${username}`
    : `${API_BASE}/friendship/friends/me`;
  const res = await apiFetch(url, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch friends");
  return res.json();
}

export async function fetchFriendRequests(): Promise<Friend[]> {
  const res = await apiFetch(`${API_BASE}/friendship/alerts`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch friend requests");
  return res.json();
}

export async function fetchRelationshipStatus(username: string): Promise<{
  status: "none" | "pending_sent" | "pending_received" | "accepted";
}> {
  const res = await apiFetch(`${API_BASE}/friendship/status/${username}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch relationship status");
  return res.json();
}

export async function removeFriend(username: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/friendship/${username}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to remove friend");
}

export async function searchUsers(query: string): Promise<{
  data: (Friend & { is_private: boolean; bio?: string })[];
}> {
  const res = await apiFetch(
    `${API_BASE}/users?search=${encodeURIComponent(query)}`,
    {
      headers: authHeaders(),
    },
  );
  if (!res.ok) throw new Error("Failed to search users");
  return res.json();
}
