import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchItem, deleteItem } from "../api/items";
import { useAuth } from "../context/useAuth";

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { username: currentUsername } = useAuth();

  const {
    data: item,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["item", id],
    queryFn: () => fetchItem(id || ""),
    enabled: !!id,
    staleTime: 30 * 1000,
  });

  const isOwner = item && currentUsername === item.owner_username;

  const handleDelete = async () => {
    if (!item || !isOwner) return;
    if (!window.confirm("Are you sure you want to delete this item?")) return;

    try {
      await deleteItem(item.id);
      queryClient.invalidateQueries({ queryKey: ["items"] });
      navigate("/closet");
    } catch (err) {
      alert("Failed to delete item");
    }
  };

  if (isLoading) {
    return (
      <div className="xp-card p-12 text-center text-xp-muted">
        Loading item details...
      </div>
    );
  }

  if (isError || !item) {
    const status = (error as any)?.status;
    const errorMessage =
      status === 403
        ? "You do not have permission to view this item."
        : status === 404
          ? "Item not found."
          : "Could not load item details.";

    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        <button onClick={() => navigate(-1)} className="btn-xp text-xs">
          &larr; Back
        </button>
        <div className="xp-card p-12 text-center text-red-600 font-semibold shadow-md">
          {errorMessage}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto pb-8">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="btn-xp text-xs">
          &larr; Back
        </button>
        {isOwner && (
          <button
            onClick={handleDelete}
            className="btn-xp text-xs text-red-600 font-bold"
          >
            Delete Item
          </button>
        )}
      </div>

      <div className="xp-card p-4 text-center">
        <h1 className="text-lg font-bold">{item.name}</h1>
        <p className="text-xs text-xp-muted mt-1">
          {item.category} • {new Date(item.created_at).toLocaleDateString()}
        </p>
      </div>

      <div className="xp-card p-3">
        <div className="rounded bg-xp-silver border border-[#aca899] overflow-hidden">
          <img
            src={item.image_url || item.image_data}
            alt={item.name}
            className="w-full h-auto max-h-[75vh] object-contain mx-auto"
          />
        </div>
      </div>
    </div>
  );
}
