import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchUserByUsername } from '../api/auth'
import { fetchUserOutfits } from '../api/outfits'
import { useAuth } from '../context/AuthContext'
import profilePic from '../assets/profile_picture.webp'

export default function UserDetail() {
  const { username } = useParams<{ username: string }>()
  const { username: currentUsername } = useAuth()

  // Fetch target user profile
  const { data: user, isLoading: userLoading, error: userError } = useQuery({
    queryKey: ['user', username],
    queryFn: () => fetchUserByUsername(username!),
    enabled: !!username
  })

  // Fetch target user's outfits (only once we have user ID)
  const { data: outfits, isLoading: outfitsLoading } = useQuery({
    queryKey: ['user-outfits', user?.id],
    queryFn: () => fetchUserOutfits(user!.id),
    enabled: !!user?.id
  })

  // Placeholder for friend status (could be integrated with a real friendship API later)
  const isFriend = false
  const isOwnProfile = username === currentUsername

  if (userLoading) return <div className="p-10 text-center text-xp-muted">Searching for user...</div>

  if (userError || !user) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <Link to="/friends" className="btn-xp text-xs">&larr; Back</Link>
        <div className="xp-card p-6 text-center text-xp-muted text-sm border-red-200 bg-red-50 text-red-600">
          User "@ {username}" not found.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 max-w-md mx-auto pb-10">
      {/* Profile header */}
      <div className="xp-card p-5 flex flex-col items-center gap-3 text-center">
        <img
          src={user.avatar_data || profilePic}
          alt={user.username}
          className="w-20 h-20 rounded-full border-2 border-[#aca899] object-cover bg-white"
        />
        <h1 className="text-lg font-bold">@{user.username}</h1>
        <p className="text-sm text-xp-muted italic">{user.bio || "No bio yet."}</p>
        {user.is_private && (
          <span className="text-[10px] bg-xp-silver text-xp-muted px-2 py-0.5 rounded-full border border-[#aca899]">🔒 Private Profile</span>
        )}
        {!isOwnProfile && (
          <button
            className={isFriend ? 'btn-xp text-xs' : 'btn-xp-green text-xs'}
          >
            {isFriend ? 'Remove Friend' : 'Add Friend'}
          </button>
        )}
      </div>

      {/* Outfits */}
      {user.is_private && !isFriend ? (
        <div className="xp-card p-8 text-center text-xp-muted border-dashed">
          <p className="text-sm font-bold">🔒 This profile is private</p>
          <p className="text-xs mt-1">Friendship logic coming soon!</p>
        </div>
      ) : (
        <>
          <h2 className="text-sm font-bold flex items-center gap-2 px-1">
            Outfits
            <span className="text-[10px] font-normal text-xp-muted">({outfits?.length || 0})</span>
          </h2>

          {outfitsLoading ? (
            <div className="text-center p-4 text-xs text-xp-muted italic">Loading outfits...</div>
          ) : outfits && outfits.length > 0 ? (
            <div className="space-y-4">
              {outfits.map((outfit: any) => (
                <div key={outfit.id} className="xp-card p-4 flex flex-col gap-3">
                  <p className="text-xs font-bold text-xp-blue mb-1">{outfit.name}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {/* Display up to 4 items */}
                    {[0, 1, 2, 3].map((idx) => {
                      const item = outfit.items[idx]
                      return (
                        <div
                          key={idx}
                          className="aspect-square rounded bg-[#f0f0f0] flex items-center justify-center border border-[#aca899] overflow-hidden"
                        >
                          {item ? (
                            <img src={item.image_data} alt={item.name} className="w-full h-full object-cover" title={item.name} />
                          ) : (
                            <span className="text-xp-silver/50 text-xs">Empty</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="xp-card p-8 text-center text-xp-muted italic text-xs">
              No outfits shared yet.
            </div>
          )}
        </>
      )}
    </div>
  )
}
