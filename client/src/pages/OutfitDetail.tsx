import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchOutfit } from "../api/outfits";
import { qk } from "../util/queryKeys";

export default function OutfitDetail() {
  const { id } = useParams<{ id: string }>();

  const {
    data: outfit,
    isLoading,
    isError,
  } = useQuery({
    queryKey: qk.outfitById(id || ""),
    queryFn: () => fetchOutfit(id || ""),
    enabled: !!id,
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  if (isLoading) {
    return (
      <div className="xp-card p-8 text-center text-xp-muted">
        Loading outfit details...
      </div>
    );
  }

  if (isError || !outfit) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        <Link to="/feed" className="btn-xp text-xs inline-block">
          &larr; Back to Feed
        </Link>
        <div className="xp-card p-8 text-center text-red-600 text-sm">
          Could not load outfit.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center gap-2">
        <Link to="/feed" className="btn-xp text-xs">
          &larr; Back to Feed
        </Link>
      </div>

      <div className="xp-card p-4 text-center">
        <h1 className="text-lg font-bold">{outfit.name}</h1>
        <p className="text-xs text-xp-muted mt-1">
          Created {new Date(outfit.created_at).toLocaleDateString()}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {outfit.items.map((item) => (
          <Link
            key={item.id}
            to={`/item/${item.id}`}
            className="xp-card p-2 flex flex-col gap-1 hover:bg-[#ece9d8]/50 transition-colors no-underline text-inherit"
          >
            <div className="aspect-square rounded bg-xp-silver border border-[#aca899] overflow-hidden">
              <img
                src={item.image_data}
                alt={item.name}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-semibold truncate text-center">
              {item.name}
            </p>
            <p className="text-[11px] text-xp-muted text-center">
              {item.category}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}