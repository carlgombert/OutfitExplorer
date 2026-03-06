import { useState } from 'react'

interface Outfit {
  id: string
  name: string
  createdAt: string
}

export default function Outfits() {
  const [outfits, setOutfits] = useState<Outfit[]>([])

  const handleCreate = () => {
    const newOutfit: Outfit = {
      id: crypto.randomUUID(),
      name: `Outfit ${outfits.length + 1}`,
      createdAt: new Date().toLocaleDateString(),
    }
    setOutfits((prev) => [...prev, newOutfit])
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="text-3xl font-extrabold text-aero-deep">My Outfits</h1>
        <button onClick={handleCreate} className="btn-aero">
          + New Outfit
        </button>
      </div>

      {/* Grid */}
      {outfits.length === 0 ? (
        <div className="glass p-12 text-center text-aero-muted">
          <p className="text-lg mb-2">No outfits saved</p>
          <p className="text-sm">
            Create your first outfit by clicking <strong>"+ New Outfit"</strong>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {outfits.map((outfit) => (
            <div key={outfit.id} className="glass p-6 flex flex-col gap-3">
              {/* Placeholder slots */}
              <div className="grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="aspect-square rounded-lg bg-aero-sky/30 flex items-center justify-center text-2xl"
                  >
                    {['👕', '👖', '👟', '🧢'][slot]}
                  </div>
                ))}
              </div>
              <h3 className="font-bold text-lg">{outfit.name}</h3>
              <p className="text-xs text-aero-muted">Created {outfit.createdAt}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
