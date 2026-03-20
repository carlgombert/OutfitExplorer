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
    <div className="max-w-6xl mx-auto pb-10 px-2 md:px-0">
      <div className="flex flex-col md:flex-row gap-6 items-start mt-2">

        {/* Sidebar: Profile Info */}
        <aside className="w-full md:w-72 shrink-0 space-y-4">
          <div className="xp-card p-5 flex flex-col items-center gap-4 text-center">
            <div className="relative">
              <img
                src={user.avatar_data || profilePic}
                alt={user.username}
                className="w-28 h-28 md:w-32 md:h-32 rounded-full border-2 border-[#aca899] object-cover bg-white shadow-sm"
              />
              {user.is_private && (
                <div className="absolute bottom-1 right-1 bg-xp-silver border border-[#aca899] p-1.5 rounded-full shadow-sm" title="Private Profile">
                  🔒
                </div>
              )}
            </div>

            <div className="space-y-1">
              <h1 className="text-xl font-bold">@{user.username}</h1>
              <p className="text-sm text-xp-muted italic px-2">
                {user.bio || "This user hasn't added a bio yet."}
              </p>
            </div>

            <div className="w-full pt-4 border-t border-xp-silver/50 flex flex-col gap-2">
              {!isOwnProfile && (
                <button
                  className={isFriend ? 'btn-xp w-full py-2' : 'btn-xp-green w-full py-2'}
                >
                  {isFriend ? 'Remove Friend' : 'Add Friend'}
                </button>
              )}
              {isOwnProfile && (
                <Link to="/edit_profile" className="btn-xp w-full py-2 text-center text-xs">
                  Edit Profile
                </Link>
              )}
            </div>
          </div>

          {/* Additional Sidebar Info */}
          <div className="xp-card p-4 hidden md:block">
            <h3 className="text-xs font-bold uppercase text-xp-muted mb-3">User Stats</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span>Member since:</span>
                <span className="font-bold">{new Date(user.created_at).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span>Total Outfits:</span>
                <span className="font-bold">{outfits?.length || 0}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content: Outfits Grid */}
        <main className="flex-1 min-w-0 w-full">
          {user.is_private && !isFriend && !isOwnProfile ? (
            <div className="xp-card p-12 flex flex-col items-center justify-center text-center text-xp-muted border-dashed border-2">
              <div className="text-4xl mb-3">🔒</div>
              <p className="text-sm font-bold">This profile is private</p>
              <p className="text-xs mt-1">Add them as a friend to see their outfit collection!</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  Outfits
                  <span className="text-[10px] font-normal text-xp-muted bg-xp-silver px-2 py-0.5 rounded-full border border-[#aca899]">
                    {outfits?.length || 0}
                  </span>
                </h2>
              </div>

              {outfitsLoading ? (
                <div className="xp-card p-10 text-center text-xs text-xp-muted italic">
                  Loading user outfits...
                </div>
              ) : outfits && outfits.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {outfits.map((outfit) => (
                      <div
                        key={outfit.id}
                        className="xp-card p-4 flex flex-col gap-2 relative group cursor-pointer hover:ring-2 hover:ring-xp-blue hover:bg-[#f6f6f6] transition-all"
                      >
                        <div className="grid grid-cols-2 gap-1.5">
                          {outfit.items.slice(0, 4).map((item, i) => (
                            <div
                              key={i}
                              className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden"
                            >
                              <img src={item.image_data} alt={item.name} className="w-full h-full object-cover" />
                            </div>
                          ))}
                          {/* Fill empty slots up to 4 */}
                          {Array.from({ length: Math.max(0, 4 - outfit.items.length) }).map((_, i) => (
                            <div
                              key={`empty-${i}`}
                              className="aspect-square rounded bg-xp-silver flex items-center justify-center text-xl border border-[#aca899] text-xp-muted"
                            >
                              —
                            </div>
                          ))}
                        </div>
                        <h3 className="font-bold text-sm">{outfit.name}</h3>
                        <p className="text-[11px] text-xp-muted">
                          {outfit.items.length} item{outfit.items.length !== 1 && 's'} · Created {new Date(outfit.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="xp-card p-12 text-center text-xp-muted italic text-sm border-dashed">
                  <p>No outfits shared yet.</p>
                  <p className="text-xs mt-1">Check back later or follow this user!</p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
