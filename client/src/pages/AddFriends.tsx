import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { searchUsers, sendFriendRequest } from "../api/friendship";
import profilePic from "../assets/profile_picture.webp";

export default function AddFriends() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [pendingAdds, setPendingAdds] = useState<Set<string>>(new Set());

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: searchResults, isLoading } = useQuery({
    queryKey: ["user-search", debouncedQuery],
    queryFn: () => searchUsers(debouncedQuery),
    enabled: debouncedQuery.trim().length > 0,
  });

  const sendRequestMutation = useMutation({
    mutationFn: (username: string) => sendFriendRequest(username),
    onMutate: (username) => {
      setPendingAdds((prev) => new Set(prev).add(username));
      setAdded((prev) => new Set(prev).add(username));
      return { username };
    },
    onError: (_error, _username, context) => {
      if (!context) return;
      setPendingAdds((prev) => {
        const next = new Set(prev);
        next.delete(context.username);
        return next;
      });
      setAdded((prev) => {
        const next = new Set(prev);
        next.delete(context.username);
        return next;
      });
    },
    onSuccess: (_, username) => {
      setAdded((prev) => new Set(prev).add(username));
      setPendingAdds((prev) => {
        const next = new Set(prev);
        next.delete(username);
        return next;
      });
    },
    onSettled: (_data, _error, username) => {
      setPendingAdds((prev) => {
        const next = new Set(prev);
        next.delete(username);
        return next;
      });
    },
  });

  const results = searchResults?.data || [];

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <div className="flex items-center gap-4">
        <Link to="/friends" className="btn-xp text-xs px-2">
          &larr;
        </Link>
        <h1 className="text-lg font-bold">Add Friends</h1>
      </div>

      {/* Search input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by username..."
          className="flex-1 px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
        />
        <button className="btn-xp" onClick={() => setDebouncedQuery(query)}>
          Search
        </button>
      </div>

      {/* States */}
      {isLoading && (
        <div className="p-8 text-center text-xp-muted italic text-sm">
          Searching...
        </div>
      )}

      {debouncedQuery.trim() && !isLoading && results.length === 0 && (
        <div className="xp-card p-4 text-center text-xp-muted text-sm">
          No users found matching "{debouncedQuery}"
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          {results.map((user) => (
            <div
              key={user.id}
              className="xp-card px-4 py-3 flex items-center justify-between"
            >
              <Link
                to={`/user/${user.username}`}
                className="flex items-center gap-3 hover:opacity-80"
              >
                <img
                  src={user.avatar_data || profilePic}
                  alt={user.username}
                  className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{user.username}</span>
                  {user.bio && (
                    <span className="text-[10px] text-xp-muted line-clamp-1">
                      {user.bio}
                    </span>
                  )}
                </div>
              </Link>
              {added.has(user.username) ? (
                <span className="text-xs text-xp-muted font-semibold">
                  {pendingAdds.has(user.username) ? "Sending..." : "Sent ✓"}
                </span>
              ) : (
                <button
                  className="btn-xp-green text-xs"
                  onClick={() => sendRequestMutation.mutate(user.username)}
                  disabled={pendingAdds.has(user.username)}
                >
                  Add Friend
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
