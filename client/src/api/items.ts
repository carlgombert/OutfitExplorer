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
  image_data: string | null;
  thumbnail_data?: string | null;
  thumbnail_url?: string;
  image_url?: string;
  color_hex?: string;
  color_h?: number;
  color_s?: number;
  color_l?: number;
  store_id?: string;
  store_name?: string;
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
  store_id = "",
): Promise<PaginatedItems> {
  const q = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (category !== "All") q.set("category", category);
  if (search.trim()) q.set("search", search.trim());
  if (store_id) q.set("store_id", store_id);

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
  image?: string, // base64 data URL (optional)
  thumbnail?: string,
  color?: { hex: string; h: number; s: number; l: number }
): Promise<ClothingItem> {
  const body: any = { name, category };
  if (image) body.image = image;
  if (thumbnail) body.thumbnail = thumbnail;
  if (color) {
    body.color_hex = color.hex;
    body.color_h = color.h;
    body.color_s = color.s;
    body.color_l = color.l;
  }
  
  const res = await apiFetch(`${API_BASE}/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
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

export async function updateItem(
  id: string,
  updates: { 
    name?: string; 
    category?: string;
    image?: string;
    thumbnail?: string;
    color?: { hex: string; h: number; s: number; l: number };
    store_id?: string | null;
  },
): Promise<ClothingItem> {
  const payload: any = { ...updates };
  if (updates.color) {
    payload.color_hex = updates.color.hex;
    payload.color_h = updates.color.h;
    payload.color_s = updates.color.s;
    payload.color_l = updates.color.l;
    delete payload.color;
  }

  const res = await apiFetch(`${API_BASE}/items/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update item");
  return res.json();
}

export interface BatchItemInput {
  name: string;
  category: string;
  image: string; // base64
  thumbnail?: string;
  color?: { hex: string; h: number; s: number; l: number };
}

export interface BatchUploadResult {
  created: ClothingItem[];
  errors: string[];
}

export async function createItemsBatch(items: BatchItemInput[]): Promise<BatchUploadResult> {
  const payload = items.map(item => {
    const data: any = { ...item };
    if (item.color) {
      data.color_hex = item.color.hex;
      data.color_h = item.color.h;
      data.color_s = item.color.s;
      data.color_l = item.color.l;
      delete data.color;
    }
    return data;
  });

  const res = await apiFetch(`${API_BASE}/items/batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ items: payload }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || "Failed to batch upload items");
  }
  return res.json();
}

export async function suggestOutfit(baseItemId?: string): Promise<{ rule: string, items: ClothingItem[] }> {
  let url = `${API_BASE}/items/suggest`;
  if (baseItemId) url += `?base_item=${baseItemId}`;
  
  const res = await apiFetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to suggest outfit");
  return res.json();
}
