import { useState, useEffect, useRef } from "react";
import searchIcon from "../../assets/search.svg";

const GIPHY_API_KEY = import.meta.env.VITE_GIPHY_API_KEY || "";
const GIPHY_SEARCH_URL = "https://api.giphy.com/v1/gifs/search";
const GIPHY_TRENDING_URL = "https://api.giphy.com/v1/gifs/trending";
const PAGE_SIZE = 18;

interface GiphyGif {
  id: string;
  title: string;
  images: {
    fixed_height_small: { url: string; width: string; height: string };
    fixed_height: { url: string; width: string; height: string };
    original: { url: string };
  };
}

interface GifPickerProps {
  onSelect: (gifUrl: string) => void;
  onClose: () => void;
}

export default function GifPicker({ onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<GiphyGif[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedIds, setLoadedIds] = useState<Set<string>>(new Set());
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  async function loadGifs(searchQuery: string) {
    setLoading(true);
    try {
      if (!GIPHY_API_KEY) {
        setGifs([]);
        return;
      }

      const params = new URLSearchParams({
        api_key: GIPHY_API_KEY,
        limit: String(PAGE_SIZE),
        rating: "g",
      });
      const url = searchQuery.trim()
        ? `${GIPHY_SEARCH_URL}?${params}&q=${encodeURIComponent(searchQuery.trim())}`
        : `${GIPHY_TRENDING_URL}?${params}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("GIPHY request failed");
      const json = await res.json();
      setGifs(json.data || []);
      setLoadedIds(new Set());
    } catch {
      setGifs([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadGifs("");
  }, []);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      void loadGifs(query);
    }, 400);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [query]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  function markLoaded(id: string) {
    setLoadedIds((prev) => new Set([...prev, id]));
  }

  return (
    <div
      ref={containerRef}
      className="absolute bottom-full left-0 z-30 mb-1 w-72 bg-white border border-[#aca899] rounded shadow-lg flex flex-col"
      style={{ maxHeight: "360px" }}
    >
      {/* Search bar */}
      <div className="p-2 border-b border-[#aca899] flex items-center gap-1.5">
        <img src={searchIcon} alt="" className="w-3.5 h-3.5 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search GIFs..."
          autoFocus
          className="flex-1 text-xs bg-transparent focus:outline-none"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="text-xp-muted hover:text-black text-xs leading-none"
            aria-label="Clear search"
          >
            <svg className="w-3 h-3" viewBox="0 0 32 32">
              <path d="M31.708 25.708l-9.708-9.708 9.708-9.708c0.392-0.392 0.392-1.024 0-1.415l-4.585-4.585c-0.391-0.391-1.023-0.391-1.415 0l-9.708 9.708-9.708-9.708c-0.392-0.391-1.024-0.391-1.415 0l-4.585 4.585c-0.392 0.391-0.392 1.023 0 1.415l9.708 9.708-9.708 9.708c-0.392 0.391-0.392 1.023 0 1.415l4.585 4.585c0.391 0.391 1.023 0.391 1.415 0l9.708-9.708 9.708 9.708c0.392 0.391 1.024 0.391 1.415 0l4.585-4.585c0.392-0.392 0.392-1.024 0-1.415z"></path>
            </svg>
          </button>
        )}
      </div>

      {/* GIF grid */}
      <div className="overflow-y-auto flex-1 p-1.5">
        {loading ? (
          <div className="grid grid-cols-3 gap-1">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded bg-[#ece9d8] animate-pulse"
              />
            ))}
          </div>
        ) : gifs.length === 0 ? (
          <p className="text-xs text-xp-muted text-center py-6">
            No GIFs found
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {gifs.map((gif) => {
              const src =
                gif.images.fixed_height_small?.url ||
                gif.images.fixed_height?.url;
              const isLoaded = loadedIds.has(gif.id);
              return (
                <button
                  key={gif.id}
                  onClick={() =>
                    onSelect(
                      gif.images.fixed_height?.url || gif.images.original?.url,
                    )
                  }
                  className="relative aspect-square rounded overflow-hidden border border-transparent hover:border-xp-blue focus:outline-none focus:border-xp-blue bg-[#ece9d8] group"
                  title={gif.title}
                  aria-label={gif.title}
                >
                  {!isLoaded && (
                    <div className="absolute inset-0 bg-[#ece9d8] animate-pulse" />
                  )}
                  <img
                    src={src}
                    alt={gif.title}
                    className={`w-full h-full object-cover transition-opacity ${isLoaded ? "opacity-100" : "opacity-0"}`}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => markLoaded(gif.id)}
                    onError={() => markLoaded(gif.id)}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* GIPHY attribution (required by API terms) */}
      <div className="border-t border-[#aca899] px-2 py-1 flex items-center justify-end">
        <span className="text-[9px] text-xp-muted">Powered by GIPHY</span>
      </div>
    </div>
  );
}
