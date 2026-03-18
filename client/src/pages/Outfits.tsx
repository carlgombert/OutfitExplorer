import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchItems } from '../api/items'
import type { ClothingItem } from '../api/items'

interface Outfit {
  id: string
  name: string
  items: ClothingItem[]
  createdAt: string
}

const CATEGORIES = ['All', 'Tops', 'Bottoms', 'Shoes', 'Accessories']

export default function Outfits() {
  const [outfits, setOutfits] = useState<Outfit[]>([])
  // Outfit list pagination
  const [page, setPage] = useState(1)
  const perPage = 9

  const [creating, setCreating] = useState(false)
  const [viewingOutfit, setViewingOutfit] = useState<Outfit | null>(null)
  const [outfitName, setOutfitName] = useState('')
  const [selectedItems, setSelectedItems] = useState<ClothingItem[]>([])
  const [filterCat, setFilterCat] = useState('All')

  // Item picker pagination
  const [pickerPage, setPickerPage] = useState(1)
  const pickerPerPage = 8

  const { data, isLoading: loadingItems } = useQuery({
    queryKey: ['items', pickerPage, pickerPerPage, filterCat, ''],
    queryFn: () => fetchItems(pickerPage, pickerPerPage, filterCat, ''),
    placeholderData: (prev) => prev,
  })

  const closetItems = data?.data || []
  const pickerTotalPages = data?.totalPages || 1

  function toggleItem(item: ClothingItem) {
    setSelectedItems((prev) => {
      const exists = prev.find(i => i.id === item.id)
      if (exists) return prev.filter(i => i.id !== item.id)
      return [...prev, item]
    })
  }

  function handleSave() {
    if (selectedItems.length === 0) return
    const newOutfit: Outfit = {
      id: crypto.randomUUID(),
      name: outfitName.trim() || `Outfit ${outfits.length + 1}`,
      items: selectedItems,
      createdAt: new Date().toLocaleDateString(),
    }
    setOutfits((prev) => [...prev, newOutfit])
    setCreating(false)
    setOutfitName('')
    setSelectedItems([])
    setFilterCat('All')
    setPickerPage(1)
  }

  function handleCancel() {
    setCreating(false)
    setOutfitName('')
    setSelectedItems([])
    setFilterCat('All')
    setPickerPage(1)
  }

  /* ── Create Outfit View ── */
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

        {/* Selected items preview */}
        {selectedItems.length > 0 && (
          <div className="xp-card p-3 space-y-2">
            <p className="text-xs font-bold">Selected ({selectedItems.length})</p>
            <div className="flex flex-wrap gap-2">
              {selectedItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => toggleItem(item)}
                  className="flex items-center gap-1.5 rounded border border-[#003c74] bg-[#d6e7f9] p-1 text-xs"
                >
                  <img src={item.image_data} alt={item.name} className="w-5 h-5 object-cover rounded shadow-sm" />
                  <span className="font-semibold">{item.name}</span>
                  <span className="ml-1 text-[10px] text-[#003c74]">✕</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Category filter */}
        <div className="flex gap-1.5 flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => { setFilterCat(cat); setPickerPage(1); }}
              className={filterCat === cat ? 'xp-tab xp-tab-active' : 'xp-tab'}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Item picker grid */}
        {loadingItems ? (
          <div className="xp-card p-6 text-center text-sm text-xp-muted">Loading closet items…</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {closetItems.map((item) => {
              const isSelected = selectedItems.some(i => i.id === item.id)
              return (
                <button
                  key={item.id}
                  onClick={() => toggleItem(item)}
                  className={`xp-card p-2 flex flex-col items-center gap-1.5 cursor-pointer transition-all relative ${isSelected ? 'ring-4 ring-xp-green bg-[#e8f5e9] scale-[0.98]' : 'hover:bg-xp-silver'
                    }`}
                >
                  {isSelected && (
                    <div className="absolute top-1 right-1 bg-xp-green text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shadow-md z-10">
                      ✓
                    </div>
                  )}
                  <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden">
                    <img src={item.image_data} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <span className="font-semibold text-xs text-center w-full truncate">{item.name}</span>
                  <span className="text-[11px] text-xp-muted">{item.category}</span>
                </button>
              )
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
              onClick={() => setPickerPage((p) => Math.min(pickerTotalPages, p + 1))}
              disabled={pickerPage === pickerTotalPages}
              className="btn-xp !px-3 !py-0.5 text-xs disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={selectedItems.length === 0}
            className="btn-xp-green disabled:opacity-50"
          >
            Save Outfit
          </button>
          <button onClick={handleCancel} className="btn-xp">
            Cancel
          </button>
        </div>
      </div>
    )
  }

  /* ── Outfit Detail View ── */
  if (viewingOutfit) {
    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button onClick={() => setViewingOutfit(null)} className="btn-xp !px-3 !py-1 text-xs font-semibold">
            ← Back to Outfits
          </button>
          <div className="flex-1" />
        </div>

        {/* Detail Title */}
        <div className="xp-card p-6 flex flex-col items-center gap-2 text-center bg-white">
          <h1 className="text-2xl font-bold text-[#222]">{viewingOutfit.name}</h1>
          <div className="text-xs text-xp-muted font-semibold">
            Created on {viewingOutfit.createdAt} • {viewingOutfit.items.length} item{viewingOutfit.items.length !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Big Layout Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
          {viewingOutfit.items.map((item, idx) => (
            <div key={`${item.id}-${idx}`} className="xp-card p-3 flex flex-col items-center gap-1.5 relative group">
              <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center text-3xl border border-[#aca899] overflow-hidden">
                <img src={item.image_data} alt={item.name} className="w-full h-full object-cover" />
              </div>
              <span className="font-semibold text-xs">{item.name}</span>
              <span className="text-[11px] text-xp-muted">{item.category}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  /* ── Outfit List View ── */
  const totalPages = Math.max(1, Math.ceil(outfits.length / perPage))
  const pagedOutfits = outfits.slice((page - 1) * perPage, page * perPage)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">My Outfits</h1>
        <button onClick={() => setCreating(true)} className="btn-xp-green">
          + New Outfit
        </button>
      </div>

      {outfits.length === 0 ? (
        <div className="xp-card p-8 text-center text-xp-muted">
          <p className="text-sm mb-2">No outfits saved</p>
          <p className="text-xs">
            Create your first outfit by clicking <strong>"+ New Outfit"</strong>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {pagedOutfits.map((outfit) => (
            <div
              key={outfit.id}
              className="xp-card p-4 flex flex-col gap-2 relative group cursor-pointer hover:ring-2 hover:ring-xp-blue hover:bg-[#f6f6f6] transition-all"
              onClick={() => setViewingOutfit(outfit)}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setOutfits(prev => prev.filter(o => o.id !== outfit.id))
                }}
                className="absolute top-2 right-2 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 cursor-pointer z-10"
                title="Delete outfit"
              >
                ✕
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                {outfit.items.slice(0, 4).map((item, i) => (
                  <div
                    key={i}
                    className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden"
                  >
                    <img src={item.image_data} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                ))}
                {/* Fill empty slots up to 4 */}
                {Array.from({ length: Math.max(0, 4 - outfit.items.length) }).map((_, i) => (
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
                {outfit.items.length} item{outfit.items.length !== 1 && 's'} · Created {outfit.createdAt}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {outfits.length > perPage && (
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
