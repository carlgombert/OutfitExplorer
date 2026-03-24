import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { fetchFriendRequests, acceptFriendRequest, removeFriend } from '../api/friendship'
import profilePic from '../assets/profile_picture.webp'

export default function Alerts() {
  const queryClient = useQueryClient()

  const { data: requests, isLoading, error } = useQuery({
    queryKey: ['friend-alerts'],
    queryFn: fetchFriendRequests
  })

  const acceptMutation = useMutation({
    mutationFn: acceptFriendRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friend-alerts'] })
      queryClient.invalidateQueries({ queryKey: ['friends'] })
    }
  })

  const dismissMutation = useMutation({
    mutationFn: removeFriend,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['friend-alerts'] })
    }
  })

  if (isLoading) {
    return <div className="p-10 text-center text-xp-muted italic text-sm">Loading alerts...</div>
  }

  if (error) {
    return <div className="p-10 text-center text-red-500 text-sm">Error loading alerts.</div>
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <h1 className="text-lg font-bold text-xp-blue">Alerts</h1>

      {requests?.length === 0 ? (
        <div className="xp-card p-8 text-center text-xp-muted text-sm border-dashed">
          No new alerts
        </div>
      ) : (
        <div className="space-y-2">
          {requests?.map((req) => (
            <div
              key={req.id}
              className="xp-card px-4 py-3 flex items-center justify-between animate-fade-in"
            >
              <Link to={`/user/${req.username}`} className="flex items-center gap-3 hover:opacity-80">
                <img
                  src={req.avatar_data || profilePic}
                  alt={req.username}
                  className="w-10 h-10 rounded-full border border-xp-silver object-cover shadow-sm"
                />
                <div>
                  <span className="text-sm font-semibold text-xp-blue">@{req.username}</span>
                  <p className="text-[11px] text-xp-muted">Sent you a friend request</p>
                </div>
              </Link>
              <div className="flex gap-2">
                <button
                  className="btn-xp-green text-xs px-3 py-1"
                  disabled={acceptMutation.isPending || dismissMutation.isPending}
                  onClick={() => acceptMutation.mutate(req.username)}
                >
                  {acceptMutation.isPending ? '...' : 'Accept'}
                </button>
                <button
                  className="btn-xp text-xs px-3 py-1"
                  disabled={acceptMutation.isPending || dismissMutation.isPending}
                  onClick={() => dismissMutation.mutate(req.username)}
                >
                  {dismissMutation.isPending ? '...' : 'Dismiss'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
