import { authHeaders, apiFetch } from "./auth";

const API_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export const STORE_TAGS = ["thrift", "formalwear", "streetwear", "vintage", "boutique", "sportswear", "designer"] as const;
export type StoreTag = (typeof STORE_TAGS)[number];

export interface StoreRating {
  id: string;
  user_id?: string;
  name: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  rating: number;
  notes?: string;
  tags: string[];
  created_at: string;
  updated_at?: string;
}

export interface MapStoreRating extends StoreRating {
  username: string;
  avatar_thumbnail_data?: string;
  is_own: boolean;
}

export interface CreateStoreRatingInput {
  name: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  rating: number;
  notes?: string;
  tags?: string[];
}

export async function fetchMyStores(): Promise<StoreRating[]> {
  const res = await apiFetch(`${API_BASE}/stores`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch store ratings");
  return res.json();
}

export async function fetchMapStores(): Promise<MapStoreRating[]> {
  const res = await apiFetch(`${API_BASE}/stores/map`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch map store ratings");
  return res.json();
}

export async function createStoreRating(
  data: CreateStoreRatingInput,
): Promise<StoreRating> {
  const res = await apiFetch(`${API_BASE}/stores`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(json.error || "Failed to create store rating");
  }
  return res.json();
}

export async function updateStoreRating(
  id: string,
  data: Partial<CreateStoreRatingInput>,
): Promise<StoreRating> {
  const res = await apiFetch(`${API_BASE}/stores/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(json.error || "Failed to update store rating");
  }
  return res.json();
}

export async function deleteStoreRating(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/stores/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete store rating");
}

/** Geocodes an address string using the Nominatim API (OpenStreetMap). */
export async function geocodeAddress(
  address: string,
): Promise<{ lat: number; lon: number } | null> {
  try {
    const q = encodeURIComponent(address);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`,
      { headers: { "Accept-Language": "en" } },
    );
    if (!res.ok) return null;
    const data: Array<{ lat: string; lon: string }> = await res.json();
    if (data.length === 0) return null;
    return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
  } catch {
    return null;
  }
}
