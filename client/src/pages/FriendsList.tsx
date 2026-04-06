import { useParams, Link } from "react-router-dom";
import {
  useQuery,
  useMutation,
  useQueryClient,
  useQueries,
} from "@tanstack/react-query";
import {
  fetchFriends,
  type Friend,
  removeFriend,
  fetchFriendRequests,
  acceptFriendRequest,
  sendFriendRequest,
} from "../api/friendship";
import { useState } from "react";
import { getStoredUsername } from "../api/auth";
import profilePic from "../assets/profile_picture.webp";
import { qk } from "../util/queryKeys";

export default function FriendsList() {
  const { username } = useParams<{ username?: string }>();
  const queryClient = useQueryClient();
  const currentUsername = getStoredUsername();
  const [optimisticRequested, setOptimisticRequested] = useState<Set<string>>(
    new Set(),
  );
  const friendsQueryKey = qk.friends(username);

  const { data: friends = [], isLoading: friendsLoading } = useQuery({
    queryKey: friendsQueryKey,
    queryFn: () => fetchFriends(username),
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Only fetch alerts for own profile
  const { data: alerts = [], isLoading: alertsLoading } = useQuery({
    queryKey: qk.friendAlerts(),
    queryFn: fetchFriendRequests,
    enabled: !username,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: !username ? 15 * 1000 : false,
  });

  // Fetch friends-of-friends for suggested friends (only on own profile)
  const friendsOfFriendsQueries = useQueries({
    queries: !username
      ? friends.map((friend) => ({
          queryKey: qk.friends(friend.username),
          queryFn: () => fetchFriends(friend.username),
          staleTime: 30 * 1000,
          refetchOnWindowFocus: true,
          refetchOnReconnect: true,
        }))
      : [],
  });

  const suggestedFriends = !username
    ? (() => {
        const friendUsernames = new Set(friends.map((f) => f.username));
        const mutualCounts: {
          [username: string]: { data: any; count: number };
        } = {};

        for (const query of friendsOfFriendsQueries) {
          if (query.data) {
            for (const friend of query.data) {
              if (
                friend.username !== currentUsername &&
                !friendUsernames.has(friend.username) &&
                !optimisticRequested.has(friend.username)
              ) {
                if (!mutualCounts[friend.username]) {
                  mutualCounts[friend.username] = { data: friend, count: 0 };
                }
                mutualCounts[friend.username].count++;
              }
            }
          }
        }

        return Object.values(mutualCounts)
          .sort((a, b) => b.count - a.count)
          .slice(0, 10)
          .map((item) => ({ ...item.data, mutualCount: item.count }));
      })()
    : [];

  const suggestedLoading =
    !username && friendsOfFriendsQueries.some((q) => q.isLoading);

  const removeMutation = useMutation({
    mutationFn: (u: string) => removeFriend(u),
    onMutate: async (removedUsername) => {
      await queryClient.cancelQueries({ queryKey: friendsQueryKey });
      const previousFriends =
        queryClient.getQueryData<Friend[]>(friendsQueryKey) || [];

      queryClient.setQueryData<Friend[]>(
        friendsQueryKey,
        previousFriends.filter((f) => f.username !== removedUsername),
      );

      return { previousFriends };
    },
    onError: (_error, _removedUsername, context) => {
      if (context) {
        queryClient.setQueryData(friendsQueryKey, context.previousFriends);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: friendsQueryKey });
    },
  });

  const acceptMutation = useMutation({
    mutationFn: (u: string) => acceptFriendRequest(u),
    onMutate: async (acceptedUsername) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: friendsQueryKey }),
        queryClient.cancelQueries({ queryKey: qk.friendAlerts() }),
      ]);

      const previousFriends =
        queryClient.getQueryData<Friend[]>(friendsQueryKey) || [];
      const previousAlerts =
        queryClient.getQueryData<Friend[]>(qk.friendAlerts()) || [];
      const acceptedFriend = previousAlerts.find(
        (a) => a.username === acceptedUsername,
      );

      queryClient.setQueryData<Friend[]>(
        qk.friendAlerts(),
        previousAlerts.filter((a) => a.username !== acceptedUsername),
      );

      if (
        acceptedFriend &&
        !previousFriends.some((f) => f.username === acceptedUsername)
      ) {
        queryClient.setQueryData<Friend[]>(friendsQueryKey, [
          acceptedFriend,
          ...previousFriends,
        ]);
      }

      return { previousFriends, previousAlerts };
    },
    onError: (_error, _acceptedUsername, context) => {
      if (context) {
        queryClient.setQueryData(friendsQueryKey, context.previousFriends);
        queryClient.setQueryData(qk.friendAlerts(), context.previousAlerts);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: friendsQueryKey });
      queryClient.invalidateQueries({ queryKey: qk.friendAlerts() });
    },
  });

  const sendRequestMutation = useMutation({
    mutationFn: (u: string) => sendFriendRequest(u),
    onMutate: async (requestedUsername) => {
      setOptimisticRequested((prev) => new Set(prev).add(requestedUsername));
      return { requestedUsername };
    },
    onError: (_error, _requestedUsername, context) => {
      if (context) {
        setOptimisticRequested((prev) => {
          const next = new Set(prev);
          next.delete(context.requestedUsername);
          return next;
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: friendsQueryKey });
    },
  });

  const isOwnList = !username;

  if (friendsLoading || alertsLoading || suggestedLoading) {
    return (
      <div className="p-10 text-center text-xp-muted italic text-sm">
        Loading friends...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">
          {isOwnList ? "Friends" : `@${username}'s Friends`}
        </h1>
        {isOwnList && (
          <Link to="/add-friends" className="btn-xp text-xs">
            Add Friends
          </Link>
        )}
        {!isOwnList && (
          <Link to={`/user/${username}`} className="btn-xp text-xs">
            &larr; Back to Profile
          </Link>
        )}
      </div>

      {/* Pending Requests / Alerts - Only visible on your own list */}
      {isOwnList && alerts.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase text-xp-muted px-1">
            Friend Requests
          </h2>
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="xp-card px-4 py-3 flex items-center justify-between bg-xp-silver/30"
            >
              <Link
                to={`/user/${alert.username}`}
                className="flex items-center gap-3 hover:opacity-80"
              >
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
          {isOwnList ? "Your Friends" : "Friends"} ({friends.length})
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
              <Link
                to={`/user/${friend.username}`}
                className="flex items-center gap-3 hover:opacity-80"
              >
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
                      removeMutation.mutate(friend.username);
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

      {/* Suggested Friends - Only on own list */}
      {isOwnList && suggestedFriends.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase text-xp-muted px-1">
            Suggested Friends ({suggestedFriends.length})
          </h2>
          {suggestedFriends.map((friend: any) => (
            <div
              key={friend.id}
              className="xp-card px-4 py-3 flex items-center justify-between"
            >
              <Link
                to={`/user/${friend.username}`}
                className="flex items-center gap-3 hover:opacity-80"
              >
                <img
                  src={friend.avatar_data || profilePic}
                  alt={friend.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">
                    {friend.username}
                  </span>
                  <span className="text-[10px] text-xp-muted">
                    {friend.mutualCount} mutual friend
                    {friend.mutualCount !== 1 ? "s" : ""}
                  </span>
                </div>
              </Link>
              <button
                className="btn-xp-green text-xs"
                onClick={() => sendRequestMutation.mutate(friend.username)}
                disabled={optimisticRequested.has(friend.username)}
              >
                Add
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
