import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchStoreDetail } from "../api/stores";
import { fetchItems, updateItem } from "../api/items";
import HintBanner from "../components/HintBanner";

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export default function StoreDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [pickingItems, setPickingItems] = useState(false);
  const [pickerPage, setPickerPage] = useState(1);
  const pickerPerPage = 8;

  // Store data
  const { data: store, isLoading: loadingStore, isError: storeError } = useQuery({
    queryKey: ["store", id],
    queryFn: () => fetchStoreDetail(id!),
    enabled: !!id,
  });

  // Items associated with THIS store
  const { data: storeItemsData, isLoading: loadingItems } = useQuery({
    queryKey: ["items", "store", id],
    queryFn: () => fetchItems(1, 100, "All", "", id!),
    enabled: !!id,
  });

  // Items for the picker (already in closet but potentially not in this store)
  const { data: closetPickerData } = useQuery({
    queryKey: ["items", "picker", pickerPage],
    queryFn: () => fetchItems(pickerPage, pickerPerPage),
    enabled: pickingItems,
  });

  const associateMutation = useMutation({
    mutationFn: (itemId: string) => updateItem(itemId, { store_id: id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items", "store", id] });
      queryClient.invalidateQueries({ queryKey: ["item"] });
    },
  });

  if (loadingStore) {
    return <div className="xp-card p-12 text-center text-xp-muted">Loading store details...</div>;
  }

  if (storeError || !store) {
    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        <button onClick={() => navigate(-1)} className="btn-xp text-xs">&larr; Back</button>
        <div className="xp-card p-12 text-center text-red-600 font-semibold shadow-md">
          Could not load store details. It may be private or deleted.
        </div>
      </div>
    );
  }

  const items = storeItemsData?.data || [];
  const pickerItems = closetPickerData?.data || [];
  const pickerTotalPages = closetPickerData?.totalPages || 1;

  function Stars({ value }: { value: number }) {
    return (
      <span className="inline-flex gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <svg
            key={n}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill={n <= value ? "#d4a000" : "#ccc"}
          >
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        ))}
      </span>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="btn-xp text-xs">&larr; Back</button>
        {store.is_own && (
          <p className="text-[10px] font-bold text-xp-blue">Your Store Rating</p>
        )}
      </div>

      {/* Store Info Card */}
      <div className="xp-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-xp-text">{store.name}</h1>
            {store.address && (
              <p className="text-sm text-xp-muted flex items-center gap-1">
                <span className="opacity-50">📍</span> {store.address}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-2">
              <Stars value={store.rating} />
              <span className="text-sm font-bold">{store.rating}/5</span>
            </div>
            <span className="text-xs text-xp-muted">{RATING_LABELS[store.rating]}</span>
          </div>
        </div>

        {store.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {store.tags.map(tag => (
              <span key={tag} className="xp-tab !px-3 !py-1 cursor-default text-xs font-semibold">
                {tag}
              </span>
            ))}
          </div>
        )}

        {store.notes && (
          <div className="bg-[#fcf7e6] border border-[#d4cfbb] p-3 rounded text-sm text-xp-text italic font-serif">
            "{store.notes}"
          </div>
        )}
      </div>

      <HintBanner
        hintId="store-detail-items"
        message="Items you associate with this store will appear here, helping you track your wardrobe's origins."
      />

      {/* Associated Items Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold uppercase tracking-wider text-xp-muted">
            Your Items from {store.name}
          </h2>
          {store.is_own && (
            <button 
              onClick={() => setPickingItems(true)} 
              className="btn-xp-green text-xs"
            >
              + Associate Item
            </button>
          )}
        </div>

        {loadingItems ? (
          <div className="xp-card p-12 text-center text-xp-muted text-sm italic">Loading associated items...</div>
        ) : items.length === 0 ? (
          <div className="xp-card p-12 text-center border-dashed border-2 border-[#aca899] bg-transparent">
            <p className="text-sm text-xp-muted mb-2">No items linked to this store yet.</p>
            {store.is_own && (
              <button 
                onClick={() => setPickingItems(true)} 
                className="btn-xp text-xs"
              >
                Link an Existing Item
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {items.map((item) => (
              <Link
                key={item.id}
                to={`/item/${item.id}`}
                className="xp-card p-2 flex flex-col gap-1 hover:bg-[#ece9d8]/50 transition-colors no-underline text-inherit"
              >
                <div className="aspect-square rounded bg-xp-silver border border-[#aca899] overflow-hidden">
                  <img
                    src={item.image_url || item.image_data!}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-bold truncate text-center mt-1">
                  {item.name}
                </p>
                <p className="text-[10px] text-xp-muted text-center uppercase tracking-tighter">
                  {item.category}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Item Picker Modal */}
      {pickingItems && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 px-2 pointer-events-auto">
          <div className="xp-window w-full max-w-2xl flex flex-col max-h-[90vh]">
            <div className="xp-titlebar">
              <span>Associate Items from Closet</span>
            </div>
            <div className="xp-body flex flex-col gap-4 overflow-y-auto">
              <p className="text-xs text-xp-muted">Select an item from your closet to mark it as being from <strong>{store.name}</strong>.</p>
              
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {pickerItems.map((item) => {
                  const alreadyLinked = item.store_id === id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (!alreadyLinked) associateMutation.mutate(item.id);
                      }}
                      disabled={alreadyLinked || associateMutation.isPending}
                      className={`xp-card p-2 flex flex-col items-center gap-1.5 transition-all text-left ${
                        alreadyLinked ? "opacity-50 grayscale bg-xp-panel" : "hover:scale-[1.02] hover:ring-2 hover:ring-xp-blue"
                      }`}
                    >
                      <div className="w-full aspect-square rounded bg-xp-silver border border-[#aca899] overflow-hidden relative">
                         <img
                          src={item.image_url || item.image_data!}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                        {alreadyLinked && (
                          <div className="absolute inset-0 bg-white/60 flex items-center justify-center font-bold text-[10px] text-xp-blue">
                             LINKED
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-bold truncate w-full text-center">{item.name}</span>
                    </button>
                  );
                })}
              </div>

              {pickerTotalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-2 border-t border-[#aca899] mt-2">
                  <button
                    onClick={() => setPickerPage(p => Math.max(1, p - 1))}
                    disabled={pickerPage === 1}
                    className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
                  >
                    ← Prev
                  </button>
                  <span className="text-xs font-semibold">Page {pickerPage} of {pickerTotalPages}</span>
                  <button
                    onClick={() => setPickerPage(p => Math.min(pickerTotalPages, p + 1))}
                    disabled={pickerPage === pickerTotalPages}
                    className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
                  >
                    Next →
                  </button>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button onClick={() => setPickingItems(false)} className="btn-xp">Done</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
