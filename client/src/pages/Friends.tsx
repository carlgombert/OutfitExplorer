import { useState } from 'react'
import { Link } from 'react-router-dom'
import profilePic from '../assets/profile_picture.webp'

interface FriendOutfit {
  id: string
  username: string
  outfitName: string
  likes: number
}

const MOCK_FEED: FriendOutfit[] = [
  { id: '1', username: 'alex_style', outfitName: 'Casual Friday', likes: 12 },
  { id: '2', username: 'jordan_fits', outfitName: 'Summer Vibes', likes: 8 },
  { id: '3', username: 'sam_wardrobe', outfitName: 'Office Look', likes: 5 },
  { id: '4', username: 'alex_style', outfitName: 'Weekend Chill', likes: 3 },
]

export default function Friends() {
  const [liked, setLiked] = useState<Record<string, boolean>>({})
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(
    () => Object.fromEntries(MOCK_FEED.map((o) => [o.id, o.likes]))
  )

  function toggleLike(id: string) {
    setLiked((prev) => {
      const wasLiked = prev[id]
      setLikeCounts((counts) => ({
        ...counts,
        [id]: counts[id] + (wasLiked ? -1 : 1),
      }))
      return { ...prev, [id]: !wasLiked }
    })
  }

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Friends</h1>

      <div className="space-y-3 pr-1 max-w-md mx-auto">
        {MOCK_FEED.map((outfit) => (
          <div key={outfit.id} className="xp-card p-4 flex flex-col gap-3">
            {/* Header: pfp + username */}
            <div className="flex items-center justify-between">
              <Link to={`/user/${outfit.username}`} className="flex items-center gap-2 hover:opacity-80">
                <img
                  src={profilePic}
                  alt={outfit.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
              </Link>
              <Link to={`/user/${outfit.username}`} className="text-xs font-semibold hover:underline">{outfit.username}</Link>
            </div>

            {/* Outfit preview slots */}
            <div className="grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="aspect-square rounded bg-xp-silver flex items-center justify-center text-xl border border-[#aca899]"
                >
                  {['👕', '👖', '👟', '🧢'][slot]}
                </div>
              ))}
            </div>

            {/* Footer: name + like */}
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">{outfit.outfitName}</p>
              <button
                onClick={() => toggleLike(outfit.id)}
                className="btn-xp flex items-center gap-1 text-xs !px-2 !py-0.5"
              >
                <span>{liked[outfit.id] ? '❤️' : '🤍'}</span>
                <span>{likeCounts[outfit.id]}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
