import { useState } from 'react'
import { Link } from 'react-router-dom'
import profilePic from '../assets/profile_picture.webp'

interface UserResult {
  id: string
  username: string
}

const MOCK_USERS: UserResult[] = [
  { id: '1', username: 'alex_style' },
  { id: '2', username: 'jordan_fits' },
  { id: '3', username: 'sam_wardrobe' },
  { id: '5', username: 'casey_looks' },
  { id: '6', username: 'morgan_threads' },
]

export default function AddFriends() {
  const [query, setQuery] = useState('')
  const [added, setAdded] = useState<Set<string>>(new Set())

  const results = query.trim()
    ? MOCK_USERS.filter((u) =>
        u.username.toLowerCase().includes(query.toLowerCase())
      )
    : []

  const handleAdd = (id: string) => {
    setAdded((prev) => new Set(prev).add(id))
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <h1 className="text-lg font-bold">Add Friends</h1>

      {/* Search input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by username..."
          className="flex-1 px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
        />
        <button className="btn-xp" onClick={() => {}}>
          Search
        </button>
      </div>

      {/* Results */}
      {query.trim() && results.length === 0 && (
        <div className="xp-card p-4 text-center text-xp-muted text-sm">
          No users found matching "{query}"
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          {results.map((user) => (
            <div
              key={user.id}
              className="xp-card px-4 py-3 flex items-center justify-between"
            >
              <Link to={`/user/${user.username}`} className="flex items-center gap-3 hover:opacity-80">
                <img
                  src={profilePic}
                  alt={user.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <span className="text-sm font-semibold">{user.username}</span>
              </Link>
              {added.has(user.id) ? (
                <span className="text-xs text-xp-muted font-semibold">Added ✓</span>
              ) : (
                <button
                  className="btn-xp-green text-xs"
                  onClick={() => handleAdd(user.id)}
                >
                  Add Friend
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
