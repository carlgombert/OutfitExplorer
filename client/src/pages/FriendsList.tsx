import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchFriends, removeFriend, fetchFriendRequests, acceptFriendRequest } from '../api/friendship'
import profilePic from '../assets/profile_picture.webp'

export default function FriendsList() {
  const { username } = useParams<{ username?: string }>()
  const queryClient = useQueryClient()

  const { data: friends = [], isLoading: friendsLoading } = useQuery({
    queryKey: ['friends', username],
    queryFn: () => fetchFriends(username),
  })

  // Only fetch alerts for own profile
  const { data: alerts = [], isLoading: alertsLoading } = useQuery({
    queryKey: ['friend-alerts'],
    queryFn: fetchFriendRequests,
    enabled: !username,
  })

  const removeMutation = useMutation({
    mutationFn: (u: string) => removeFriend(u),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] })
    },
  })

  const acceptMutation = useMutation({
    mutationFn: (u: string) => acceptFriendRequest(u),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friends'] })
      queryClient.invalidateQueries({ queryKey: ['friend-alerts'] })
    },
  })

  const isOwnList = !username

  if (friendsLoading || alertsLoading) {
    return <div className="p-10 text-center text-xp-muted italic text-sm">Loading friends...</div>
  }

  return (
    <div className="space-y-6 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">
          {isOwnList ? 'Friends' : `@${username}'s Friends`}
        </h1>
        {isOwnList && <Link to="/add-friends" className="btn-xp text-xs">Add Friends</Link>}
        {!isOwnList && <Link to={`/user/${username}`} className="btn-xp text-xs">&larr; Back to Profile</Link>}
      </div>

      {/* Pending Requests / Alerts - Only visible on your own list */}
      {isOwnList && alerts.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase text-xp-muted px-1">Friend Requests</h2>
          {alerts.map((alert) => (
            <div key={alert.id} className="xp-card px-4 py-3 flex items-center justify-between bg-xp-silver/30">
              <Link to={`/user/${alert.username}`} className="flex items-center gap-3 hover:opacity-80">
                <img
                  src={alert.avatar_data || profilePic}
                  alt={alert.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <span className="text-sm font-semibold">{alert.username}</span>
              </Link>
              <button
                className="btn-xp-green text-xs"
                onClick={() => acceptMutation.mutate(alert.username)}
                disabled={acceptMutation.isPending}
              >
                Accept
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Friends List */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold uppercase text-xp-muted px-1">
          {isOwnList ? 'Your Friends' : 'Friends'} ({friends.length})
        </h2>
        {friends.length === 0 ? (
          <div className="xp-card p-6 text-center text-xp-muted text-sm border-dashed">
            You haven't added any friends yet.
          </div>
        ) : (
          friends.map((friend) => (
            <div
              key={friend.id}
              className="xp-card px-4 py-3 flex items-center justify-between"
            >
              <Link to={`/user/${friend.username}`} className="flex items-center gap-3 hover:opacity-80">
                <img
                  src={friend.avatar_data || profilePic}
                  alt={friend.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <span className="text-sm font-semibold">{friend.username}</span>
              </Link>
              {isOwnList && (
                <button
                  className="btn-xp text-xs text-red-600 hover:text-red-700"
                  onClick={() => {
                    if (confirm(`Remove ${friend.username} from friends?`)) {
                      removeMutation.mutate(friend.username)
                    }
                  }}
                  disabled={removeMutation.isPending}
                >
                  Remove
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
