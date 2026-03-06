import { useState, useCallback, useRef } from 'react'
import Cropper from 'react-easy-crop'
import type { Area } from 'react-easy-crop'

interface ClothingItem {
  id: string
  name: string
  category: string
  imageUrl: string
}

const CATEGORIES = ['All', 'Tops', 'Bottoms', 'Shoes', 'Accessories']
const ITEM_CATEGORIES = CATEGORIES.filter((c) => c !== 'All')

function getCroppedImg(imageSrc: string, crop: Area): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.src = imageSrc
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = crop.width
      canvas.height = crop.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height)
      resolve(canvas.toDataURL('image/jpeg'))
    }
  })
}

export default function Closet() {
  const [items, setItems] = useState<ClothingItem[]>([])
  const [activeCategory, setActiveCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const perPage = 20

  // Add-item form state
  const [adding, setAdding] = useState(false)
  const [itemName, setItemName] = useState('')
  const [itemCategory, setItemCategory] = useState(ITEM_CATEGORIES[0])

  // Image / crop state
  const [rawSrc, setRawSrc] = useState<string | null>(null)
  const [croppedSrc, setCroppedSrc] = useState<string | null>(null)
  const [cropping, setCropping] = useState(false)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedArea, setCroppedArea] = useState<Area | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedArea(pixels)
  }, [])

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setRawSrc(reader.result as string)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCropping(true)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  async function handleCropSave() {
    if (!rawSrc || !croppedArea) return
    const result = await getCroppedImg(rawSrc, croppedArea)
    setCroppedSrc(result)
    setCropping(false)
  }

  function handleSaveItem() {
    if (!croppedSrc) return
    const newItem: ClothingItem = {
      id: crypto.randomUUID(),
      name: itemName.trim() || `Item ${items.length + 1}`,
      category: itemCategory,
      imageUrl: croppedSrc,
    }
    setItems((prev) => [...prev, newItem])
    resetAddForm()
  }

  function resetAddForm() {
    setAdding(false)
    setItemName('')
    setItemCategory(ITEM_CATEGORIES[0])
    setRawSrc(null)
    setCroppedSrc(null)
    setCropping(false)
  }

  const filtered = items.filter((i) => {
    const matchesCat = activeCategory === 'All' || i.category === activeCategory
    const matchesSearch = !search.trim() || i.name.toLowerCase().includes(search.trim().toLowerCase())
    return matchesCat && matchesSearch
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const paged = filtered.slice((page - 1) * perPage, page * perPage)

  /* ── Add Item View ── */
  if (adding) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <h1 className="text-lg font-bold">Add Item</h1>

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
                <button className="btn-xp text-xs" onClick={() => fileRef.current?.click()}>
                  Choose Different Image
                </button>
                <button
                  className="btn-xp text-xs"
                  onClick={() => { setCropping(true); setCrop({ x: 0, y: 0 }); setZoom(1) }}
                >
                  Re-crop
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="w-40 h-40 rounded border-2 border-dashed border-[#aca899] bg-xp-silver flex items-center justify-center text-xp-muted text-sm">
                No image
              </div>
              <button className="btn-xp text-xs" onClick={() => fileRef.current?.click()}>
                Choose Image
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

        {/* Name */}
        <div className="xp-card p-3 flex flex-col gap-2">
          <label className="text-xs font-bold">Item Name</label>
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder={`Item ${items.length + 1}`}
            className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
          />
        </div>

        {/* Category */}
        <div className="xp-card p-3 flex flex-col gap-2">
          <label className="text-xs font-bold">Category</label>
          <div className="flex gap-1.5 flex-wrap">
            {ITEM_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setItemCategory(cat)}
                className={itemCategory === cat ? 'xp-tab xp-tab-active' : 'xp-tab'}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={handleSaveItem}
            disabled={!croppedSrc}
            className="btn-xp-green disabled:opacity-50"
          >
            Save Item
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
                <span className="text-sm">🖼️</span>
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
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">My Closet</h1>
        <button onClick={() => setAdding(true)} className="btn-xp-green">
          + Add Item
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xp-muted text-sm">🔍</span>
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          placeholder="Search items…"
          className="w-full pl-8 pr-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
        />
      </div>

      {/* Category filter */}
      <div className="flex gap-1.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => { setActiveCategory(cat); setPage(1) }}
            className={activeCategory === cat ? 'xp-tab xp-tab-active' : 'xp-tab'}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="xp-card p-8 text-center text-xp-muted">
          <p className="text-sm mb-2">No items yet</p>
          <p className="text-xs">
            Click <strong>"+ Add Item"</strong> to start building your closet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {paged.map((item) => (
            <div key={item.id} className="xp-card p-3 flex flex-col items-center gap-1.5 relative group">
              <button
                onClick={() => setItems(prev => prev.filter(i => i.id !== item.id))}
                className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 cursor-pointer"
                title="Delete item"
              >
                ✕
              </button>
              <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center text-3xl border border-[#aca899] overflow-hidden">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                ) : (
                  '👕'
                )}
              </div>
              <span className="font-semibold text-xs">{item.name}</span>
              <span className="text-[11px] text-xp-muted">{item.category}</span>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > perPage && (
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
  )
}
