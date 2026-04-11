import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import HintBanner from "../components/HintBanner";
import {
  fetchMapStores,
  createStoreRating,
  updateStoreRating,
  deleteStoreRating,
  geocodeAddress,
  searchPlaces,
  STORE_TAGS,
  type MapStoreRating,
  type CreateStoreRatingInput,
  type PlaceSearchResult,
} from "../api/stores";
import { qk } from "../util/queryKeys";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix default marker icons broken by webpack/vite
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)
  ._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

// Custom marker factory for a store pin
function makeMarkerIcon(color: string) {
  return L.divIcon({
    className: "",
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="28" height="28"><path fill="${color}" stroke="#fff" stroke-width="1.2" d="M12 2C8.134 2 5 5.134 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.866-3.134-7-7-7zm0 9.5c-1.381 0-2.5-1.119-2.5-2.5S10.619 6.5 12 6.5s2.5 1.119 2.5 2.5-1.119 2.5-2.5 2.5z"/></svg>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

const ownIcon = makeMarkerIcon("#0054e3");
const friendIcon = makeMarkerIcon("#44a843");

// ── Haversine distance (km) ──────────────────────────────────────
function haversine(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Star renderer ────────────────────────────────────────────────
function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill={n <= value ? "#d4a000" : "#ccc"}
        >
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
    </span>
  );
}

// ── Clickable star rating picker ─────────────────────────────────
function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const [hover, setHover] = useState(0);
  return (
    <span className="inline-flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(n)}
          className="cursor-pointer p-0 border-0 bg-transparent"
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill={n <= (hover || value) ? "#d4a000" : "#ccc"}
          >
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </button>
      ))}
    </span>
  );
}

// ── Debounce hook ───────────────────────────────────────────────
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// ── Map component (imperative Leaflet) ───────────────────────────
function StoreMapView({
  stores,
  onMarkerClick,
}: {
  stores: MapStoreRating[];
  onMarkerClick?: (store: MapStoreRating) => void;
}) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.Marker[]>([]);

  // Initialise map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = L.map(containerRef.current).setView([20, 0], 2);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(mapRef.current);
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers when stores change
  useEffect(() => {
    if (!mapRef.current) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const withCoords = stores.filter(
      (s) => s.latitude != null && s.longitude != null,
    );

    withCoords.forEach((store) => {
      const marker = L.marker([store.latitude!, store.longitude!], {
        icon: store.is_own ? ownIcon : friendIcon,
      }).addTo(mapRef.current!);

      const tagLine =
        store.tags.length > 0
          ? `<div style="margin-top:4px;font-size:11px;color:#555">${store.tags.join(", ")}</div>`
          : "";
      const noteLine = store.notes
        ? `<div style="margin-top:4px;font-size:11px">${store.notes}</div>`
        : "";
      const byLine = store.is_own
        ? `<div style="font-size:11px;color:#0054e3;font-weight:700">Your rating</div>`
        : `<div style="font-size:11px;color:#44a843;font-weight:700">Rated by ${store.username}</div>`;

      marker.bindPopup(
        `<div style="min-width:140px">
          <strong style="font-size:13px">${store.name}</strong>
          ${store.address ? `<div style="font-size:11px;color:#666">${store.address}</div>` : ""}
          ${byLine}
          <div style="margin-top:4px">Rating: ${"★".repeat(store.rating)}${"☆".repeat(5 - store.rating)} (${store.rating}/5)</div>
          ${tagLine}
          ${noteLine}
          <div style="margin-top:8px">
            <a href="/stores/${store.id}" style="
              display:inline-block;
              background:#ece9d8;
              border:1px solid #aca899;
              padding:2px 8px;
              color:#000;
              text-decoration:none;
              font-size:11px;
              font-weight:bold;
            ">View Detail</a>
          </div>
        </div>`,
      );

      marker.on("click", () => onMarkerClick?.(store));
      markersRef.current.push(marker);
    });

    // Fit bounds to visible markers
    if (withCoords.length > 0 && mapRef.current) {
      const bounds = L.latLngBounds(
        withCoords.map((s) => [s.latitude!, s.longitude!] as [number, number]),
      );
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [stores, onMarkerClick]);

  return (
    <div
      ref={containerRef}
      className="w-full rounded border border-[#aca899]"
      style={{ height: 420 }}
    />
  );
}

// ── Add/Edit form modal ──────────────────────────────────────────
interface StoreFormProps {
  initial?: MapStoreRating;
  stores: MapStoreRating[];
  onSave: (data: CreateStoreRatingInput) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
  error: string;
}

function StoreForm({
  initial,
  onSave,
  onCancel,
  saving,
  error,
}: StoreFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [rating, setRating] = useState<number>(initial?.rating ?? 0);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [lat, setLat] = useState<string>(
    initial?.latitude != null ? String(initial.latitude) : "",
  );
  const [lon, setLon] = useState<string>(
    initial?.longitude != null ? String(initial.longitude) : "",
  );
  const [geocoding, setGeocoding] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const debouncedName = useDebounce(name.trim(), 500);

  useEffect(() => {
    if (debouncedName.length < 2) {
      setSuggestions([]);
      return;
    }
    let active = true;
    setSearching(true);
    searchPlaces(debouncedName).then((results) => {
      if (active) {
        setSuggestions(results);
        setSearching(false);
      }
    });
    return () => {
      active = false;
    };
  }, [debouncedName]);

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function fillFromPlace(place: PlaceSearchResult) {
    setName(place.name || place.display_name.split(",")[0]);
    setAddress(place.address || place.display_name);
    setLat(String(place.lat));
    setLon(String(place.lon));
    setNameFocused(false);
  }

  async function handleGeocode() {
    if (!address.trim()) return;
    setGeocoding(true);
    try {
      const result = await geocodeAddress(address.trim());
      if (result) {
        setLat(String(result.lat));
        setLon(String(result.lon));
      } else {
        alert("Could not find coordinates for that address.");
      }
    } finally {
      setGeocoding(false);
    }
  }

  async function handleUseMyLocation() {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(String(pos.coords.latitude.toFixed(6)));
        setLon(String(pos.coords.longitude.toFixed(6)));
      },
      () => alert("Could not get your location."),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    if (!rating) return;
    await onSave({
      name: name.trim(),
      address: address.trim() || undefined,
      latitude: lat !== "" ? parseFloat(lat) : undefined,
      longitude: lon !== "" ? parseFloat(lon) : undefined,
      rating,
      notes: notes.trim() || undefined,
      tags,
    });
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 px-2">
      <div className="xp-window relative z-[1001] w-full max-w-lg flex flex-col">
        <div className="xp-titlebar">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="white"
          >
            <path d="M12 2C8.134 2 5 5.134 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.866-3.134-7-7-7zm0 9.5c-1.381 0-2.5-1.119-2.5-2.5S10.619 6.5 12 6.5s2.5 1.119 2.5 2.5-1.119 2.5-2.5 2.5z" />
          </svg>
          <span>{initial ? "Edit Store Rating" : "Add Store Rating"}</span>
        </div>
        <div className="xp-body flex flex-col gap-3 overflow-y-auto max-h-[80vh]">
          <HintBanner
            hintId="store-map-form-coordinates"
            message="Tip: add an address and click Geocode, or use your current location, so your rating appears accurately on the map."
          />

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {/* Store name */}
            <div className="relative flex flex-col gap-1">
              <label className="text-xs font-bold">Store Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={() => setNameFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setNameFocused(false), 120);
                }}
                placeholder="Start typing a store name"
                className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                required
              />
              <p className="text-[11px] text-xp-muted">
                Type a store name to search globally and autofill details.
              </p>

              {nameFocused && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-[1100] mt-1 overflow-hidden rounded border border-[#7f9db9] bg-white shadow-lg">
                  {suggestions.map((place, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        fillFromPlace(place);
                      }}
                      className="flex w-full flex-col gap-0.5 border-b border-[#ece9d8] px-3 py-2 text-left hover:bg-[#f2f7ff] last:border-b-0"
                    >
                      <span className="text-sm font-semibold text-xp-text">
                        {place.name}
                      </span>
                      <span className="text-[11px] text-xp-muted line-clamp-1">
                        {place.address || place.display_name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {nameFocused && searching && (
                <div className="absolute right-2 top-1/2 -translate-y-1/2">
                  <span className="text-[10px] text-xp-muted animate-pulse">
                    Searching...
                  </span>
                </div>
              )}
            </div>

            {/* Address */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold">Address</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Search by address, mall, or nearby landmark"
                  className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                />
                <button
                  type="button"
                  onClick={handleGeocode}
                  disabled={geocoding || !address.trim()}
                  className="btn-xp text-xs !px-2 !py-1 disabled:opacity-50"
                  title="Look up coordinates from the text you typed"
                >
                  {geocoding ? "..." : "Geocode"}
                </button>
              </div>
            </div>

            {/* Coordinates */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold">Coordinates</label>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  className="text-[11px] text-xp-blue hover:underline"
                >
                  Use my location
                </button>
              </div>
              <div className="flex gap-2">
                <div className="flex flex-col gap-0.5 flex-1">
                  <label className="text-[10px] text-xp-muted">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="e.g. 40.7128"
                    className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                  />
                </div>
                <div className="flex flex-col gap-0.5 flex-1">
                  <label className="text-[10px] text-xp-muted">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    placeholder="e.g. -74.0060"
                    className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                  />
                </div>
              </div>
            </div>

            {/* Rating */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold">
                Rating *{" "}
                {rating > 0 && (
                  <span className="font-normal text-xp-muted">
                    — {RATING_LABELS[rating]}
                  </span>
                )}
              </label>
              <StarPicker value={rating} onChange={setRating} />
            </div>

            {/* Tags */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold">Category Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {STORE_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={
                      tags.includes(tag) ? "xp-tab xp-tab-active" : "xp-tab"
                    }
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What did you like or dislike?"
                rows={3}
                className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue resize-none"
              />
            </div>

            {error && (
              <p className="text-xs text-red-600 font-semibold">{error}</p>
            )}

            <div className="flex gap-2 justify-end pt-1">
              <button type="button" onClick={onCancel} className="btn-xp">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim() || !rating}
                className="btn-xp-green disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────
export default function StoreMap() {
  const { username } = useAuth();
  const queryClient = useQueryClient();

  const [view, setView] = useState<"map" | "list">("map");
  const [filterRating, setFilterRating] = useState<number>(0);
  const [filterSource, setFilterSource] = useState<"all" | "mine" | "friends">(
    "all",
  );
  const [filterMaxKm, setFilterMaxKm] = useState<number>(0);
  const [userPos, setUserPos] = useState<{ lat: number; lon: number } | null>(
    null,
  );

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MapStoreRating | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const { data: stores = [], isLoading } = useQuery({
    queryKey: qk.mapStores(),
    queryFn: fetchMapStores,
    staleTime: 30_000,
  });

  // Try to get user location for distance filtering
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setUserPos({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        }),
      () => {},
    );
  }, []);

  // ── Filters ────────────────────────────────────────────────────
  const filtered = stores.filter((s) => {
    if (filterRating > 0 && s.rating < filterRating) return false;
    if (filterSource === "mine" && !s.is_own) return false;
    if (filterSource === "friends" && s.is_own) return false;
    if (
      filterMaxKm > 0 &&
      userPos &&
      s.latitude != null &&
      s.longitude != null
    ) {
      const dist = haversine(userPos.lat, userPos.lon, s.latitude, s.longitude);
      if (dist > filterMaxKm) return false;
    }
    return true;
  });

  // ── Save / update ──────────────────────────────────────────────
  async function handleSave(data: CreateStoreRatingInput) {
    setFormSaving(true);
    setFormError("");
    try {
      if (editing) {
        await updateStoreRating(editing.id, data);
      } else {
        await createStoreRating(data);
      }
      queryClient.invalidateQueries({ queryKey: qk.mapStores() });
      queryClient.invalidateQueries({ queryKey: qk.myStores() });
      setAdding(false);
      setEditing(null);
    } catch (err) {
      setFormError((err as Error).message || "Failed to save");
    } finally {
      setFormSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this store rating?")) return;
    try {
      await deleteStoreRating(id);
      queryClient.invalidateQueries({ queryKey: qk.mapStores() });
      queryClient.invalidateQueries({ queryKey: qk.myStores() });
    } catch {
      alert("Failed to delete");
    }
  }

  const showForm = adding || editing != null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">Store Ratings Map</h1>
        <button
          onClick={() => {
            setAdding(true);
            setEditing(null);
          }}
          className="btn-xp-green"
        >
          + Add Store
        </button>
      </div>

      <HintBanner
        hintId="store-map-intro"
        message="Track your favorite shops and compare notes with friends. Add your own ratings, then switch between map and list views to explore them differently."
      />

      {/* View toggle */}
      <div className="flex gap-1.5">
        <button
          onClick={() => setView("map")}
          className={view === "map" ? "xp-tab xp-tab-active" : "xp-tab"}
        >
          Map
        </button>
        <button
          onClick={() => setView("list")}
          className={view === "list" ? "xp-tab xp-tab-active" : "xp-tab"}
        >
          List
        </button>
      </div>

      {/* Filters */}
      <div className="xp-card p-3 flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold">Min Rating</label>
          <div className="flex gap-1">
            {[0, 1, 2, 3, 4, 5].map((r) => (
              <button
                key={r}
                onClick={() => setFilterRating(r)}
                className={
                  filterRating === r ? "xp-tab xp-tab-active" : "xp-tab"
                }
              >
                {r === 0 ? "Any" : r + "+"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold">Source</label>
          <div className="flex gap-1">
            {(["all", "mine", "friends"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterSource(s)}
                className={
                  filterSource === s ? "xp-tab xp-tab-active" : "xp-tab"
                }
              >
                {s === "all" ? "All" : s === "mine" ? "Mine" : "Friends"}
              </button>
            ))}
          </div>
        </div>

        {userPos && (
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold">
              Distance{" "}
              {filterMaxKm > 0 ? `(within ${filterMaxKm} km)` : "(Any)"}
            </label>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={filterMaxKm}
              onChange={(e) => setFilterMaxKm(Number(e.target.value))}
              className="w-36"
            />
          </div>
        )}

        {!userPos && (
          <p className="text-[11px] text-xp-muted">
            Allow location access to filter by distance.
          </p>
        )}
      </div>

      {/* Map legend */}
      {view === "map" && (
        <div className="px-2 sm:px-4 lg:px-6">
          <div className="flex gap-4 text-xs text-xp-muted">
            <span className="flex items-center gap-1">
              <span
                className="inline-block w-3 h-3 rounded-full"
                style={{ background: "#0054e3" }}
              />
              Your ratings
            </span>
            <span className="flex items-center gap-1">
              <span
                className="inline-block w-3 h-3 rounded-full"
                style={{ background: "#44a843" }}
              />
              Friend ratings
            </span>
          </div>
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        <div className="xp-card p-8 text-center text-xp-muted text-sm">
          Loading store ratings...
        </div>
      ) : filtered.length === 0 ? (
        <div className="xp-card p-8 text-center text-xp-muted">
          <p className="text-sm mb-2">No store ratings match your filters.</p>
          <p className="text-xs">
            Click <strong>"+ Add Store"</strong> to rate a store.
          </p>
        </div>
      ) : view === "map" ? (
        <div className="px-2 sm:px-4 lg:px-6">
          <StoreMapView stores={filtered} />
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((store) => (
            <div key={store.id} className="xp-card p-4 flex flex-col gap-2 relative group">
              <Link 
                to={`/stores/${store.id}`}
                className="absolute inset-0 z-0"
              />
              <div className="flex items-start justify-between gap-2 relative z-10 pointer-events-none">
                <div className="flex flex-col gap-0.5">
                  <span className="font-bold text-sm underline pointer-events-auto cursor-pointer">{store.name}</span>
                  {store.address && (
                    <span className="text-xs text-xp-muted">
                      {store.address}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Stars value={store.rating} />
                  <span className="text-xs text-xp-muted">
                    {RATING_LABELS[store.rating]}
                  </span>
                </div>
              </div>

              {store.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {store.tags.map((tag) => (
                    <span
                      key={tag}
                      className="xp-tab text-[11px] !px-2 !py-0.5 cursor-default"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {store.notes && (
                <p className="text-xs text-xp-muted">{store.notes}</p>
              )}

              <div className="flex items-center justify-between mt-1">
                <span
                  className={`text-[11px] font-semibold ${store.is_own ? "text-xp-blue" : "text-xp-green"}`}
                >
                  {store.is_own
                    ? `Your rating (${username})`
                    : `By ${store.username}`}
                </span>
                {store.is_own && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setEditing(store);
                        setAdding(false);
                      }}
                      className="btn-xp text-xs !px-2 !py-0.5"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(store.id)}
                      className="text-xs text-red-600 hover:underline font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit form modal */}
      {showForm && (
        <StoreForm
          initial={editing ?? undefined}
          stores={stores}
          onSave={handleSave}
          onCancel={() => {
            setAdding(false);
            setEditing(null);
            setFormError("");
          }}
          saving={formSaving}
          error={formError}
        />
      )}
    </div>
  );
}
