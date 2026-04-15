import { useState, useCallback, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchItems, createItem, deleteItem } from "../api/items";
import { loadModel, classifyImage, isModelLoaded } from "../util/classifier";
import BatchUpload from "./BatchUpload";
import HintBanner from "../components/HintBanner";
import searchIcon from "../assets/search.svg";
import pictureIcon from "../assets/picture.svg";
import boxIcon from "../assets/box.svg";
import shirtIcon from "../assets/shirt.svg";

const CATEGORIES = ["All", "Tops", "Bottoms", "Shoes", "Accessories"];
const ITEM_CATEGORIES = CATEGORIES.filter((c) => c !== "All");

function getCroppedImg(imageSrc: string, crop: Area): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = crop.width;
      canvas.height = crop.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(
        image,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        crop.width,
        crop.height,
      );
      resolve(canvas.toDataURL("image/jpeg"));
    };
  });
}

function createThumbnail(imageSrc: string, size = 256): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;

      // Fill and crop to centered square thumbnail.
      const srcAspect = image.width / image.height;
      let sx = 0;
      let sy = 0;
      let sw = image.width;
      let sh = image.height;

      if (srcAspect > 1) {
        sw = image.height;
        sx = (image.width - sw) / 2;
      } else if (srcAspect < 1) {
        sh = image.width;
        sy = (image.height - sh) / 2;
      }

      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
  });
}

export default function Closet() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState("");
  const [classifying, setClassifying] = useState(false);
  const [modelLoading, setModelLoading] = useState(false);
  const [loadingDots, setLoadingDots] = useState(".");
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 20;
  const [batchMode, setBatchMode] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset page on search change
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const {
    data,
    isLoading: loadingItems,
    isError,
  } = useQuery({
    queryKey: ["items", page, perPage, activeCategory, debouncedSearch],
    queryFn: () => fetchItems(page, perPage, activeCategory, debouncedSearch),
    placeholderData: (prev) => prev,
  });

  const items = data?.data || [];
  const totalPages = data?.totalPages || 1;
  const loadError = isError ? "Failed to load your closet." : "";

  // Add-item form state
  const [adding, setAdding] = useState(false);
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState(ITEM_CATEGORIES[0]);

  // Pre-load ML model when the user opens "Add Item"
  useEffect(() => {
    if (adding && !isModelLoaded()) {
      setModelLoading(true);
      loadModel().finally(() => setModelLoading(false));
    }
  }, [adding]);

  // Animate the loading dots while the model loads
  useEffect(() => {
    if (!modelLoading) return;
    const id = setInterval(() => {
      setLoadingDots((d) => (d === "..." ? "." : d + "."));
    }, 500);
    return () => clearInterval(id);
  }, [modelLoading]);

  // Image / crop state
  const [rawSrc, setRawSrc] = useState<string | null>(null);
  const [croppedSrc, setCroppedSrc] = useState<string | null>(null);
  const [cropping, setCropping] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedArea(pixels);
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Auto-fill title from filename (strip extension), but don't overwrite what the user typed
    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
    setItemName((prev) => (prev.trim() === "" ? nameWithoutExt : prev));
    const reader = new FileReader();
    reader.onload = () => {
      setRawSrc(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCropping(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleCropSave() {
    if (!rawSrc || !croppedArea) return;
    const result = await getCroppedImg(rawSrc, croppedArea);
    setCroppedSrc(result);
    setCropping(false);

    // Run ML Classification
    setClassifying(true);
    try {
      const suggestedCategory = await classifyImage(result);
      if (suggestedCategory && ITEM_CATEGORIES.includes(suggestedCategory)) {
        setItemCategory(suggestedCategory);
      }
    } finally {
      setClassifying(false);
    }
  }

  async function handleSaveItem() {
    setSaving("Saving…");
    try {
      const thumbnail = croppedSrc
        ? await createThumbnail(croppedSrc)
        : undefined;
      await createItem(
        itemName.trim() || `Item ${items.length + 1}`,
        itemCategory,
        croppedSrc || undefined,
        thumbnail,
      );
      queryClient.invalidateQueries({ queryKey: ["items"] });
      resetAddForm();
    } catch {
      setSaving("Failed to save. Please try again.");
    }
  }

  function resetAddForm() {
    setAdding(false);
    setItemName("");
    setItemCategory(ITEM_CATEGORIES[0]);
    setRawSrc(null);
    setCroppedSrc(null);
    setCropping(false);
    setSaving("");
    setClassifying(false);
    setModelLoading(false);
  }

  /* ── Batch Upload View ── */
  if (batchMode) {
    return (
      <BatchUpload
        existingCount={data?.totalItems || 0}
        onDone={() => {
          setBatchMode(false);
          queryClient.invalidateQueries({ queryKey: ["items"] });
        }}
      />
    );
  }

  /* ── Add Item View ── */
  if (adding) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <h1 className="text-lg font-bold">Add Item</h1>

        {modelLoading ? (
          <p className="text-sm text-xp-muted py-8 text-center">
            Loading{loadingDots}
          </p>
        ) : (
          <>
            {/* Image upload / preview */}
            <div className="xp-card p-4 flex flex-col items-center gap-3">
              {croppedSrc ? (
                <>
                  <img
                    src={croppedSrc}
                    alt="Preview"
                    className="w-40 h-40 rounded border-2 border-[#aca899] object-cover"
                  />
                  <div className="flex gap-2">
                    <button
                      className="btn-xp text-xs"
                      onClick={() => fileRef.current?.click()}
                    >
                      Choose Different Image
                    </button>
                    <button
                      className="btn-xp text-xs"
                      onClick={() => {
                        setCropping(true);
                        setCrop({ x: 0, y: 0 });
                        setZoom(1);
                      }}
                    >
                      Re-crop
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-40 h-40 rounded border-2 border-dashed border-[#aca899] bg-xp-silver flex flex-col items-center justify-center gap-1 text-xp-muted text-sm">
                    <img
                      src={shirtIcon}
                      alt=""
                      className="w-10 h-10 opacity-40"
                    />
                    <span className="text-xs">No photo</span>
                  </div>
                  <button
                    className="btn-xp text-xs"
                    onClick={() => fileRef.current?.click()}
                  >
                    Choose Image
                  </button>
                  <p className="text-[10px] text-xp-muted">
                    Photo is optional — you can add one later
                  </p>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Name */}
            <div className="xp-card p-3 flex flex-col gap-2">
              <label className="text-xs font-bold">Item Name</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={`Item ${items.length + 1}`}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
              />
            </div>

            {/* Category */}
            <div className="xp-card p-3 flex flex-col gap-2 relative">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold">Category</label>
                {classifying && (
                  <span className="text-[10px] text-xp-blue font-bold animate-pulse">
                    ML suggesting…
                  </span>
                )}
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {ITEM_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setItemCategory(cat)}
                    className={
                      itemCategory === cat ? "xp-tab xp-tab-active" : "xp-tab"
                    }
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            {saving && saving !== "Saving…" && (
              <p className="text-xs text-red-600 font-semibold">{saving}</p>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleSaveItem}
                disabled={saving === "Saving…"}
                className="btn-xp-green disabled:opacity-50"
              >
                {saving === "Saving…" ? "Saving…" : "Save Item"}
              </button>
              <button onClick={resetAddForm} className="btn-xp">
                Cancel
              </button>
            </div>

            {/* ── Crop Modal ── */}
            {cropping && rawSrc && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                <div className="xp-window w-[90vw] max-w-md flex flex-col">
                  <div className="xp-titlebar">
                    <img
                      src={pictureIcon}
                      alt=""
                      className="w-4 h-4 brightness-0 invert"
                    />
                    <span>Crop Image</span>
                  </div>
                  <div className="xp-body flex flex-col gap-3">
                    <div className="relative w-full" style={{ height: 300 }}>
                      <Cropper
                        image={rawSrc}
                        crop={crop}
                        zoom={zoom}
                        aspect={1}
                        onCropChange={setCrop}
                        onZoomChange={setZoom}
                        onCropComplete={onCropComplete}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold shrink-0">
                        Zoom
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="flex-1"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        className="btn-xp"
                        onClick={() => setCropping(false)}
                      >
                        Cancel
                      </button>
                      <button className="btn-xp-green" onClick={handleCropSave}>
                        Save Crop
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">My Closet</h1>
        <div className="flex gap-2">
          <button onClick={() => setAdding(true)} className="btn-xp-green">
            + Add Item
          </button>
          <button
            onClick={() => setBatchMode(true)}
            className="btn-xp text-xs flex items-center gap-1.5"
          >
            <img src={boxIcon} alt="" className="w-3.5 h-3.5" />
            Batch Upload
          </button>
        </div>
      </div>

      <HintBanner
        hintId="closet-intro"
        message="Click any item to view details or edit it. Use '+ Add Item' to upload a new piece, or 'Batch Upload' to add multiple items at once."
      />

      {/* Search bar */}
      <div className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2">
          <img src={searchIcon} alt="" className="w-3 h-3" />
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items…"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          enterKeyHint="search"
          className="w-full pl-8 pr-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
        />
      </div>

      {/* Category filter */}
      <div className="flex gap-1.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => {
              setActiveCategory(cat);
              setPage(1);
            }}
            className={
              activeCategory === cat ? "xp-tab xp-tab-active" : "xp-tab"
            }
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loadingItems ? (
        <div className="xp-card p-8 text-center text-xp-muted text-sm">
          Loading your closet…
        </div>
      ) : loadError ? (
        <div className="xp-card p-8 text-center text-red-600 text-sm font-semibold">
          {loadError}
        </div>
      ) : items.length === 0 ? (
        <div className="xp-card p-8 text-center text-xp-muted">
          <p className="text-sm mb-2">No items yet</p>
          <p className="text-xs">
            Click <strong>"+ Add Item"</strong> to start building your closet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="xp-card p-3 flex flex-col items-center gap-1.5 relative group hover:bg-[#ece9d8]/50 dark:hover:bg-[#3a3a5c]/50 transition-colors"
            >
              <button
                onClick={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (
                    !window.confirm(
                      "Are you sure you want to delete this item?",
                    )
                  )
                    return;
                  try {
                    await deleteItem(item.id);
                    queryClient.invalidateQueries({ queryKey: ["items"] });
                  } catch (err) {
                    alert("Failed to delete item");
                  }
                }}
                className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 cursor-pointer z-10"
                title="Delete item"
              >
                ✕
              </button>

              <Link
                to={`/item/${item.id}`}
                className="w-full h-full flex flex-col items-center gap-1.5 no-underline text-inherit"
              >
                <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden">
                  {item.image_data ? (
                    <img
                      src={item.image_data}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={shirtIcon}
                      alt=""
                      className="w-1/2 h-1/2 opacity-30"
                    />
                  )}
                </div>
                <span className="font-semibold text-xs text-center w-full truncate">
                  {item.name}
                </span>
                <span className="text-[11px] text-xp-muted text-center w-full truncate">
                  {item.category}
                </span>
              </Link>
            </div>
          ))}
        </div>
      )}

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
    </div>
  );
}
