import { authHeaders, apiFetch } from "./auth";
import type { ClothingItem } from "./items";

// Use relative path '/api' in production (served from same origin),
// but use full URL in development (Vite dev server)
const API_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export interface Outfit {
  id: string;
  name: string;
  items: ClothingItem[];
  username?: string;
  avatar_data?: string;
  avatar_thumbnail_key?: string;
  created_at: string;
  updated_at: string;
}

export interface OutfitLike {
  user_id: string;
  username: string;
}

export interface OutfitComment {
  id: string;
  body: string;
  username: string;
  avatar_data?: string;
  avatar_thumbnail_key?: string;
  created_at: string;
}

export interface FeedOutfit extends Outfit {
  likes_count: number;
  liked_by_me: boolean;
  comments_count: number;
  recent_comments: OutfitComment[];
}

export async function fetchFriendsOutfits(
  page = 1,
  size = 10,
): Promise<PaginatedFeedOutfits> {
  const q = new URLSearchParams({
    page: String(page),
    size: String(size),
  });

  const res = await apiFetch(`${API_BASE}/outfits/friends?${q.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch friends outfits");
  return res.json();
}

export interface PaginatedOutfits {
  data: Outfit[];
  meta: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedFeedOutfits {
  data: FeedOutfit[];
  meta: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchOutfits(
  page = 1,
  size = 10,
  search = "",
): Promise<PaginatedOutfits> {
  const q = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (search.trim()) q.set("search", search.trim());

  const res = await apiFetch(`${API_BASE}/outfits?${q.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch outfits");
  return res.json();
}

export async function fetchOutfit(id: string): Promise<Outfit> {
  const res = await fetch(`${API_BASE}/outfits/${id}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch outfit");
  return res.json();
}

export async function fetchOutfitLikes(id: string): Promise<OutfitLike[]> {
  const res = await fetch(`${API_BASE}/outfits/likes/${id}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch likes");
  return res.json();
}

export async function createOutfit(
  name: string,
  items: string[], // array of clothing item IDs
): Promise<Outfit> {
  const res = await apiFetch(`${API_BASE}/outfits`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, items }),
  });
  if (!res.ok) throw new Error("Failed to create outfit");
  return res.json();
}

export async function deleteOutfit(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/outfits/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete outfit");
}

export async function fetchUserOutfits(userId: string): Promise<Outfit[]> {
  const res = await apiFetch(`${API_BASE}/outfits/user/${userId}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch user outfits");
  return res.json();
}

export async function createOutfitLike(
  id: string,
): Promise<{ liked: boolean }> {
  const res = await apiFetch(`${API_BASE}/outfits/like/${id}`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch likes");
  return res.json();
}

export async function fetchOutfitComments(
  id: string,
): Promise<OutfitComment[]> {
  const res = await apiFetch(`${API_BASE}/outfits/comments/${id}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch comments");
  return res.json();
}

export async function createOutfitComment(
  id: string,
  body: string,
): Promise<OutfitComment> {
  const res = await apiFetch(`${API_BASE}/outfits/comment/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error("Failed to create comment");
  return res.json();
}
