import { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotifications,
  markNotificationsRead,
  type AppNotification,
} from "../api/notifications";
import {
  acceptFriendRequest,
  removeFriend,
} from "../api/friendship";
import { qk } from "../util/queryKeys";
import profilePic from "../assets/profile_picture.webp";

function resolveImageSrc(pathOrDataUrl?: string) {
  if (!pathOrDataUrl) return "";
  if (!pathOrDataUrl.startsWith("/api/")) return pathOrDataUrl;
  return import.meta.env.PROD
    ? pathOrDataUrl
    : `http://localhost:3000${pathOrDataUrl}`;
}

function timeAgo(dateStr: string) {
  const seconds = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 1000,
  );
  if (seconds < 60) return "just now";
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function notificationText(n: AppNotification) {
  switch (n.type) {
    case "comment":
      return (
        <>
          commented on your outfit{" "}
          {n.outfit_name && (
            <span className="font-semibold">"{n.outfit_name}"</span>
          )}
        </>
      );
    case "reply":
      return <>replied to your comment</>;
    case "mention":
      return <>mentioned you in a comment</>;
    case "like_group":
      return (
        <>
          {n.other_count && n.other_count > 0 ? (
            <>and <span className="font-semibold">{n.other_count} {n.other_count === 1 ? "other" : "others"}</span> liked</>
          ) : (
            <>liked</>
          )}{" "}
          your outfit{" "}
          {n.outfit_name && (
            <span className="font-semibold">"{n.outfit_name}"</span>
          )}
        </>
      );
    case "like_comment_group":
      return (
        <>
          {n.other_count && n.other_count > 0 ? (
            <>and <span className="font-semibold">{n.other_count} {n.other_count === 1 ? "other" : "others"}</span> liked</>
          ) : (
            <>liked</>
          )}{" "}
          your comment
        </>
      );
    case "friend_request":
      return <>sent you a friend request</>;
    case "friend_accepted":
      return <>accepted your friend request</>;
    default:
      return <>interacted with your content</>;
  }
}

function notificationLink(n: AppNotification): string | undefined {
  if (n.comment_id) return `/comment/${n.comment_id}`;
  if (n.outfit_id) return `/post/${n.outfit_id}`;
  if (n.type === "friend_request" || n.type === "friend_accepted")
    return `/user/${n.actor_username}`;
  return undefined;
}

export default function Notifications() {
  const queryClient = useQueryClient();
  const perPage = 10;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const [expandedLikeGroups, setExpandedLikeGroups] = useState<
    Record<string, boolean>
  >({});

  const {
    data,
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["notifications_infinite"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchNotifications(pageParam, perPage),
    getNextPageParam: (lastPage) => {
      if (lastPage.meta.page >= lastPage.meta.totalPages) return undefined;
      return lastPage.meta.page + 1;
    },
    staleTime: 10_000,
  });

  const notifications = useMemo(
    () => data?.pages.flatMap((p) => p.data) || [],
    [data]
  );

  useEffect(() => {
    if (!loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "100px" }
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Mark all as read on mount
  const markReadMutation = useMutation({
    mutationFn: () => markNotificationsRead("all"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.notificationsUnread() });
    },
  });

  useEffect(() => {
    if (notifications.length > 0) {
      markReadMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications.length]);

  const acceptMutation = useMutation({
    mutationFn: acceptFriendRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications_infinite"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["friend-alerts"] });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: removeFriend,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications_infinite"] });
      queryClient.invalidateQueries({ queryKey: ["friend-alerts"] });
    },
  });

  if (isLoading) {
    return (
      <div className="p-10 text-center text-xp-muted italic text-sm">
        Loading notifications...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-10 text-center text-red-500 text-sm">
        Error loading notifications.
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <h1 className="text-lg font-bold">Notifications</h1>

      {notifications.length === 0 ? (
        <div className="xp-card p-8 text-center text-xp-muted text-sm border-dashed">
          No notifications yet
        </div>
      ) : (
        <div className="space-y-1.5">
          {notifications.map((n) => {
            const link = notificationLink(n);
            const isLikeGroup = n.type === "like_group" || n.type === "like_comment_group";
            const isExpanded = expandedLikeGroups[n.id];
            const isFriendRequest = n.type === "friend_request";

            return (
              <div key={n.id}>
                <div
                  className={`xp-card px-3 py-2.5 flex items-start gap-3 ${!n.is_read ? "border-l-3 border-l-xp-blue" : ""}`}
                >
                  {/* Avatar */}
                  <Link
                    to={`/user/${n.actor_username}`}
                    className="shrink-0"
                  >
                    <img
                      src={
                        n.actor_avatar_data
                          ? resolveImageSrc(n.actor_avatar_data)
                          : profilePic
                      }
                      alt={n.actor_username}
                      className="w-9 h-9 rounded-full border border-[#aca899] object-cover"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src !== profilePic)
                          target.src = profilePic;
                      }}
                    />
                  </Link>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs leading-relaxed">
                      <Link
                        to={`/user/${n.actor_username}`}
                        className="font-bold hover:underline"
                      >
                        @{n.actor_username}
                      </Link>{" "}
                      {notificationText(n)}
                    </p>
                    <p className="text-[10px] text-xp-muted mt-0.5">
                      {timeAgo(n.created_at)}
                    </p>

                    {/* Friend request actions */}
                    {isFriendRequest && n.friendship_status === "pending" && (
                      <div className="flex gap-2 mt-1.5">
                        <button
                          className="btn-xp-green text-xs px-3 py-1"
                          disabled={
                            acceptMutation.isPending ||
                            dismissMutation.isPending
                          }
                          onClick={() =>
                            acceptMutation.mutate(n.actor_username)
                          }
                        >
                          {acceptMutation.isPending ? "..." : "Accept"}
                        </button>
                        <button
                          className="btn-xp text-xs px-3 py-1"
                          disabled={
                            acceptMutation.isPending ||
                            dismissMutation.isPending
                          }
                          onClick={() =>
                            dismissMutation.mutate(n.actor_username)
                          }
                        >
                          {dismissMutation.isPending ? "..." : "Dismiss"}
                        </button>
                      </div>
                    )}
                    {isFriendRequest && n.friendship_status === "accepted" && (
                      <div className="mt-1 text-[10px] text-xp-muted italic">
                        Accepted
                      </div>
                    )}
                    {isFriendRequest && !n.friendship_status && (
                      <div className="mt-1 text-[10px] text-xp-muted italic">
                        Dismissed
                      </div>
                    )}

                    {/* Like group expand */}
                    {isLikeGroup &&
                      n.all_actors &&
                      n.all_actors.length > 1 && (
                        <button
                          onClick={() =>
                            setExpandedLikeGroups((prev) => ({
                              ...prev,
                              [n.id]: !prev[n.id],
                            }))
                          }
                          className="text-[10px] text-xp-blue font-semibold hover:underline mt-1"
                        >
                          {isExpanded
                            ? "Hide"
                            : `Show all ${n.all_actors.length} likers`}
                        </button>
                      )}
                  </div>

                  {/* Link arrow */}
                  {link && !isFriendRequest && (
                    <Link
                      to={link}
                      className="text-xp-muted hover:text-xp-blue text-sm shrink-0 mt-1"
                      title="View"
                    >
                      →
                    </Link>
                  )}
                </div>

                {/* Expanded liker list */}
                {isLikeGroup && isExpanded && n.all_actors && (
                  <div className="ml-12 mt-1 mb-1.5 space-y-1">
                    {n.all_actors.map((actor) => (
                      <Link
                        key={actor.username}
                        to={`/user/${actor.username}`}
                        className="flex items-center gap-2 hover:bg-xp-silver rounded px-2 py-1"
                      >
                        <img
                          src={
                            actor.avatar_data
                              ? resolveImageSrc(actor.avatar_data)
                              : profilePic
                          }
                          alt={actor.username}
                          className="w-5 h-5 rounded-full border border-[#aca899] object-cover"
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (target.src !== profilePic)
                              target.src = profilePic;
                          }}
                        />
                        <span className="text-xs font-semibold">
                          @{actor.username}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Infinite Scroll trigger */}
      {hasNextPage && (
        <div
          ref={loadMoreRef}
          className="h-10 flex items-center justify-center text-sm text-xp-muted"
        >
          {isFetchingNextPage ? "Loading more..." : ""}
        </div>
      )}
      {!hasNextPage && notifications.length > 0 && (
        <div className="pt-4 text-center text-xs text-xp-muted opacity-60">
          You're all caught up.
        </div>
      )}
    </div>
  );
}
