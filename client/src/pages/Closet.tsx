import { useState } from 'react'

interface ClothingItem {
  id: string
  name: string
  category: string
  imageUrl: string
}

const CATEGORIES = ['All', 'Tops', 'Bottoms', 'Shoes', 'Accessories']

export default function Closet() {
  const [items, setItems] = useState<ClothingItem[]>([])
  const [activeCategory, setActiveCategory] = useState('All')

  const filtered =
    activeCategory === 'All'
      ? items
      : items.filter((i) => i.category === activeCategory)

  const handleAddPlaceholder = () => {
    const newItem: ClothingItem = {
      id: crypto.randomUUID(),
      name: `Item ${items.length + 1}`,
      category: CATEGORIES[Math.floor(Math.random() * (CATEGORIES.length - 1)) + 1],
      imageUrl: '',
    }
    setItems((prev) => [...prev, newItem])
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">My Closet</h1>
        <button onClick={handleAddPlaceholder} className="btn-xp-green">
          + Add Item
        </button>
      </div>

      {/* Category filter */}
      <div className="flex gap-1.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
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
          {filtered.map((item) => (
            <div key={item.id} className="xp-card p-3 flex flex-col items-center gap-1.5">
              <div className="w-full aspect-square rounded bg-xp-silver flex items-center justify-center text-3xl border border-[#aca899]">
                👕
              </div>
              <span className="font-semibold text-xs">{item.name}</span>
              <span className="text-[11px] text-xp-muted">{item.category}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
