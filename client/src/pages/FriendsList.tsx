import { useState } from 'react'
import { Link } from 'react-router-dom'
import profilePic from '../assets/profile_picture.jpg'

interface Friend {
  id: string
  username: string
}

const MOCK_FRIENDS: Friend[] = [
  { id: '1', username: 'alex_style' },
  { id: '2', username: 'jordan_fits' },
  { id: '3', username: 'sam_wardrobe' },
  { id: '4', username: 'taylor_drip' },
  { id: '5', username: 'casey_looks' },
]

export default function FriendsList() {
  const [friends, setFriends] = useState(MOCK_FRIENDS)

  const handleRemove = (id: string) => {
    setFriends((prev) => prev.filter((f) => f.id !== id))
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <h1 className="text-lg font-bold">Friends</h1>

      {friends.length === 0 ? (
        <div className="xp-card p-6 text-center text-xp-muted text-sm">
          You haven't added any friends yet.
        </div>
      ) : (
        <div className="space-y-2">
          {friends.map((friend) => (
            <div
              key={friend.id}
              className="xp-card px-4 py-3 flex items-center justify-between"
            >
              <Link to={`/user/${friend.username}`} className="flex items-center gap-3 hover:opacity-80">
                <img
                  src={profilePic}
                  alt={friend.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <span className="text-sm font-semibold">{friend.username}</span>
              </Link>
              <button
                className="btn-xp text-xs"
                onClick={() => handleRemove(friend.id)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-xp-muted text-center">
        {friends.length} friend{friends.length !== 1 ? 's' : ''}
      </p>
    </div>
  )
}
