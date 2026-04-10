import { useState } from 'react'

interface ClothingItem {
  id: string
  name: string
  emoji: string
}

const SAVED_OUTFITS = [
  { id: 'o1', name: 'Casual Friday', items: [
    { id: 'c1', name: 'White T-Shirt', emoji: '👕' },
    { id: 'c4', name: 'Black Jeans', emoji: '👖' },
    { id: 'c7', name: 'White Sneakers', emoji: '👟' },
  ]},
  { id: 'o2', name: 'Smart Casual', items: [
    { id: 'c3', name: 'Flannel Shirt', emoji: '👔' },
    { id: 'c6', name: 'Cargo Pants', emoji: '👖' },
    { id: 'c8', name: 'Black Boots', emoji: '🥾' },
  ]},
  { id: 'o3', name: 'Weekend Chill', items: [
    { id: 'c2', name: 'Blue Hoodie', emoji: '🧥' },
    { id: 'c5', name: 'Khaki Shorts', emoji: '🩳' },
    { id: 'c7', name: 'White Sneakers', emoji: '👟' },
    { id: 'c9', name: 'Baseball Cap', emoji: '🧢' },
  ]},
  { id: 'o4', name: 'Dark Monochrome', items: [
    { id: 'c2', name: 'Blue Hoodie', emoji: '🧥' },
    { id: 'c4', name: 'Black Jeans', emoji: '👖' },
    { id: 'c8', name: 'Black Boots', emoji: '🥾' },
    { id: 'c10', name: 'Silver Watch', emoji: '⌚' },
  ]},
]

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay()
}

function formatMonthYear(year: number, month: number) {
  return new Date(year, month).toLocaleString('default', { month: 'long', year: 'numeric' })
}

function toKey(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export default function Calendar() {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [planned, setPlanned] = useState<Record<string, { outfitId: string; outfitName: string; items: ClothingItem[] }>>({})
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  const daysInMonth = getDaysInMonth(year, month)
  const firstDay = getFirstDayOfMonth(year, month)
  const todayKey = toKey(today.getFullYear(), today.getMonth(), today.getDate())

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
    setSelectedDay(null)
  }

  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
    setSelectedDay(null)
  }

  function assignOutfit(outfitId: string) {
    if (selectedDay === null) return
    const outfit = SAVED_OUTFITS.find(o => o.id === outfitId)
    if (!outfit) return
    const key = toKey(year, month, selectedDay)
    setPlanned(prev => ({ ...prev, [key]: { outfitId, outfitName: outfit.name, items: outfit.items } }))
  }

  function clearDay() {
    if (selectedDay === null) return
    const key = toKey(year, month, selectedDay)
    setPlanned(prev => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const selectedKey = selectedDay !== null ? toKey(year, month, selectedDay) : null
  const selectedOutfit = selectedKey ? planned[selectedKey] : null

  // Build calendar grid cells
  const cells: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">📅 Outfit Planner</h2>

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <button onClick={prevMonth} className="btn-xp px-3 py-1 text-sm">◀ Prev</button>
        <span className="font-bold text-sm">{formatMonthYear(year, month)}</span>
        <button onClick={nextMonth} className="btn-xp px-3 py-1 text-sm">Next ▶</button>
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-px bg-[#aca899] dark:bg-[#3a3a5c] border border-[#aca899] dark:border-[#3a3a5c] rounded-sm overflow-hidden">
        {/* Day headers */}
        {DAY_NAMES.map(d => (
          <div key={d} className="bg-xp-silver text-center text-[10px] font-bold py-1 uppercase tracking-wide">{d}</div>
        ))}

        {/* Day cells */}
        {cells.map((day, i) => {
          if (day === null) return <div key={`e-${i}`} className="bg-xp-panel min-h-[60px] md:min-h-[80px]" />
          const key = toKey(year, month, day)
          const isToday = key === todayKey
          const isSelected = day === selectedDay
          const entry = planned[key]
          return (
            <button
              key={key}
              onClick={() => setSelectedDay(day === selectedDay ? null : day)}
              className={`bg-white dark:bg-[#1e1e2f] dark:text-[#d4d4d4] text-left flex flex-col p-1 min-h-[60px] md:min-h-[80px] transition-colors cursor-pointer
                ${isSelected ? 'ring-2 ring-inset ring-xp-blue bg-blue-50 dark:bg-[#1e2a3a]' : 'hover:bg-blue-50/50 dark:hover:bg-[#252545]'}
                ${isToday ? 'font-bold' : ''}`}
            >
              <span className={`text-[11px] leading-none ${isToday ? 'bg-xp-blue text-white rounded-full w-5 h-5 flex items-center justify-center' : ''}`}>
                {day}
              </span>
              {entry && (
                <div className="mt-0.5 flex flex-wrap gap-0.5 overflow-hidden">
                  {entry.items.slice(0, 3).map(item => (
                    <span key={item.id} className="text-xs leading-none">{item.emoji}</span>
                  ))}
                  {entry.items.length > 3 && <span className="text-[9px] text-xp-muted">+{entry.items.length - 3}</span>}
                </div>
              )}
              {entry && (
                <span className="text-[8px] text-xp-muted truncate w-full mt-auto leading-tight hidden md:block">{entry.outfitName}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Selected day panel */}
      {selectedDay !== null && (
        <div className="xp-card flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">
              {new Date(year, month, selectedDay).toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric' })}
            </h3>
            <button onClick={() => setSelectedDay(null)} className="text-xs text-xp-muted hover:text-xp-text">✕ Close</button>
          </div>

          {selectedOutfit ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-xp-blue">Planned:</span>
                <span className="text-sm font-bold">{selectedOutfit.outfitName}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedOutfit.items.map(item => (
                  <div key={item.id} className="flex items-center gap-1 bg-xp-silver px-2 py-1 rounded text-xs">
                    <span>{item.emoji}</span>
                    <span>{item.name}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 mt-1">
                <button onClick={clearDay} className="btn-xp text-xs px-3 py-1">Remove Outfit</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-xp-muted">No outfit planned. Choose one below:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SAVED_OUTFITS.map(outfit => (
                  <button
                    key={outfit.id}
                    onClick={() => assignOutfit(outfit.id)}
                    className="xp-card flex items-center gap-2 text-left hover:ring-2 hover:ring-xp-blue transition-shadow cursor-pointer"
                  >
                    <div className="flex gap-0.5 text-lg shrink-0">
                      {outfit.items.slice(0, 3).map(item => (
                        <span key={item.id}>{item.emoji}</span>
                      ))}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold truncate">{outfit.name}</span>
                      <span className="text-[10px] text-xp-muted">{outfit.items.length} items</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
