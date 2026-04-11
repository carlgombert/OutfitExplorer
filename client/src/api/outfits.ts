import { authHeaders, apiFetch } from "./auth";
import type { ClothingItem } from "./items";

// Use relative path '/api' in production (served from same origin),
// but use full URL in development (Vite dev server)
const API_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export interface Outfit {
  id: string;
  name?: string;
  body?: string;
  is_thread?: boolean;
  is_draft?: boolean;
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
  outfit_id: string;
  body: string;
  gif_url?: string;
  username: string;
  user_id?: string;
  avatar_data?: string;
  avatar_thumbnail_key?: string;
  parent_id?: string;
  parent_username?: string;
  reply_count?: number;
  likes_count: number;
  liked_by_me: boolean;
  created_at: string;
}

export interface FeedOutfit extends Outfit {
  user_id: string;
  likes_count: number;
  liked_by_me: boolean;
  comments_count: number;
  recent_comments: OutfitComment[];
}

export interface OutfitPlan {
  id: string;
  planned_date: string;
  outfit: Outfit;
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

export async function fetchOutfitPost(id: string): Promise<FeedOutfit> {
  const res = await apiFetch(`${API_BASE}/outfits/${id}/post`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch outfit post");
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
  is_draft = false,
): Promise<Outfit> {
  const res = await apiFetch(`${API_BASE}/outfits`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, items, is_draft }),
  });
  if (!res.ok) throw new Error("Failed to create outfit");
  return res.json();
}

export async function createThread(body: string): Promise<FeedOutfit> {
  const res = await apiFetch(`${API_BASE}/outfits`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ body, is_thread: true }),
  });
  if (!res.ok) throw new Error("Failed to create thread");
  return res.json();
}

export async function deleteOutfit(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/outfits/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete outfit");
}

export async function updateOutfit(
  id: string,
  updates: { name?: string; items?: string[]; is_draft?: boolean },
): Promise<Outfit> {
  const res = await apiFetch(`${API_BASE}/outfits/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update outfit");
  return res.json();
}

export async function publishOutfit(id: string): Promise<Outfit> {
  return updateOutfit(id, { is_draft: false });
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

export async function fetchCommentReplies(
  outfitId: string,
  commentId: string,
): Promise<OutfitComment[]> {
  const res = await apiFetch(
    `${API_BASE}/outfits/comments/${outfitId}/replies/${commentId}`,
    { headers: authHeaders() },
  );
  if (!res.ok) throw new Error("Failed to fetch replies");
  return res.json();
}

export async function createOutfitComment(
  id: string,
  body: string,
  parentId?: string,
  gifUrl?: string,
): Promise<OutfitComment> {
  const res = await apiFetch(`${API_BASE}/outfits/comment/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ body, parent_id: parentId || undefined, gif_url: gifUrl || undefined }),
  });
  if (!res.ok) throw new Error("Failed to create comment");
  return res.json();
}

export async function deleteOutfitComment(
  commentId: string,
): Promise<void> {
  const res = await apiFetch(`${API_BASE}/outfits/comment/${commentId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete comment");
}

export async function fetchComment(id: string): Promise<OutfitComment> {
  const res = await apiFetch(`${API_BASE}/outfits/comment/${id}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch comment");
  return res.json();
}

export async function createCommentLike(
  id: string,
): Promise<{ liked: boolean }> {
  const res = await apiFetch(`${API_BASE}/outfits/comment/${id}/like`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to toggle comment like");
  return res.json();
}

export async function planOutfit(
  outfitId: string,
  date: string, // YYYY-MM-DD
): Promise<OutfitPlan> {
  const res = await apiFetch(`${API_BASE}/outfits/plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ outfit_id: outfitId, planned_date: date }),
  });
  if (!res.ok) throw new Error("Failed to plan outfit");
  return res.json();
}

export async function fetchPlannedOutfits(): Promise<OutfitPlan[]> {
  const res = await apiFetch(`${API_BASE}/outfits/planned`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch planned outfits");
  return res.json();
}

export async function removeOutfitPlan(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/outfits/plan/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to remove outfit plan");
}
