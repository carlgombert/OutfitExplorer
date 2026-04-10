import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchItem, deleteItem, updateItem } from "../api/items";
import { useAuth } from "../context/useAuth";

const CATEGORIES = ["Tops", "Bottoms", "Shoes", "Accessories"];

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

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");

  useEffect(() => {
    if (item) {
      setEditName(item.name);
      setEditCategory(item.category);
    }
  }, [item]);

  const updateMutation = useMutation({
    mutationFn: (updates: { name?: string; category?: string }) =>
      updateItem(id!, updates),
    onSuccess: (updated) => {
      queryClient.setQueryData(["item", id], updated);
      queryClient.invalidateQueries({ queryKey: ["items"] });
      setEditing(false);
    },
  });

  function handleSave() {
    const updates: { 
      name?: string; 
      category?: string;
    } = {};
    
    if (editName.trim() && editName.trim() !== item?.name)
      updates.name = editName.trim();
    if (editCategory !== item?.category) updates.category = editCategory;

    if (Object.keys(updates).length === 0) {
      setEditing(false);
      return;
    }
    updateMutation.mutate(updates);
  }

  function handleCancel() {
    if (item) {
      setEditName(item.name);
      setEditCategory(item.category);
    }
    setEditing(false);
  }

  const handleDelete = async () => {
    if (!item || !isOwner) return;
    if (!window.confirm("Are you sure you want to delete this item?")) return;
    try {
      await deleteItem(item.id);
      queryClient.invalidateQueries({ queryKey: ["items"] });
      navigate("/closet");
    } catch {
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
        {isOwner && !editing && (
          <div className="flex gap-2">
            <button
              onClick={() => setEditing(true)}
              className="btn-xp text-xs"
            >
              Edit
            </button>
            <button
              onClick={handleDelete}
              className="btn-xp text-xs text-red-600 font-bold"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="xp-card p-4 text-center">
        {editing ? (
          <div className="space-y-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-left">Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-left">Category</label>
              <div className="flex gap-1.5 flex-wrap">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setEditCategory(cat)}
                    className={
                      editCategory === cat ? "xp-tab xp-tab-active" : "xp-tab"
                    }
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            {updateMutation.isError && (
              <p className="text-xs text-red-600 font-semibold">
                Failed to save changes.
              </p>
            )}
            <div className="flex gap-2 justify-center">
              <button
                onClick={handleSave}
                disabled={updateMutation.isPending}
                className="btn-xp-green disabled:opacity-50"
              >
                {updateMutation.isPending ? "Saving…" : "Save"}
              </button>
              <button onClick={handleCancel} className="btn-xp">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-lg font-bold">{item.name}</h1>
            <p className="text-xs text-xp-muted mt-1">
              {item.category} •{" "}
              {new Date(item.created_at).toLocaleDateString()}
            </p>
          </>
        )}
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
