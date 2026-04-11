import type { OutfitPlan } from "../api/outfits";

export const TRIP_PACKING_LIST_STORAGE_KEY = "tripPackingLists";

export type TripPackingItem = {
  id: string;
  name: string;
  category: string;
  image_data: string | null;
  packed: boolean;
};

export type SavedTripPackingList = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  items: TripPackingItem[];
  outfitPlanIds: string[];
};

export function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function readTripPackingLists(): SavedTripPackingList[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(TRIP_PACKING_LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedTripPackingList[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function writeTripPackingLists(lists: SavedTripPackingList[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    TRIP_PACKING_LIST_STORAGE_KEY,
    JSON.stringify(lists),
  );
}

export function upsertTripPackingList(nextList: SavedTripPackingList) {
  const current = readTripPackingLists();
  const withoutCurrent = current.filter((list) => list.id !== nextList.id);
  writeTripPackingLists([nextList, ...withoutCurrent]);
}

export function deleteTripPackingList(id: string) {
  const current = readTripPackingLists();
  writeTripPackingLists(current.filter((list) => list.id !== id));
}

export function buildTripPackingItems(plans: OutfitPlan[]): TripPackingItem[] {
  const deduped = new Map<string, TripPackingItem>();

  plans.forEach((plan) => {
    plan.outfit.items.forEach((item) => {
      if (deduped.has(item.id)) return;
      deduped.set(item.id, {
        id: item.id,
        name: item.name,
        category: item.category,
        image_data: item.image_data,
        packed: false,
      });
    });
  });

  return Array.from(deduped.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export function downloadTripPackingList(
  name: string,
  items: TripPackingItem[],
) {
  const safeName = name.trim() || "Trip Packing List";
  const lines = [safeName, "", "Packing Checklist", ""];

  items.forEach((item) => {
    const status = item.packed ? "[x]" : "[ ]";
    lines.push(`${status} ${item.name} - ${item.category}`);
  });

  const blob = new Blob([lines.join("\n")], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "trip-packing-list"}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
