import { useState } from 'react'
import { Link } from 'react-router-dom'
import profilePic from '../assets/profile_picture.jpg'

interface FriendRequest {
  id: string
  username: string
}

const MOCK_REQUESTS: FriendRequest[] = [
  { id: '1', username: 'casey_looks' },
  { id: '2', username: 'morgan_threads' },
  { id: '3', username: 'riley_outfits' },
]

export default function Alerts() {
  const [accepted, setAccepted] = useState<Set<string>>(new Set())
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  const pending = MOCK_REQUESTS.filter(
    (r) => !accepted.has(r.id) && !dismissed.has(r.id)
  )

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <h1 className="text-lg font-bold">Alerts</h1>

      {pending.length === 0 ? (
        <div className="xp-card p-6 text-center text-xp-muted text-sm">
          No new alerts
        </div>
      ) : (
        <div className="space-y-2">
          {pending.map((req) => (
            <div
              key={req.id}
              className="xp-card px-4 py-3 flex items-center justify-between"
            >
              <Link to={`/user/${req.username}`} className="flex items-center gap-3 hover:opacity-80">
                <img
                  src={profilePic}
                  alt={req.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <div>
                  <span className="text-sm font-semibold">{req.username}</span>
                  <p className="text-[11px] text-xp-muted">added you as a friend</p>
                </div>
              </Link>
              <div className="flex gap-1.5">
                <button
                  className="btn-xp-green text-xs"
                  onClick={() => setAccepted((s) => new Set(s).add(req.id))}
                >
                  Accept
                </button>
                <button
                  className="btn-xp text-xs"
                  onClick={() => setDismissed((s) => new Set(s).add(req.id))}
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {accepted.size > 0 && (
        <div className="text-xs text-xp-muted text-center">
          {accepted.size} request{accepted.size > 1 ? 's' : ''} accepted ✓
        </div>
      )}
    </div>
  )
}
