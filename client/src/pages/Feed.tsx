import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import profilePic from "../assets/profile_picture.webp";
import {
  createOutfitComment,
  createOutfitLike,
  fetchFriendsOutfits,
  type OutfitComment,
  type PaginatedFeedOutfits,
} from "../api/outfits";
import { useAuth } from "../context/useAuth";
import { qk } from "../util/queryKeys";

function resolveImageSrc(pathOrDataUrl?: string) {
  if (!pathOrDataUrl) return "";
  if (!pathOrDataUrl.startsWith("/api/")) return pathOrDataUrl;
  return import.meta.env.PROD
    ? pathOrDataUrl
    : `http://localhost:3000${pathOrDataUrl}`;
}

export default function Feed() {
  const queryClient = useQueryClient();
  const { username } = useAuth();

  const perPage = 3;
  const feedKey = qk.outfitFeedInfinite(perPage);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const {
    data: outfitsData,
    isLoading: loadingOutfits,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: feedKey,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchFriendsOutfits(pageParam, perPage),
    getNextPageParam: (lastPage) => {
      if (lastPage.meta.page >= lastPage.meta.totalPages) return undefined;
      return lastPage.meta.page + 1;
    },
    staleTime: 10 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const outfits = useMemo(
    () => outfitsData?.pages.flatMap((page) => page.data) || [],
    [outfitsData],
  );

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const createLikeMutation = useMutation({
    mutationFn: ({ outfit_id }: { outfit_id: string }) =>
      createOutfitLike(outfit_id),
    onMutate: async ({ outfit_id }) => {
      const key = feedKey;
      await queryClient.cancelQueries({ queryKey: key });
      const previousFeed =
        queryClient.getQueryData<InfiniteData<PaginatedFeedOutfits>>(key);

      if (previousFeed) {
        queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(key, {
          ...previousFeed,
          pages: previousFeed.pages.map((page) => ({
            ...page,
            data: page.data.map((outfit) => {
              if (outfit.id !== outfit_id) return outfit;
              const nextLiked = !outfit.liked_by_me;
              const nextCount = Math.max(
                0,
                outfit.likes_count + (nextLiked ? 1 : -1),
              );
              return {
                ...outfit,
                liked_by_me: nextLiked,
                likes_count: nextCount,
              };
            }),
          })),
        });
      }

      return { key, previousFeed };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousFeed) {
        queryClient.setQueryData(context.key, context.previousFeed);
      }
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(
        feedKey,
        (current) => {
          if (!current) return current;
          return {
            ...current,
            pages: current.pages.map((page) => ({
              ...page,
              data: page.data.map((outfit) => {
                if (outfit.id !== variables.outfit_id) return outfit;
                const targetLiked = data.liked;
                const prevLiked = !!outfit.liked_by_me;
                const delta =
                  targetLiked === prevLiked ? 0 : targetLiked ? 1 : -1;
                return {
                  ...outfit,
                  liked_by_me: targetLiked,
                  likes_count: Math.max(0, outfit.likes_count + delta),
                };
              }),
            })),
          };
        },
      );
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: ({ outfit_id, body }: { outfit_id: string; body: string }) =>
      createOutfitComment(outfit_id, body),
    onMutate: async ({ outfit_id, body }) => {
      const key = feedKey;
      await queryClient.cancelQueries({ queryKey: key });
      const previousFeed =
        queryClient.getQueryData<InfiniteData<PaginatedFeedOutfits>>(key);
      const optimisticComment: OutfitComment = {
        id: `optimistic-${Date.now()}`,
        body,
        username: username || "you",
        created_at: new Date().toISOString(),
      };

      setDrafts((prev) => ({ ...prev, [outfit_id]: "" }));

      if (previousFeed) {
        queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(key, {
          ...previousFeed,
          pages: previousFeed.pages.map((page) => ({
            ...page,
            data: page.data.map((outfit) =>
              outfit.id === outfit_id
                ? {
                    ...outfit,
                    comments_count: outfit.comments_count + 1,
                    recent_comments: [
                      ...outfit.recent_comments,
                      optimisticComment,
                    ].slice(-3),
                  }
                : outfit,
            ),
          })),
        });
      }

      return { key, previousFeed, draft: body, outfit_id };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousFeed) {
        queryClient.setQueryData(context.key, context.previousFeed);
        setDrafts((prev) => ({ ...prev, [context.outfit_id]: context.draft }));
      }
    },
    onSuccess: (serverComment, variables) => {
      setDrafts((prev) => ({ ...prev, [variables.outfit_id]: "" }));
      queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(
        feedKey,
        (current) => {
          if (!current) return current;
          return {
            ...current,
            pages: current.pages.map((page) => ({
              ...page,
              data: page.data.map((outfit) => {
                if (outfit.id !== variables.outfit_id) return outfit;

                const withoutOptimistic = outfit.recent_comments.filter(
                  (c) => !String(c.id).startsWith("optimistic-"),
                );

                const alreadyPresent = withoutOptimistic.some(
                  (c) => c.id === serverComment.id,
                );

                const nextComments = alreadyPresent
                  ? withoutOptimistic
                  : [...withoutOptimistic, serverComment].slice(-3);

                return {
                  ...outfit,
                  comments_count: Math.max(
                    outfit.comments_count,
                    nextComments.length,
                  ),
                  recent_comments: nextComments,
                };
              }),
            })),
          };
        },
      );
    },
  });

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<
    Record<string, boolean>
  >({});

  function toggleComments(id: string) {
    setExpandedComments((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function addComment(postId: string) {
    const text = (drafts[postId] || "").trim();
    if (!text) return;
    createCommentMutation.mutate({ outfit_id: postId, body: text });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Feed</h1>

      <div className="space-y-3 pr-1 max-w-md mx-auto">
        {loadingOutfits ? (
          <div className="xp-card p-12 text-center text-xp-muted">
            <p className="text-sm">Loading outfits...</p>
          </div>
        ) : outfits.length === 0 ? (
          <div className="xp-card p-12 text-center text-xp-muted">
            <p className="text-sm mb-2">No outfits yet</p>
            <p className="text-xs">Wait for your friends to create outfits</p>
          </div>
        ) : (
          <>
            {outfits.map((outfit) => {
              const outfitId = outfit.id;
              const postComments: OutfitComment[] =
                outfit.recent_comments || [];
              const expanded = expandedComments[outfitId];
              const likedByCurrentUser = !!outfit.liked_by_me;

              return (
                <div
                  key={outfit.id}
                  className="xp-card p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <Link
                      to={`/user/${outfit.username}`}
                      className="flex items-center gap-2 hover:opacity-80"
                    >
                      <img
                        src={
                          outfit.avatar_data
                            ? resolveImageSrc(outfit.avatar_data)
                            : profilePic
                        }
                        alt={outfit.username}
                        className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (target.src !== profilePic)
                            target.src = profilePic;
                        }}
                      />
                    </Link>
                    <Link
                      to={`/user/${outfit.username}`}
                      className="text-xs font-semibold hover:underline"
                    >
                      {outfit.username}
                    </Link>
                  </div>

                  <Link
                    to={`/outfits/${outfit.id}`}
                    className="grid grid-cols-2 gap-1.5 rounded"
                    title={`Open ${outfit.name}`}
                  >
                    {outfit.items.slice(0, 4).map((item, i) => (
                      <div
                        key={i}
                        className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden"
                      >
                        <img
                          src={resolveImageSrc(
                            item.thumbnail_url || item.image_data,
                          )}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                    ))}
                    {Array.from({
                      length: Math.max(0, 4 - outfit.items.length),
                    }).map((_, i) => (
                      <div
                        key={`empty-${i}`}
                        className="aspect-square rounded bg-xp-silver flex items-center justify-center text-xl border border-[#aca899] text-xp-muted"
                      >
                        -
                      </div>
                    ))}
                  </Link>

                  <div className="flex items-center justify-between">
                    <Link
                      to={`/outfits/${outfit.id}`}
                      className="text-sm font-bold hover:underline"
                    >
                      {outfit.name}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleComments(outfit.id)}
                        className="btn-xp flex items-center gap-1 text-xs !px-2 !py-0.5"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 32 32">
                          <path d="M16 4c7.72 0 14 4.486 14 10s-6.28 10-14 10l-0.829 0.003c-0.55 0-0.909-0.015-1.471-0.099l-1.12-0.16-0.719 0.87c-0.331 0.399-2.017 1.785-3.878 2.677 0.378-1.001 0.657-2.094 0.683-3.175l0.010-0.059v-1.395l-1.090-0.556c-3.55-1.816-5.585-4.77-5.585-8.106 0-5.514 6.28-10 14-10zM16 2c-8.838 0-16 5.373-16 12 0 4.127 2.446 7.724 6.675 9.886 0 0.026-0.008 0.044-0.008 0.073 0 1.793-1.005 3.765-1.594 4.779h0.002c-0.046 0.109-0.074 0.229-0.074 0.357 0 0.503 0.405 0.906 0.907 0.906 0.075 0 0.196-0.015 0.239-0.015 0.011 0 0.016 0 0.016 0.003 3.125-0.511 6.561-3.271 7.245-4.104 0.703 0.105 1.177 0.12 1.765 0.12 0.248 0 0.515-0.003 0.829-0.003 8.836 0 16-5.372 16-12 0-6.627-7.164-12-16-12z"></path>
                        </svg>
                        <span>{postComments.length}</span>
                      </button>
                      <button
                        onClick={() =>
                          createLikeMutation.mutate({
                            outfit_id: outfit.id,
                          })
                        }
                        disabled={createLikeMutation.isPending}
                        className="btn-xp flex items-center gap-1 text-xs !px-2 !py-0.5"
                      >
                        <span>
                          {!likedByCurrentUser ? (
                            <svg className="w-4 h-4" viewBox="0 0 32 32">
                              <path d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885zM8.999 1.567c-2.392 0-4.5 0.715-6.255 2.469-3.659 3.649-3.659 9.566 0 13.217 1.045 1.045 11.183 12.323 11.183 12.323 0.578 0.578 1.336 0.865 2.093 0.865s1.512-0.287 2.091-0.865c0 0 11.090-11.97 11.208-12.089 3.657-3.652 3.657-9.57 0-13.219-1.816-1.813-3.845-2.712-6.319-2.712-2.364 0-5 1.885-6.969 3.885-2.031-2-4.585-3.874-7.031-3.874v0z"></path>
                            </svg>
                          ) : (
                            <svg className="w-4 h-4" viewBox="0 0 32 32">
                              <path
                                d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885"
                                fill="red"
                                stroke="black"
                              ></path>
                            </svg>
                          )}
                        </span>
                        <span>{outfit.likes_count}</span>
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="border-t border-[#aca899] pt-2 space-y-2">
                      {postComments.length === 0 && (
                        <p className="text-xs text-xp-muted">No comments yet</p>
                      )}
                      {postComments.map((c) => (
                        <div key={c.id} className="flex gap-2 items-start">
                          <img
                            src={
                              c.avatar_data
                                ? resolveImageSrc(c.avatar_data)
                                : profilePic
                            }
                            alt={c.username}
                            className="w-5 h-5 rounded-full border border-[#aca899] object-cover shrink-0 mt-0.5"
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (target.src !== profilePic)
                                target.src = profilePic;
                            }}
                          />
                          <p className="text-xs">
                            <Link
                              to={`/user/${c.username}`}
                              className="font-bold hover:underline"
                            >
                              {c.username}
                            </Link>{" "}
                            {c.body}
                          </p>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addComment(outfit.id);
                        }}
                        className="flex gap-1.5 pt-1"
                      >
                        <input
                          type="text"
                          value={drafts[outfit.id] || ""}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [outfit.id]: e.target.value,
                            }))
                          }
                          placeholder="Add a comment..."
                          className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-xp-blue"
                        />
                        <button
                          type="submit"
                          disabled={!(drafts[outfit.id] || "").trim()}
                          className="btn-xp text-xs !px-2 !py-0.5 disabled:opacity-40"
                        >
                          Post
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {outfits.length > 0 && (
          <>
            <div ref={loadMoreRef} className="h-1" />
            {isFetchingNextPage && (
              <div className="xp-card p-4 text-center text-xp-muted">
                <p className="text-xs">Loading more outfits...</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
