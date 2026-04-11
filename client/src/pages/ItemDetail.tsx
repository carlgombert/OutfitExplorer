import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";
import { fetchItem, deleteItem, updateItem } from "../api/items";
import { fetchMyStores } from "../api/stores";
import { useAuth } from "../context/useAuth";
import { loadModel, classifyImage } from "../util/classifier";
import pictureIcon from "../assets/picture.svg";
import shirtIcon from "../assets/shirt.svg";

const CATEGORIES = ["Tops", "Bottoms", "Shoes", "Accessories"];

function getCroppedImg(imageSrc: string, crop: Area): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = crop.width;
      canvas.height = crop.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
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
      const srcAspect = image.width / image.height;
      let sx = 0, sy = 0, sw = image.width, sh = image.height;
      if (srcAspect > 1) { sw = image.height; sx = (image.width - sw) / 2; }
      else if (srcAspect < 1) { sh = image.width; sy = (image.height - sh) / 2; }
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
  });
}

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
  const [editStoreId, setEditStoreId] = useState<string | null>(null);

  // Fetch my stores for selection
  const { data: myStores = [] } = useQuery({
    queryKey: ["my-stores"],
    queryFn: fetchMyStores,
    enabled: editing,
  });

  // Image / crop state for edit mode
  const [rawSrc, setRawSrc] = useState<string | null>(null);
  const [croppedSrc, setCroppedSrc] = useState<string | null>(null);
  const [cropping, setCropping] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [classifying, setClassifying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedArea(pixels);
  }, []);

  useEffect(() => {
    if (item) {
      setEditName(item.name);
      setEditCategory(item.category);
      setEditStoreId(item.store_id || null);
    }
  }, [item]);

  // Pre-load ML model when entering edit mode
  useEffect(() => {
    if (editing) {
      loadModel();
    }
  }, [editing]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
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

    setClassifying(true);
    try {
      const suggestedCategory = await classifyImage(result);
      if (suggestedCategory && CATEGORIES.includes(suggestedCategory)) {
        setEditCategory(suggestedCategory);
      }
    } finally {
      setClassifying(false);
    }
  }

  const updateMutation = useMutation({
    mutationFn: async (updates: { name?: string; category?: string; image?: string; thumbnail?: string; store_id?: string | null }) =>
      updateItem(id!, updates),
    onSuccess: (updated) => {
      queryClient.setQueryData(["item", id], updated);
      queryClient.invalidateQueries({ queryKey: ["items"] });
      setEditing(false);
      setCroppedSrc(null);
      setRawSrc(null);
    },
  });

  async function handleSave() {
    const updates: {
      name?: string;
      category?: string;
      image?: string;
      thumbnail?: string;
      store_id?: string | null;
    } = {};

    if (editName.trim() && editName.trim() !== item?.name)
      updates.name = editName.trim();
    if (editCategory !== item?.category) updates.category = editCategory;
    if (editStoreId !== (item?.store_id || null)) updates.store_id = editStoreId;

    if (croppedSrc) {
      updates.image = croppedSrc;
      updates.thumbnail = await createThumbnail(croppedSrc);
    }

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
      setEditStoreId(item.store_id || null);
    }
    setCroppedSrc(null);
    setRawSrc(null);
    setCropping(false);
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

  const hasImage = Boolean(item.image_data);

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
              <div className="flex items-center justify-between">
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
                {classifying && (
                  <span className="text-[10px] text-xp-blue font-bold animate-pulse ml-2">
                    ML suggesting…
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-left">Purchased From (Store)</label>
              <select
                value={editStoreId || ""}
                onChange={(e) => setEditStoreId(e.target.value || null)}
                className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
              >
                <option value="">No store associated</option>
                {myStores.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.rating}★)</option>
                ))}
              </select>
              <p className="text-[10px] text-xp-muted">Link this item to one of your rated stores.</p>
            </div>

            {/* Photo upload section */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-left">Photo</label>
              <div className="flex flex-col items-center gap-2 p-3 rounded border border-dashed border-[#aca899] bg-xp-silver">
                {croppedSrc ? (
                  <>
                    <img
                      src={croppedSrc}
                      alt="Preview"
                      className="w-32 h-32 rounded border border-[#aca899] object-cover"
                    />
                    <div className="flex gap-2">
                      <button className="btn-xp text-xs" onClick={() => fileRef.current?.click()}>
                        Choose Different
                      </button>
                      <button
                        className="btn-xp text-xs"
                        onClick={() => { setCropping(true); setCrop({ x: 0, y: 0 }); setZoom(1); }}
                      >
                        Re-crop
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <img src={shirtIcon} alt="" className="w-10 h-10 opacity-40" />
                    <p className="text-xs text-xp-muted">
                      {hasImage ? "Current photo will be kept" : "No photo"}
                    </p>
                    <button className="btn-xp text-xs" onClick={() => fileRef.current?.click()}>
                      {hasImage ? "Replace Photo" : "Add Photo"}
                    </button>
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
            {item.store_id && (
              <p className="text-xs mt-2 font-semibold">
                From: <Link to={`/stores/${item.store_id}`} className="text-xp-blue hover:underline">{item.store_name}</Link>
              </p>
            )}
          </>
        )}
      </div>

      <div className="xp-card p-3">
        <div className="rounded bg-xp-silver border border-[#aca899] overflow-hidden">
          {hasImage ? (
            <img
              src={item.image_url || item.image_data!}
              alt={item.name}
              className="w-full h-auto max-h-[75vh] object-contain mx-auto"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-xp-muted">
              <img src={shirtIcon} alt="" className="w-16 h-16 opacity-30" />
              <p className="text-sm">No photo added yet</p>
              {isOwner && (
                <button
                  onClick={() => setEditing(true)}
                  className="btn-xp text-xs"
                >
                  Add Photo
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Crop Modal */}
      {cropping && rawSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="xp-window w-[90vw] max-w-md flex flex-col">
            <div className="xp-titlebar">
              <img src={pictureIcon} alt="" className="w-4 h-4 brightness-0 invert" />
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
                <label className="text-xs font-semibold shrink-0">Zoom</label>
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
                <button className="btn-xp" onClick={() => setCropping(false)}>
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
    </div>
  );
}
