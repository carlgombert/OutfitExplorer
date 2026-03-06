import { useState } from 'react'
import { Link } from 'react-router-dom'
import profilePic from '../assets/profile_picture.webp'

interface Comment {
  id: string
  username: string
  text: string
}

interface FriendOutfit {
  id: string
  username: string
  outfitName: string
  likes: number
  comments: Comment[]
}

const MOCK_FEED: FriendOutfit[] = [
  {
    id: '1', username: 'alex_style', outfitName: 'Casual Friday', likes: 12,
    comments: [
      { id: 'c1', username: 'jordan_fits', text: 'Love this combo!' },
      { id: 'c2', username: 'sam_wardrobe', text: 'Where did you get the jacket?' },
    ],
  },
  {
    id: '2', username: 'jordan_fits', outfitName: 'Summer Vibes', likes: 8,
    comments: [{ id: 'c3', username: 'alex_style', text: 'Perfect for the beach 🏖️' }],
  },
  {
    id: '3', username: 'sam_wardrobe', outfitName: 'Office Look', likes: 5,
    comments: [],
  },
  {
    id: '4', username: 'alex_style', outfitName: 'Weekend Chill', likes: 3,
    comments: [],
  },
]

export default function Friends() {
  const [liked, setLiked] = useState<Record<string, boolean>>({})
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(
    () => Object.fromEntries(MOCK_FEED.map((o) => [o.id, o.likes]))
  )
  const [comments, setComments] = useState<Record<string, Comment[]>>(
    () => Object.fromEntries(MOCK_FEED.map((o) => [o.id, o.comments]))
  )
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({})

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

  function toggleComments(id: string) {
    setExpandedComments((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function addComment(postId: string) {
    const text = (drafts[postId] || '').trim()
    if (!text) return
    const newComment: Comment = {
      id: crypto.randomUUID(),
      username: 'my_username',
      text,
    }
    setComments((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), newComment],
    }))
    setDrafts((prev) => ({ ...prev, [postId]: '' }))
  }

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Friends</h1>

      <div className="space-y-3 pr-1 max-w-md mx-auto">
        {MOCK_FEED.map((outfit) => {
          const postComments = comments[outfit.id] || []
          const expanded = expandedComments[outfit.id]

          return (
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

              {/* Footer: name + like + comment toggle */}
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">{outfit.outfitName}</p>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleComments(outfit.id)}
                    className="btn-xp flex items-center gap-1 text-xs !px-2 !py-0.5"
                  >
                    <span>💬</span>
                    <span>{postComments.length}</span>
                  </button>
                  <button
                    onClick={() => toggleLike(outfit.id)}
                    className="btn-xp flex items-center gap-1 text-xs !px-2 !py-0.5"
                  >
                    <span>{liked[outfit.id] ? '❤️' : '🤍'}</span>
                    <span>{likeCounts[outfit.id]}</span>
                  </button>
                </div>
              </div>

              {/* Comments section */}
              {expanded && (
                <div className="border-t border-[#aca899] pt-2 space-y-2">
                  {postComments.length === 0 && (
                    <p className="text-xs text-xp-muted">No comments yet</p>
                  )}
                  {postComments.map((c) => (
                    <div key={c.id} className="flex gap-2 items-start">
                      <img
                        src={profilePic}
                        alt={c.username}
                        className="w-5 h-5 rounded-full border border-[#aca899] object-cover shrink-0 mt-0.5"
                      />
                      <p className="text-xs">
                        <Link to={`/user/${c.username}`} className="font-bold hover:underline">{c.username}</Link>{' '}
                        {c.text}
                      </p>
                    </div>
                  ))}

                  {/* Add comment */}
                  <form
                    onSubmit={(e) => { e.preventDefault(); addComment(outfit.id) }}
                    className="flex gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={drafts[outfit.id] || ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [outfit.id]: e.target.value }))}
                      placeholder="Add a comment…"
                      className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-xp-blue"
                    />
                    <button
                      type="submit"
                      disabled={!(drafts[outfit.id] || '').trim()}
                      className="btn-xp text-xs !px-2 !py-0.5 disabled:opacity-40"
                    >
                      Post
                    </button>
                  </form>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
