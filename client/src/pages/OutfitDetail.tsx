import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchOutfit, updateOutfit, deleteOutfit, publishOutfit } from "../api/outfits";
import { fetchItems } from "../api/items";
import type { ClothingItem } from "../api/items";
import { qk } from "../util/queryKeys";
import { useAuth } from "../context/useAuth";

const CATEGORIES = ["All", "Tops", "Bottoms", "Shoes", "Accessories"];

export default function OutfitDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { username: currentUsername } = useAuth();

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

  const isOwner = outfit && currentUsername === outfit.username;

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [selectedItems, setSelectedItems] = useState<ClothingItem[]>([]);
  const [filterCat, setFilterCat] = useState("All");
  const [pickerPage, setPickerPage] = useState(1);
  const pickerPerPage = 8;


  const { data: itemsData, isLoading: loadingPickerItems } = useQuery({
    queryKey: ["items", pickerPage, pickerPerPage, filterCat, ""],
    queryFn: () => fetchItems(pickerPage, pickerPerPage, filterCat, ""),
    placeholderData: (prev) => prev,
    enabled: editing,
  });

  const closetItems = itemsData?.data || [];
  const pickerTotalPages = itemsData?.totalPages || 1;

  useEffect(() => {
    if (outfit) {
      setEditName(outfit.name || "");
      setSelectedItems(outfit.items);
    }
  }, [outfit]);

  function toggleItem(item: ClothingItem) {
    setSelectedItems((prev) => {
      const exists = prev.find((i) => i.id === item.id);
      if (exists) return prev.filter((i) => i.id !== item.id);
      return [...prev, item];
    });
  }

  const updateMutation = useMutation({
    mutationFn: (updates: { name?: string; items?: string[]; is_draft?: boolean }) =>
      updateOutfit(id!, updates),
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.outfitById(id!), updated);
      queryClient.invalidateQueries({ queryKey: ["outfits"] });
      setEditing(false);
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishOutfit(id!),
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.outfitById(id!), updated);
      queryClient.invalidateQueries({ queryKey: ["outfits"] });
    },
  });


  function handleSave() {
    const updates: { name?: string; items?: string[] } = {};
    if (editName.trim() && editName.trim() !== outfit?.name)
      updates.name = editName.trim();

    const currentIds = outfit?.items.map((i) => i.id) || [];
    const newIds = selectedItems.map((i) => i.id);
    const itemsChanged =
      currentIds.length !== newIds.length ||
      currentIds.some((id, idx) => id !== newIds[idx]);
    if (itemsChanged) updates.items = newIds;

    if (Object.keys(updates).length === 0) {
      setEditing(false);
      return;
    }
    updateMutation.mutate(updates);
  }

  function handleCancel() {
    if (outfit) {
      setEditName(outfit.name || "");
      setSelectedItems(outfit.items);
    }
    setEditing(false);
  }

  const deleteMutation = useMutation({
    mutationFn: () => deleteOutfit(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfits"] });
      navigate("/outfits");
    },
  });

  function handleDelete() {
    if (!window.confirm("Are you sure you want to delete this outfit?")) return;
    deleteMutation.mutate();
  }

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
        <button onClick={() => navigate(-1)} className="btn-xp text-xs">
          &larr; Back
        </button>
        <div className="xp-card p-8 text-center text-red-600 text-sm">
          Could not load outfit.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="btn-xp text-xs">
          &larr; Back
        </button>
        {isOwner && !editing && (
          <div className="flex gap-2">
            {outfit.is_draft && (
              <button
                onClick={() => publishMutation.mutate()}
                disabled={publishMutation.isPending}
                className="btn-xp-green text-xs disabled:opacity-50"
              >
                {publishMutation.isPending ? "Publishing…" : "Publish"}
              </button>
            )}
            <button
              onClick={() => setEditing(true)}
              className="btn-xp text-xs"
            >
              Edit
            </button>
            <button
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="btn-xp text-xs text-red-600 font-bold"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* header / name */}
      <div className="xp-card p-4 text-center">
        {editing ? (
          <div className="flex flex-col gap-1 max-w-sm mx-auto">
            <label className="text-xs font-semibold text-left">
              Outfit Name
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
            />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-lg font-bold">{outfit.name}</h1>
              {outfit.is_draft && (
                <span className="text-[10px] font-bold bg-[#ece9d8] border border-[#aca899] text-xp-muted px-1.5 py-0.5 rounded">
                  Draft
                </span>
              )}
            </div>
            <p className="text-xs text-xp-muted mt-1">
              Created {new Date(outfit.created_at).toLocaleDateString()}
            </p>
            {outfit.is_draft && isOwner && (
              <p className="text-xs text-xp-muted mt-1">
                This outfit is private. Publish it to share with friends.
              </p>
            )}
          </>
        )}
      </div>


      {/* selected items */}
      {editing && selectedItems.length > 0 && (
        <div className="xp-card p-3 space-y-2">
          <p className="text-xs font-bold">
            Selected ({selectedItems.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {selectedItems.map((item) => (
              <button
                key={item.id}
                onClick={() => toggleItem(item)}
                className="flex items-center gap-1.5 rounded border border-[#003c74] dark:border-[#4a6a9a] bg-[#d6e7f9] dark:bg-[#1e3a5c] p-1 text-xs dark:text-[#d4d4d4]"
              >
                <img
                  src={item.image_data || undefined}
                  alt={item.name}
                  className="w-5 h-5 object-cover rounded shadow-sm"
                />
                <span className="font-semibold">{item.name}</span>
                <span className="ml-1 text-[10px] text-[#003c74] dark:text-[#88aadd]">✕</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* item picker (edit mode) */}
      {editing && (
        <>
          <div className="flex gap-1.5 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setFilterCat(cat);
                  setPickerPage(1);
                }}
                className={
                  filterCat === cat ? "xp-tab xp-tab-active" : "xp-tab"
                }
              >
                {cat}
              </button>
            ))}
          </div>

          {loadingPickerItems ? (
            <div className="xp-card p-6 text-center text-sm text-xp-muted">
              Loading closet items…
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {closetItems.map((item) => {
                const isSelected = selectedItems.some(
                  (i) => i.id === item.id,
                );
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleItem(item)}
                    className={`xp-card p-2 flex flex-col items-center gap-1.5 cursor-pointer transition-all relative ${
                      isSelected
                        ? "ring-4 ring-xp-green bg-[#e8f5e9] dark:bg-[#1e3a28] scale-[0.98]"
                        : "hover:bg-xp-silver"
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute top-1 right-1 bg-xp-green text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shadow-md z-10">
                        ✓
                      </div>
                    )}
                    <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden">
                      <img
                        src={item.image_data || undefined}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="font-semibold text-xs text-center w-full truncate">
                      {item.name}
                    </span>
                    <span className="text-[11px] text-xp-muted">
                      {item.category}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {pickerTotalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setPickerPage((p) => Math.max(1, p - 1))}
                disabled={pickerPage === 1}
                className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
              >
                ← Prev
              </button>
              <span className="text-xs font-semibold">
                Page {pickerPage} of {pickerTotalPages}
              </span>
              <button
                onClick={() =>
                  setPickerPage((p) => Math.min(pickerTotalPages, p + 1))
                }
                disabled={pickerPage === pickerTotalPages}
                className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          )}

          {updateMutation.isError && (
            <p className="text-xs text-red-600 font-semibold">
              Failed to save changes.
            </p>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={
                selectedItems.length === 0 || updateMutation.isPending
              }
              className="btn-xp-green disabled:opacity-50"
            >
              {updateMutation.isPending ? "Saving…" : "Save Changes"}
            </button>
            <button onClick={handleCancel} className="btn-xp">
              Cancel
            </button>
          </div>
        </>
      )}

      {/* items grid (view mode) */}
      {!editing && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {outfit.items.map((item) => (
            <Link
              key={item.id}
              to={`/item/${item.id}`}
              className="xp-card p-2 flex flex-col gap-1 hover:bg-[#ece9d8]/50 transition-colors no-underline text-inherit"
            >
              <div className="aspect-square rounded bg-xp-silver border border-[#aca899] overflow-hidden">
                <img
                  src={item.image_data || undefined}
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
      )}
    </div>
  );
}