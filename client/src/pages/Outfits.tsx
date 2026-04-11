import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchItems, suggestOutfit } from "../api/items";
import { fetchOutfits, createOutfit, deleteOutfit, publishOutfit } from "../api/outfits";
import type { ClothingItem } from "../api/items";
import HintBanner from "../components/HintBanner";
import mlIcon from "../assets/ML.svg";

const CATEGORIES = ["All", "Tops", "Bottoms", "Shoes", "Accessories"];

export default function Outfits() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Outfit list state
  const [page, setPage] = useState(1);
  const perPage = 9;

  const [creating, setCreating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  // Create form state
  const [outfitName, setOutfitName] = useState("");
  const [selectedItems, setSelectedItems] = useState<ClothingItem[]>([]);
  const [filterCat, setFilterCat] = useState("All");
  const [pickerPage, setPickerPage] = useState(1);
  const pickerPerPage = 8;


  // Queries
  const { data: outfitsData, isLoading: loadingOutfits } = useQuery({
    queryKey: ["outfits", page, perPage],
    queryFn: () => fetchOutfits(page, perPage),
  });

  const { data: itemsData, isLoading: loadingItems } = useQuery({
    queryKey: ["items", pickerPage, pickerPerPage, filterCat, ""],
    queryFn: () => fetchItems(pickerPage, pickerPerPage, filterCat, ""),
    placeholderData: (prev) => prev,
    enabled: creating, // Only fetch items when in creation mode
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: ({ name, items, is_draft }: { name: string; items: string[]; is_draft: boolean }) =>
      createOutfit(name, items, is_draft),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfits"] });
      handleCancel();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteOutfit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfits"] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => publishOutfit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfits"] });
    },
  });


  const outfits = outfitsData?.data || [];
  const totalPages = outfitsData?.meta.totalPages || 1;

  const closetItems = itemsData?.data || [];
  const pickerTotalPages = itemsData?.totalPages || 1;

  function toggleItem(item: ClothingItem) {
    setSelectedItems((prev) => {
      const exists = prev.find((i) => i.id === item.id);
      if (exists) return prev.filter((i) => i.id !== item.id);
      return [...prev, item];
    });
  }

  async function handleMagicSuggest() {
    setSuggesting(true);
    try {
      // Use the first selected item as the base seed if one exists
      const baseId = selectedItems.length > 0 ? selectedItems[0].id : undefined;
      const suggestion = await suggestOutfit(baseId);
      if (suggestion.items.length > 0) {
        setSelectedItems(suggestion.items);
        setOutfitName(`Magic Suggestion (${suggestion.rule})`);
      } else {
        alert(
          "Could not find matching items. Ensure you have colorful items in your closet!",
        );
      }
    } catch (e: any) {
      alert(
        "Magic Suggestion failed: " + (e.message || "No color data available"),
      );
    } finally {
      setSuggesting(false);
    }
  }

  function handleSave() {
    if (selectedItems.length === 0) return;
    createMutation.mutate({
      name: outfitName.trim() || `Outfit ${outfits.length + 1}`,
      items: selectedItems.map((i) => i.id),
      is_draft: false,
    });
  }

  function handleSaveAsDraft() {
    if (selectedItems.length === 0) return;
    createMutation.mutate({
      name: outfitName.trim() || `Outfit ${outfits.length + 1}`,
      items: selectedItems.map((i) => i.id),
      is_draft: true,
    });
  }

  function handleCancel() {
    setCreating(false);
    setOutfitName("");
    setSelectedItems([]);
    setFilterCat("All");
    setPickerPage(1);
  }

  /* Create Outfit View */
  if (creating) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-bold">Create Outfit</h1>

        {/* Outfit name */}
        <div className="xp-card p-3 flex flex-col gap-2">
          <label className="text-xs font-bold">Outfit Name</label>
          <input
            type="text"
            value={outfitName}
            onChange={(e) => setOutfitName(e.target.value)}
            placeholder={`Outfit ${outfits.length + 1}`}
            className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
          />
        </div>

        <HintBanner
          hintId="outfits-drafts-usecase"
          message="Tip: Use 'Save as Draft' to plan outfits privately. You can post them later when you're ready to share!"
        />

        {/* Selected items preview */}
        {selectedItems.length > 0 && (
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

        {/* Category filter & ML Suggest */}
        <div className="flex gap-1.5 flex-wrap justify-between items-center w-full">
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

          <button
            onClick={handleMagicSuggest}
            disabled={suggesting}
            className="btn-xp flex items-center gap-1.5 text-xs font-bold border-2 border-[#ff9900] dark:border-[#b36800] bg-[#fffbf0] dark:bg-[#2a1800] !text-[#553300] dark:!text-[#ffcc77] hover:bg-[#ffeec2] dark:hover:bg-[#3a2800] disabled:opacity-50"
          >
            <img src={mlIcon} alt="" className="w-3.5 h-3.5" />
            <span>{suggesting ? "Designing…" : "Magic Suggestion"}</span>
          </button>
        </div>

        {/* Item picker grid */}
        {loadingItems ? (
          <div className="xp-card p-6 text-center text-sm text-xp-muted">
            Loading closet items…
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {closetItems.map((item) => {
              const isSelected = selectedItems.some((i) => i.id === item.id);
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
                  <span className="text-[11px] text-xp-muted w-full truncate text-center">
                    {item.category}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Item picker pagination */}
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

        {/* Actions */}
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={handleSave}
            disabled={selectedItems.length === 0 || createMutation.isPending}
            className="btn-xp-green disabled:opacity-50"
          >
            {createMutation.isPending ? "Saving…" : "Publish Outfit"}
          </button>
          <button
            onClick={handleSaveAsDraft}
            disabled={selectedItems.length === 0 || createMutation.isPending}
            className="btn-xp disabled:opacity-50"
          >
            {createMutation.isPending ? "Saving…" : "Save as Draft"}
          </button>
          <button
            onClick={handleCancel}
            className="btn-xp"
            disabled={createMutation.isPending}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  /* ── Outfit List View ── */
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">My Outfits</h1>
        <button onClick={() => setCreating(true)} className="btn-xp-green">
          + New Outfit
        </button>
      </div>

      <HintBanner
        hintId="outfits-intro"
        message="Build outfits by selecting items from your closet. Try 'Magic Suggestion' in the outfit builder for an ML-powered combination based on your items."
      />

      {loadingOutfits ? (
        <div className="xp-card p-12 text-center text-xp-muted">
          <p className="text-sm">Loading outfits…</p>
        </div>
      ) : outfits.length === 0 ? (
        <div className="xp-card p-12 text-center text-xp-muted">
          <p className="text-sm mb-2">No outfits saved</p>
          <p className="text-xs">
            Create your first outfit by clicking <strong>"+ New Outfit"</strong>
            .
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {outfits.map((outfit) => (
              <div
                key={outfit.id}
                onClick={() => navigate(`/outfits/${outfit.id}`)}
                className="xp-card p-4 flex flex-col gap-2 relative group cursor-pointer hover:ring-2 hover:ring-xp-blue hover:bg-[#f6f6f6] dark:hover:bg-[#33334a] transition-all no-underline text-inherit"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        "Are you sure you want to delete this outfit?",
                      )
                    ) {
                      deleteMutation.mutate(outfit.id);
                    }
                  }}
                  disabled={deleteMutation.isPending}
                  className="absolute top-2 right-2 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 cursor-pointer z-10 disabled:opacity-50"
                  title="Delete outfit"
                >
                  ✕
                </button>
                {outfit.is_draft && (
                  <div className="absolute top-2 left-2 z-10">
                    <span className="text-[10px] font-bold bg-[#ece9d8] border border-[#aca899] text-xp-muted px-1.5 py-0.5 rounded">
                      Draft
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1.5">
                  {outfit.items.slice(0, 4).map((item, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden"
                    >
                      <img
                        src={item.image_data || undefined}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                  {/* Fill empty slots up to 4 */}
                  {Array.from({
                    length: Math.max(0, 4 - outfit.items.length),
                  }).map((_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="aspect-square rounded bg-xp-silver flex items-center justify-center text-xl border border-[#aca899] text-xp-muted"
                    >
                      —
                    </div>
                  ))}
                </div>
                <h3 className="font-bold text-sm">{outfit.name}</h3>
                <p className="text-[11px] text-xp-muted">
                  {outfit.items.length} item{outfit.items.length !== 1 && "s"} ·
                  Created {new Date(outfit.created_at).toLocaleDateString()}
                </p>
                {outfit.is_draft && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      publishMutation.mutate(outfit.id);
                    }}
                    disabled={publishMutation.isPending}
                    className="btn-xp-green text-xs disabled:opacity-50 self-start"
                  >
                    {publishMutation.isPending ? "Publishing…" : "Publish"}
                  </button>
                )}
                
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
              >
                ← Prev
              </button>
              <span className="text-xs font-semibold">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
