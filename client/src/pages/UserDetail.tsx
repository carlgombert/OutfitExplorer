import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import profilePic from '../assets/profile_picture.jpg'

const INITIAL_FRIENDS = new Set(['alex_style', 'jordan_fits', 'sam_wardrobe'])

const MOCK_USERS: Record<string, { username: string; bio: string; outfits: string[]; isPrivate?: boolean }> = {
  alex_style: { username: 'alex_style', bio: 'Streetwear enthusiast 🔥', outfits: ['Casual Friday', 'Weekend Chill'] },
  jordan_fits: { username: 'jordan_fits', bio: 'Minimalist fits only.', outfits: ['Summer Vibes'] },
  sam_wardrobe: { username: 'sam_wardrobe', bio: 'Fashion is art.', outfits: ['Office Look'] },
  taylor_drip: { username: 'taylor_drip', bio: 'Drip or drown 💧', outfits: ['Night Out', 'Beach Day'], isPrivate: true },
  casey_looks: { username: 'casey_looks', bio: 'Cozy fits all day.', outfits: ['Layered Look'] },
  morgan_threads: { username: 'morgan_threads', bio: 'Thrift king 👑', outfits: ['Vintage Mix'] },
  riley_outfits: { username: 'riley_outfits', bio: 'Color lover.', outfits: ['Rainbow Set'], isPrivate: true },
}

export default function UserDetail() {
  const { username } = useParams<{ username: string }>()
  const user = username ? MOCK_USERS[username] : undefined
  const [friends, setFriends] = useState(INITIAL_FRIENDS)

  const isFriend = username ? friends.has(username) : false

  function toggleFriend() {
    if (!username) return
    setFriends(prev => {
      const next = new Set(prev)
      if (next.has(username)) next.delete(username)
      else next.add(username)
      return next
    })
  }

  if (!user) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <Link to="/friends" className="btn-xp text-xs">&larr; Back</Link>
        <div className="xp-card p-6 text-center text-xp-muted text-sm">
          User not found.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <Link to="/friends" className="btn-xp text-xs">&larr; Back</Link>

      {/* Profile header */}
      <div className="xp-card p-5 flex flex-col items-center gap-3 text-center">
        <img
          src={profilePic}
          alt={user.username}
          className="w-20 h-20 rounded-full border-2 border-[#aca899] object-cover"
        />
        <h1 className="text-lg font-bold">{user.username}</h1>
        <p className="text-sm text-xp-muted">{user.bio}</p>
        {user.isPrivate && (
          <span className="text-[10px] bg-xp-silver text-xp-muted px-2 py-0.5 rounded-full">🔒 Private Profile</span>
        )}
        <button
          onClick={toggleFriend}
          className={isFriend ? 'btn-xp text-xs' : 'btn-xp-green text-xs'}
        >
          {isFriend ? 'Remove Friend' : 'Add Friend'}
        </button>
      </div>

      {/* Outfits */}
      {user.isPrivate && !isFriend ? (
        <div className="xp-card p-8 text-center text-xp-muted">
          <p className="text-sm">🔒 This profile is private</p>
          <p className="text-xs mt-1">Add them as a friend to see their outfits.</p>
        </div>
      ) : (
        <>
          <h2 className="text-sm font-bold">Outfits</h2>
          <div className="space-y-3">
        {user.outfits.map((name) => (
          <div key={name} className="xp-card p-4 flex flex-col gap-2">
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
            <p className="text-sm font-bold">{name}</p>
          </div>
        ))}
      </div>
        </>
      )}
    </div>
  )
}
