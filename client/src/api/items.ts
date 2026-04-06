import { authHeaders, apiFetch } from "./auth";

// Use relative path '/api' in production (served from same origin),
// but use full URL in development (Vite dev server)
const API_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export interface ClothingItem {
  id: string;
  user_id: string;
  owner_username?: string;
  name: string;
  category: string;
  image_data: string;
  thumbnail_data?: string;
  thumbnail_url?: string;
  image_url?: string;
  created_at: string;
}

export interface PaginatedItems {
  data: ClothingItem[];
  totalPages: number;
  totalItems: number;
}

export async function fetchItems(
  page = 1,
  size = 20,
  category = "All",
  search = "",
): Promise<PaginatedItems> {
  const q = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (category !== "All") q.set("category", category);
  if (search.trim()) q.set("search", search.trim());

  const res = await apiFetch(`${API_BASE}/items?${q.toString()}`, {
    headers: authHeaders(),
  });
  return res.json();
}

export async function fetchItem(id: string): Promise<ClothingItem> {
  const res = await apiFetch(`${API_BASE}/items/${id}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch item");
  return res.json();
}

export async function createItem(
  name: string,
  category: string,
  image: string, // base64 data URL
  thumbnail?: string,
): Promise<ClothingItem> {
  const res = await apiFetch(`${API_BASE}/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, category, image, thumbnail }),
  });
  if (!res.ok) throw new Error("Failed to create item");
  const json = await res.json();
  return json;
}

export async function deleteItem(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/items/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete item");
}
