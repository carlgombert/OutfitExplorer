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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="text-3xl font-extrabold text-aero-deep">My Closet</h1>
        <button onClick={handleAddPlaceholder} className="btn-aero">
          + Add Item
        </button>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
              activeCategory === cat
                ? 'bg-aero-leaf text-white shadow-md'
                : 'glass-light text-aero-deep hover:bg-white/60'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="glass p-12 text-center text-aero-muted">
          <p className="text-lg mb-2">No items yet</p>
          <p className="text-sm">
            Click <strong>"+ Add Item"</strong> to start building your closet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className="glass-light p-4 flex flex-col items-center gap-2">
              <div className="w-full aspect-square rounded-lg bg-aero-sky/40 flex items-center justify-center text-4xl">
                👕
              </div>
              <span className="font-semibold text-sm">{item.name}</span>
              <span className="text-xs text-aero-muted">{item.category}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
