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
  createThread,
  type OutfitComment,
  type FeedOutfit,
  type PaginatedFeedOutfits,
  fetchOutfitComments,
} from "../api/outfits";
import { useAuth } from "../context/useAuth";
import { qk } from "../util/queryKeys";
import CommentThread from "../components/ui/CommentThread";
import TextWithMentions from "../components/ui/TextWithMentions";
import GifPicker from "../components/ui/GifPicker";
import HintBanner from "../components/HintBanner";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getSocket } from "../api/socket";

function resolveImageSrc(pathOrDataUrl?: string) {
  if (!pathOrDataUrl) return "";
  if (!pathOrDataUrl.startsWith("/api/")) return pathOrDataUrl;
  return import.meta.env.PROD
    ? pathOrDataUrl
    : `http://localhost:3000${pathOrDataUrl}`;
}

interface FeedCommentSectionProps {
  outfitId: string;
  isOutfitOwner: boolean;
  currentUsername: string;
  onReplySubmit: (
    outfitId: string,
    parentId: string,
    body: string,
    gifUrl?: string,
  ) => void;
  onDeleted: () => void;
}

function FeedCommentSection({
  outfitId,
  isOutfitOwner,
  currentUsername,
  onReplySubmit,
  onDeleted,
}: FeedCommentSectionProps) {
  const { data: comments = [], isLoading } = useQuery({
    queryKey: qk.comments(outfitId),
    queryFn: () => fetchOutfitComments(outfitId),
  });

  if (isLoading) {
    return (
      <p className="text-[10px] text-xp-muted italic py-2">
        Loading comments...
      </p>
    );
  }

  return (
    <div className="space-y-2 mt-2">
      {comments.length === 0 && (
        <p className="text-xs text-xp-muted">No comments yet</p>
      )}
      {comments.map((c) => (
        <CommentThread
          key={c.id}
          comment={c}
          outfitId={outfitId}
          isOutfitOwner={isOutfitOwner}
          currentUsername={currentUsername}
          onReplySubmit={(parentId, body, gifUrl) =>
            onReplySubmit(outfitId, parentId, body, gifUrl)
          }
          onDeleted={onDeleted}
        />
      ))}
    </div>
  );
}

export default function Feed() {
  const queryClient = useQueryClient();
  const { username } = useAuth();
  const navigate = useNavigate();
  const [newPostsCount, setNewPostsCount] = useState(0);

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

  // WebSocket Integration
  useEffect(() => {
    const socket = getSocket();

    // 1. Join rooms for all current outfits
    outfits.forEach((o) => {
      socket.emit("join_outfit", o.id);
    });

    // 2. Listen for new posts from friends
    socket.on("new_post", (data) => {
      console.log("Real-time: New post received", data);
      setNewPostsCount((prev) => prev + 1);
    });

    // 3. Listen for outfit count updates
    socket.on(
      "outfit_update",
      (data: {
        outfit_id: string;
        likes_count: number;
        comments_count: number;
      }) => {
        console.log("Real-time: Outfit update received", data);
        queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(
          feedKey,
          (current) => {
            if (!current) return current;
            return {
              ...current,
              pages: current.pages.map((page) => ({
                ...page,
                data: page.data.map((o) =>
                  o.id === data.outfit_id
                    ? {
                        ...o,
                        likes_count: data.likes_count,
                        comments_count: data.comments_count,
                      }
                    : o,
                ),
              })),
            };
          },
        );
        // Also refresh any showing comment sections for this outfit
        queryClient.invalidateQueries({
          queryKey: qk.comments(data.outfit_id),
        });
        queryClient.invalidateQueries({ queryKey: ["comment_replies"] });
      },
    );

    return () => {
      socket.off("new_post");
      socket.off("outfit_update");
      outfits.forEach((o) => {
        socket.emit("leave_outfit", o.id);
      });
    };
  }, [outfits, queryClient, feedKey]);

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
    mutationFn: ({
      outfit_id,
      body,
      parent_id,
      gif_url,
    }: {
      outfit_id: string;
      body: string;
      parent_id?: string;
      gif_url?: string;
    }) => createOutfitComment(outfit_id, body, parent_id, gif_url),
    onMutate: async ({ outfit_id, body, parent_id, gif_url }) => {
      // Optimistically update the comments query for this specific outfit
      const key = qk.comments(outfit_id);
      await queryClient.cancelQueries({ queryKey: key });
      const previousComments = queryClient.getQueryData<OutfitComment[]>(key);

      const optimisticComment: OutfitComment = {
        id: `optimistic-${Date.now()}`,
        outfit_id,
        body,
        gif_url: gif_url || undefined,
        username: username || "you",
        likes_count: 0,
        liked_by_me: false,
        created_at: new Date().toISOString(),
      };

      setDrafts((prev) => ({ ...prev, [outfit_id]: "" }));

      if (previousComments) {
        queryClient.setQueryData<OutfitComment[]>(key, [
          ...previousComments,
          optimisticComment,
        ]);
      }

      // Also update the feed comments_count if it's a new top-level comment
      if (!parent_id) {
        queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(
          feedKey,
          (old) => {
            if (!old) return old;
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                data: page.data.map((outfit) =>
                  outfit.id === outfit_id
                    ? { ...outfit, comments_count: outfit.comments_count + 1 }
                    : outfit,
                ),
              })),
            };
          },
        );
      }

      return { key, previousComments, outfit_id };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(context.key, context.previousComments);
      }
    },
    onSuccess: (_serverComment, variables) => {
      // Invalidate comments for this outfit
      queryClient.invalidateQueries({
        queryKey: qk.comments(variables.outfit_id),
      });
      // If it's a nested reply, also refresh that specific sub-thread
      if (variables.parent_id) {
        queryClient.invalidateQueries({
          queryKey: qk.commentReplies(variables.parent_id),
        });
      }
      queryClient.invalidateQueries({ queryKey: feedKey });
    },
  });

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [gifDrafts, setGifDrafts] = useState<Record<string, string | null>>({});
  const [showGifPickers, setShowGifPickers] = useState<Record<string, boolean>>(
    {},
  );
  const [expandedComments /*, setExpandedComments*/] = useState<
    Record<string, boolean>
  >({});
  const [threadDraft, setThreadDraft] = useState("");
  const [isThreadFormOpen, setIsThreadFormOpen] = useState(false);

  const createThreadMutation = useMutation({
    mutationFn: (body: string) => createThread(body),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: feedKey });
      const previousFeed =
        queryClient.getQueryData<InfiniteData<PaginatedFeedOutfits>>(feedKey);

      const optimisticThread: FeedOutfit = {
        id: `optimistic-thread-${Date.now()}`,
        body,
        is_thread: true,
        items: [],
        username: username || "you",
        user_id: `optimistic`,
        avatar_data: undefined,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        likes_count: 0,
        liked_by_me: false,
        comments_count: 0,
        recent_comments: [],
      };

      if (previousFeed) {
        const [firstPage, ...restPages] = previousFeed.pages;
        queryClient.setQueryData<InfiniteData<PaginatedFeedOutfits>>(feedKey, {
          ...previousFeed,
          pages: [
            { ...firstPage, data: [optimisticThread, ...firstPage.data] },
            ...restPages,
          ],
        });
      }

      setThreadDraft("");
      setIsThreadFormOpen(false);
      return { previousFeed };
    },
    onError: (_err, _body, context) => {
      if (context?.previousFeed) {
        queryClient.setQueryData(feedKey, context.previousFeed);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: feedKey });
    },
  });

  /*function toggleComments(id: string) {
    setExpandedComments((prev) => ({ ...prev, [id]: !prev[id] }));
  }*/

  function addComment(postId: string, parentId?: string) {
    if (parentId) {
      // Reply submitted from CommentThread — body is passed directly
      return;
    }
    const text = (drafts[postId] || "").trim();
    const gif = gifDrafts[postId] || undefined;
    if (!text && !gif) return;
    createCommentMutation.mutate({
      outfit_id: postId,
      body: text,
      gif_url: gif,
    });
    setGifDrafts((prev) => ({ ...prev, [postId]: null }));
    setShowGifPickers((prev) => ({ ...prev, [postId]: false }));
  }

  function handleReplySubmit(
    outfitId: string,
    parentId: string,
    body: string,
    gifUrl?: string,
  ) {
    createCommentMutation.mutate({
      outfit_id: outfitId,
      body,
      parent_id: parentId,
      gif_url: gifUrl,
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">Feed</h1>
        <button
          onClick={() => setIsThreadFormOpen(!isThreadFormOpen)}
          className="btn-xp text-xs px-3 py-1.5 font-bold flex items-center gap-1 shadow-sm"
        >
          {isThreadFormOpen ? "Cancel" : "+ New Thread"}
        </button>
      </div>

      <HintBanner
        hintId="feed-intro"
        message="Like and comment on friends' outfits. Use '+ New Thread' to share a text update. Scroll down to load more posts."
      />

      {newPostsCount > 0 && (
        <div className="flex justify-center sticky top-2 z-20">
          <button
            onClick={() => {
              setNewPostsCount(0);
              queryClient.invalidateQueries({ queryKey: feedKey });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="btn-xp !bg-xp-blue !text-white !border-xp-blue-dark text-xs py-1.5 px-4 font-bold rounded-full shadow-lg hover:brightness-110 active:translate-y-0.5 transition-all"
          >
            {newPostsCount} new post{newPostsCount > 1 ? "s" : ""} available
          </button>
        </div>
      )}

      {isThreadFormOpen && (
        <form
          className="xp-card p-3 max-w-md mx-auto space-y-2 bg-[#f9f8f4] dark:bg-[#1e1e2f]"
          onSubmit={(e) => {
            e.preventDefault();
            if (threadDraft.trim()) {
              createThreadMutation.mutate(threadDraft);
            }
          }}
        >
          <textarea
            className="input-xp w-full resize-none p-2 text-sm h-24 rounded border border-[#7f9db9] bg-white focus:outline-none focus:ring-1 focus:ring-xp-blue"
            placeholder="What's on your mind?"
            value={threadDraft}
            onChange={(e) => setThreadDraft(e.target.value)}
            disabled={createThreadMutation.isPending}
            autoFocus
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!threadDraft.trim() || createThreadMutation.isPending}
              className="btn-xp text-sm font-bold py-1 cursor-pointer px-4 disabled:opacity-50"
            >
              Post
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4 max-w-md mx-auto">
        {loadingOutfits && (
          <p className="text-xs text-xp-muted italic text-center opacity-60">
            Loading...
          </p>
        )}
        {!loadingOutfits && outfits.length === 0 && (
          <div className="xp-card p-12 text-center text-xp-muted">
            <p className="text-sm mb-2">No outfits yet</p>
            <p className="text-xs">Wait for your friends to create outfits</p>
          </div>
        )}
        {outfits.length > 0 && (
          <>
            {outfits.map((outfit) => {
              const outfitId = outfit.id;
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
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/user/${outfit.username}`}
                        className="text-xs font-semibold hover:underline"
                      >
                        {outfit.username}
                      </Link>
                    </div>
                  </div>

                  {outfit.is_thread ? (
                    <div
                      className="bg-[#ece9d8] dark:bg-[#2b2b3d] border border-[#aca899] dark:border-[#3a3a5c] shadow-inner p-4 min-h-[120px] relative transition-transform cursor-pointer group"
                      onClick={() => navigate(`/post/${outfit.id}`)}
                    >
                      <div className="block h-full">
                        <p className="text-sm font-medium whitespace-pre-wrap leading-relaxed text-[#333] dark:text-[#d4d4d4] line-clamp-5">
                          <TextWithMentions text={outfit.body || ""} />
                        </p>
                      </div>
                    </div>
                  ) : (
                    <Link
                      to={`/post/${outfit.id}`}
                      className="grid grid-cols-2 gap-1.5 rounded"
                      title={outfit.name ? `Open ${outfit.name}` : "Open Post"}
                    >
                      {outfit.items.slice(0, 4).map((item, i) => (
                        <div
                          key={i}
                          className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden"
                        >
                          <img
                            src={resolveImageSrc(
                              item.thumbnail_url ||
                                item.image_data ||
                                undefined,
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
                  )}

                  <div className="flex items-center justify-between mt-1">
                    {outfit.is_thread ? (
                      <Link
                        to={`/post/${outfit.id}`}
                        className="text-xs text-xp-muted italic hover:underline"
                      >
                        {new Date(outfit.created_at).toLocaleDateString()} at{" "}
                        {new Date(outfit.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Link>
                    ) : (
                      <Link
                        to={`/post/${outfit.id}`}
                        className="text-sm font-bold hover:underline"
                      >
                        {outfit.name}
                      </Link>
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => navigate(`/post/${outfit.id}`)}
                        className="btn-xp flex items-center gap-1 text-xs !px-2 !py-0.5"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 32 32">
                          <path d="M16 4c7.72 0 14 4.486 14 10s-6.28 10-14 10l-0.829 0.003c-0.55 0-0.909-0.015-1.471-0.099l-1.12-0.16-0.719 0.87c-0.331 0.399-2.017 1.785-3.878 2.677 0.378-1.001 0.657-2.094 0.683-3.175l0.010-0.059v-1.395l-1.090-0.556c-3.55-1.816-5.585-4.77-5.585-8.106 0-5.514 6.28-10 14-10zM16 2c-8.838 0-16 5.373-16 12 0 4.127 2.446 7.724 6.675 9.886 0 0.026-0.008 0.044-0.008 0.073 0 1.793-1.005 3.765-1.594 4.779h0.002c-0.046 0.109-0.074 0.229-0.074 0.357 0 0.503 0.405 0.906 0.907 0.906 0.075 0 0.196-0.015 0.239-0.015 0.011 0 0.016 0 0.016 0.003 3.125-0.511 6.561-3.271 7.245-4.104 0.703 0.105 1.177 0.12 1.765 0.12 0.248 0 0.515-0.003 0.829-0.003 8.836 0 16-5.372 16-12 0-6.627-7.164-12-16-12z"></path>
                        </svg>
                        <span>{outfit.comments_count}</span>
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
                    <div className="border-t border-[#aca899] dark:border-[#3a3a5c] pt-2 space-y-2">
                      <FeedCommentSection
                        outfitId={outfit.id}
                        isOutfitOwner={outfit.username === (username || "")}
                        currentUsername={username || ""}
                        onReplySubmit={handleReplySubmit}
                        onDeleted={() =>
                          queryClient.invalidateQueries({
                            queryKey: qk.comments(outfit.id),
                          })
                        }
                      />

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addComment(outfit.id);
                        }}
                        className="flex flex-col gap-1 pt-1"
                      >
                        {gifDrafts[outfit.id] && (
                          <div className="relative inline-block">
                            <img
                              src={gifDrafts[outfit.id]!}
                              alt="Selected GIF"
                              className="rounded border border-[#aca899] max-w-[140px] max-h-[100px] object-contain"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setGifDrafts((prev) => ({
                                  ...prev,
                                  [outfit.id]: null,
                                }))
                              }
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#aca899] text-white text-[9px] flex items-center justify-center hover:bg-red-500"
                              aria-label="Remove GIF"
                            >
                              <svg className="w-2 h-2" viewBox="0 0 32 32">
                                <path
                                  d="M31.708 25.708l-9.708-9.708 9.708-9.708c0.392-0.392 0.392-1.024 0-1.415l-4.585-4.585c-0.391-0.391-1.023-0.391-1.415 0l-9.708 9.708-9.708-9.708c-0.392-0.391-1.024-0.391-1.415 0l-4.585 4.585c-0.392 0.391-0.392 1.023 0 1.415l9.708 9.708-9.708 9.708c-0.392 0.391-0.392 1.023 0 1.415l4.585 4.585c0.391 0.391 1.023 0.391 1.415 0l9.708-9.708 9.708 9.708c0.392 0.391 1.024 0.391 1.415 0l4.585-4.585c0.392-0.392 0.392-1.024 0-1.415z"
                                  fill="currentColor"
                                ></path>
                              </svg>
                            </button>
                          </div>
                        )}
                        <div className="flex gap-1.5 relative">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setShowGifPickers((prev) => ({
                                  ...prev,
                                  [outfit.id]: !prev[outfit.id],
                                }))
                              }
                              className="btn-xp text-xs !px-2 !py-0.5"
                              title="Add GIF"
                              aria-label="Add GIF"
                            >
                              GIF
                            </button>
                            {showGifPickers[outfit.id] && (
                              <GifPicker
                                onSelect={(url) => {
                                  setGifDrafts((prev) => ({
                                    ...prev,
                                    [outfit.id]: url,
                                  }));
                                  setShowGifPickers((prev) => ({
                                    ...prev,
                                    [outfit.id]: false,
                                  }));
                                }}
                                onClose={() =>
                                  setShowGifPickers((prev) => ({
                                    ...prev,
                                    [outfit.id]: false,
                                  }))
                                }
                              />
                            )}
                          </div>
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
                            disabled={
                              !(drafts[outfit.id] || "").trim() &&
                              !gifDrafts[outfit.id]
                            }
                            className="btn-xp text-xs !px-2 !py-0.5 disabled:opacity-40"
                          >
                            Post
                          </button>
                        </div>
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
