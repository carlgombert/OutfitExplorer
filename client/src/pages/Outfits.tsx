import { useState } from 'react'

interface ClothingItem {
  id: string
  name: string
  category: string
  emoji: string
}

interface Outfit {
  id: string
  name: string
  items: ClothingItem[]
  createdAt: string
}

const CATEGORIES = ['All', 'Tops', 'Bottoms', 'Shoes', 'Accessories']

const CLOSET_ITEMS: ClothingItem[] = [
  { id: 'c1', name: 'White T-Shirt', category: 'Tops', emoji: '👕' },
  { id: 'c2', name: 'Blue Hoodie', category: 'Tops', emoji: '🧥' },
  { id: 'c3', name: 'Flannel Shirt', category: 'Tops', emoji: '👔' },
  { id: 'c4', name: 'Black Jeans', category: 'Bottoms', emoji: '👖' },
  { id: 'c5', name: 'Khaki Shorts', category: 'Bottoms', emoji: '🩳' },
  { id: 'c6', name: 'Cargo Pants', category: 'Bottoms', emoji: '👖' },
  { id: 'c7', name: 'White Sneakers', category: 'Shoes', emoji: '👟' },
  { id: 'c8', name: 'Black Boots', category: 'Shoes', emoji: '🥾' },
  { id: 'c9', name: 'Baseball Cap', category: 'Accessories', emoji: '🧢' },
  { id: 'c10', name: 'Silver Watch', category: 'Accessories', emoji: '⌚' },
  { id: 'c11', name: 'Sunglasses', category: 'Accessories', emoji: '🕶️' },
]

export default function Outfits() {
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [creating, setCreating] = useState(false)
  const [outfitName, setOutfitName] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [filterCat, setFilterCat] = useState('All')
  const [page, setPage] = useState(1)
  const perPage = 9

  const filteredCloset =
    filterCat === 'All'
      ? CLOSET_ITEMS
      : CLOSET_ITEMS.filter((i) => i.category === filterCat)

  function toggleItem(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleSave() {
    if (selectedIds.size === 0) return
    const selected = CLOSET_ITEMS.filter((i) => selectedIds.has(i.id))
    const newOutfit: Outfit = {
      id: crypto.randomUUID(),
      name: outfitName.trim() || `Outfit ${outfits.length + 1}`,
      items: selected,
      createdAt: new Date().toLocaleDateString(),
    }
    setOutfits((prev) => [...prev, newOutfit])
    setCreating(false)
    setOutfitName('')
    setSelectedIds(new Set())
    setFilterCat('All')
  }

  function handleCancel() {
    setCreating(false)
    setOutfitName('')
    setSelectedIds(new Set())
    setFilterCat('All')
  }

  /* ── Create Outfit View ── */
  if (creating) {
    const selected = CLOSET_ITEMS.filter((i) => selectedIds.has(i.id))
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
        {selected.length > 0 && (
          <div className="xp-card p-3 space-y-2">
            <p className="text-xs font-bold">Selected ({selected.length})</p>
            <div className="flex flex-wrap gap-2">
              {selected.map((item) => (
                <button
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className="flex items-center gap-1 rounded border border-[#003c74] bg-[#d6e7f9] px-2 py-0.5 text-xs"
                >
                  <span>{item.emoji}</span>
                  <span>{item.name}</span>
                  <span className="ml-1 text-[10px] text-xp-muted">✕</span>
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
              onClick={() => setFilterCat(cat)}
              className={filterCat === cat ? 'xp-tab xp-tab-active' : 'xp-tab'}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Item picker grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filteredCloset.map((item) => {
            const isSelected = selectedIds.has(item.id)
            return (
              <button
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`xp-card p-3 flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                  isSelected ? 'ring-2 ring-xp-blue bg-[#d6e7f9]' : ''
                }`}
              >
                <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center text-3xl border border-[#aca899]">
                  {item.emoji}
                </div>
                <span className="font-semibold text-xs">{item.name}</span>
                <span className="text-[11px] text-xp-muted">{item.category}</span>
              </button>
            )
          })}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={selectedIds.size === 0}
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
            <div key={outfit.id} className="xp-card p-4 flex flex-col gap-2 relative group">
              <button
                onClick={() => setOutfits(prev => prev.filter(o => o.id !== outfit.id))}
                className="absolute top-2 right-2 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 cursor-pointer z-10"
                title="Delete outfit"
              >
                ✕
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                {outfit.items.slice(0, 4).map((item, i) => (
                  <div
                    key={i}
                    className="aspect-square rounded bg-xp-silver flex items-center justify-center text-xl border border-[#aca899]"
                  >
                    {item.emoji}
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
