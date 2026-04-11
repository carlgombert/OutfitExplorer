import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import {
  fetchOutfitPost,
  createOutfitLike,
  createOutfitComment,
  fetchOutfitComments,
  deleteOutfit,
} from "../api/outfits";
import { qk } from "../util/queryKeys";
import { getSocket } from "../api/socket";
import profilePic from "../assets/profile_picture.webp";
import CommentThread from "../components/ui/CommentThread";
import TextWithMentions from "../components/ui/TextWithMentions";
import GifPicker from "../components/ui/GifPicker";

function resolveImageSrc(pathOrDataUrl?: string) {
  if (!pathOrDataUrl) return "";
  if (!pathOrDataUrl.startsWith("/api/")) return pathOrDataUrl;
  return import.meta.env.PROD
    ? pathOrDataUrl
    : `http://localhost:3000${pathOrDataUrl}`;
}

export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const { username } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [commentDraft, setCommentDraft] = useState("");
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    username: string;
  } | null>(null);
  const [commentGif, setCommentGif] = useState<string | null>(null);
  const [showGifPicker, setShowGifPicker] = useState(false);

  const {
    data: outfit,
    isLoading,
    error,
  } = useQuery({
    queryKey: qk.outfitPost(id!),
    queryFn: () => fetchOutfitPost(id!),
    enabled: !!id,
  });

  const { data: comments, isLoading: commentsLoading } = useQuery({
    queryKey: qk.comments(id!),
    queryFn: () => fetchOutfitComments(id!),
    enabled: !!id && !!outfit,
  });

  const likeMutation = useMutation({
    mutationFn: (outfitId: string) => createOutfitLike(outfitId),
    onMutate: async (outfitId) => {
      await queryClient.cancelQueries({ queryKey: qk.outfitPost(outfitId) });
      const previous = queryClient.getQueryData<any>(qk.outfitPost(outfitId));

      if (previous) {
        queryClient.setQueryData(qk.outfitPost(outfitId), {
          ...previous,
          liked_by_me: !previous.liked_by_me,
          likes_count: previous.liked_by_me
            ? previous.likes_count - 1
            : previous.likes_count + 1,
        });
      }
      return { previous, outfitId };
    },
    onError: (_err, _outfitId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          qk.outfitPost(context.outfitId),
          context.previous,
        );
      }
    },
    onSettled: (_data, _error, outfitId) => {
      queryClient.invalidateQueries({ queryKey: qk.outfitPost(outfitId) });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (outfitId: string) => deleteOutfit(outfitId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfits", "friends"] });
      queryClient.invalidateQueries({ queryKey: ["user-outfits"] });
      navigate("/");
    },
  });

  const commentMutation = useMutation({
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
    onSuccess: (_data, variables) => {
      setCommentDraft("");
      setReplyTarget(null);
      setCommentGif(null);
      setShowGifPicker(false);
      queryClient.invalidateQueries({ queryKey: qk.comments(id!) });
      queryClient.invalidateQueries({ queryKey: qk.outfitPost(id!) });
      if (variables.parent_id) {
        queryClient.invalidateQueries({
          queryKey: qk.commentReplies(variables.parent_id),
        });
      }
    },
  });

  // Focus the main composer when mobile reply mode is activated
  useEffect(() => {
    if (replyTarget) {
      const input = document.getElementById(
        "comment-input",
      ) as HTMLInputElement | null;
      if (input) input.focus();
    }
  }, [replyTarget]);

  // Lock the xp-body container so the post fills the viewport with fixed bottom input
  useEffect(() => {
    const xpBody = document.querySelector(".xp-body") as HTMLElement;
    if (xpBody) {
      const prevOverflow = xpBody.style.overflowY;
      const prevDisplay = xpBody.style.display;
      const prevFlexDir = xpBody.style.flexDirection;

      xpBody.style.overflowY = "hidden";
      xpBody.style.display = "flex";
      xpBody.style.flexDirection = "column";

      return () => {
        xpBody.style.overflowY = prevOverflow;
        xpBody.style.display = prevDisplay;
        xpBody.style.flexDirection = prevFlexDir;
      };
    }
  }, []);

  // WebSocket Integration for real-time updates
  useEffect(() => {
    if (!id) return;
    const socket = getSocket();

    socket.emit("join_outfit", id);

    socket.on(
      "outfit_update",
      (data: {
        outfit_id: string;
        likes_count: number;
        comments_count: number;
      }) => {
        if (data.outfit_id === id) {
          queryClient.setQueryData(qk.outfitPost(id), (prev: any) => {
            if (!prev) return prev;
            return {
              ...prev,
              likes_count: data.likes_count,
              comments_count: data.comments_count,
            };
          });
          // Invalidate all comments and replies for this outfit
          queryClient.invalidateQueries({ queryKey: qk.comments(id) });
          queryClient.invalidateQueries({ queryKey: ["comment_replies"] });
        }
      },
    );

    return () => {
      socket.off("outfit_update");
      socket.emit("leave_outfit", id);
    };
  }, [id, queryClient]);

  if (isLoading) {
    return (
      <div className="p-10 text-center text-xp-muted italic text-sm">
        Loading post...
      </div>
    );
  }

  if (error || !outfit) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <div className="xp-card p-6 text-center text-xp-muted text-sm border-red-200 bg-red-50 text-red-600">
          Post not found or you do not have permission to view it.
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[900px] mx-auto flex flex-col flex-1 min-h-0 w-full lg:px-0">
      <div
        className={`xp-card flex flex-col overflow-hidden border border-[#aca899] flex-1 min-h-0 ${outfit.is_thread ? "" : "lg:flex-row"}`}
      >
        {/* Left pane for Outfits — desktop only (lg+) */}
        {!outfit.is_thread && (
          <div className="hidden lg:flex relative w-full lg:w-[500px] items-center justify-center lg:border-r border-[#aca899] shrink-0 p-2 lg:p-6 lg:min-h-[500px] bg-xp-silver">
            <button
              onClick={() => navigate(-1)}
              className="absolute top-4 left-4 z-10 btn-xp text-xs px-3 py-1.5 flex items-center gap-1 font-semibold opacity-90 hover:opacity-100 shadow-md"
              aria-label="Go back"
            >
              <span>&larr;</span> Back
            </button>

            <Link
              to={`/outfits/${outfit.id}`}
              className="w-full grid grid-cols-2 gap-2 relative group"
              title="View Outfit Details"
            >
              {outfit.items.slice(0, 4).map((item: any, i: number) => (
                <div
                  key={i}
                  className="aspect-square rounded shadow-inner bg-xp-silver flex items-center justify-center overflow-hidden"
                >
                  <img
                    src={resolveImageSrc(item.thumbnail_url || item.image_data)}
                    alt={item.name}
                    className="w-full h-full object-cover mix-blend-multiply"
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
                  —
                </div>
              ))}
            </Link>
          </div>
        )}

        {/* Right Side (Outfits) / Bottom Section (Threads): Info & Comments */}
        <div className="flex bg-[#ece9d8] dark:bg-[#2b2b3d] flex-col flex-1 min-w-0 min-h-0">
          {/* Outfit Header — always visible (includes Back button on mobile) */}
          {!outfit.is_thread && (
            <div className="flex items-center gap-2 p-3 border-b border-[#aca899] dark:border-[#3a3a5c] bg-gradient-to-b from-[#f2f0e4] to-[#ece9d8] dark:from-[#252545] dark:to-[#2b2b3d] shrink-0">
              {/* Back button — only shown on mobile (hidden on lg+) */}
              <button
                onClick={() => navigate(-1)}
                className="lg:!hidden shrink-0 btn-xp text-xs px-2 py-1 flex items-center gap-1 font-semibold"
                aria-label="Go back"
              >
                <span>&larr;</span>
              </button>
              <Link to={`/user/${outfit.username}`} className="shrink-0">
                <img
                  src={
                    outfit.avatar_data
                      ? resolveImageSrc(outfit.avatar_data)
                      : profilePic
                  }
                  alt={outfit.username}
                  className="w-10 h-10 rounded-full border border-[#aca899] object-cover"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.src !== profilePic) target.src = profilePic;
                  }}
                />
              </Link>
              <div className="flex flex-col min-w-0">
                <Link
                  to={`/user/${outfit.username}`}
                  className="font-bold text-sm hover:underline truncate"
                >
                  {outfit.username}
                </Link>
                <span className="text-xs font-semibold text-xp-blue truncate">
                  {outfit.name}
                </span>
              </div>
            </div>
          )}

          {/* Comments List — scrollable */}
          <div className="flex-1 overflow-y-auto bg-white/50 dark:bg-[#1e1e2f]/80 min-h-0">
            {/* Mobile-only image grid (lg+ shows left panel instead) */}
            {!outfit.is_thread && (
              <div className="lg:hidden relative bg-xp-silver p-3 border-b border-[#aca899]">
                <Link
                  to={`/outfits/${outfit.id}`}
                  className="block w-full grid grid-cols-2 gap-1"
                  title="View Outfit Details"
                >
                  {outfit.items.slice(0, 4).map((item: any, i: number) => (
                    <div
                      key={i}
                      className="aspect-square rounded shadow-inner bg-xp-silver flex items-center justify-center overflow-hidden"
                    >
                      <img
                        src={resolveImageSrc(
                          item.thumbnail_url || item.image_data,
                        )}
                        alt={item.name}
                        className="w-full h-full object-cover mix-blend-multiply"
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
                      —
                    </div>
                  ))}
                </Link>
              </div>
            )}
            {outfit.is_thread && (
              <div className="p-4 md:p-6 border-b border-[#aca899] dark:border-[#3a3a5c] bg-[#f9f8f4] dark:bg-[#1e1e2f] relative shrink-0">
                <div className="flex justify-between items-start mb-4">
                  <button
                    onClick={() => navigate(-1)}
                    className="btn-xp text-xs px-3 py-1.5 inline-flex items-center gap-1 font-semibold opacity-90 hover:opacity-100 shadow-md"
                    aria-label="Go back"
                  >
                    <span>&larr;</span> Back
                  </button>

                  {username === outfit.username && (
                    <div className="relative">
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              "Are you sure you want to delete this thread?",
                            )
                          ) {
                            deleteMutation.mutate(outfit.id);
                          }
                        }}
                        className="btn-xp text-xs px-3 py-1.5 inline-flex items-center gap-1 font-semibold opacity-90 hover:opacity-100 shadow-md"
                        title="Thread Options"
                      >
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 mb-4">
                  <Link to={`/user/${outfit.username}`} className="shrink-0">
                    <img
                      src={
                        outfit.avatar_data
                          ? resolveImageSrc(outfit.avatar_data)
                          : profilePic
                      }
                      alt={outfit.username}
                      className="w-12 h-12 rounded-full border border-[#aca899] object-cover"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src !== profilePic) target.src = profilePic;
                      }}
                    />
                  </Link>
                  <div className="flex flex-col">
                    <Link
                      to={`/user/${outfit.username}`}
                      className="font-bold text-base hover:underline truncate"
                    >
                      {outfit.username}
                    </Link>
                    <span className="text-xs text-xp-muted italic">
                      {new Date(outfit.created_at).toLocaleDateString()} at{" "}
                      {new Date(outfit.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>

                <p className="text-[17px] md:text-[20px] font-medium whitespace-pre-wrap leading-relaxed text-[#333]">
                  <TextWithMentions text={outfit.body || ""} />
                </p>
              </div>
            )}

            <div className="p-4 space-y-4">
              {/* Context/Post creation info as first comment */}
              {!outfit.is_thread && (
                <div className="flex items-start gap-3">
                  <Link to={`/user/${outfit.username}`} className="shrink-0">
                    <img
                      src={
                        outfit.avatar_data
                          ? resolveImageSrc(outfit.avatar_data)
                          : profilePic
                      }
                      alt={outfit.username}
                      className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
                    />
                  </Link>
                  <div className="flex-1">
                    <p className="text-[13px] leading-relaxed">
                      <Link
                        to={`/user/${outfit.username}`}
                        className="font-bold hover:underline"
                      >
                        {outfit.username}
                      </Link>{" "}
                      created this outfit{" "}
                      <span className="text-xs text-xp-muted italic">
                        {new Date(outfit.created_at).toLocaleDateString()}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {!outfit.is_thread && (
                <hr className="border-[#aca899] opacity-30" />
              )}

              {commentsLoading ? (
                <p className="text-xs text-xp-muted italic text-center">
                  Loading comments...
                </p>
              ) : comments && comments.length > 0 ? (
                comments.map((comment) => (
                  <CommentThread
                    key={comment.id}
                    comment={comment}
                    outfitId={outfit.id}
                    isOutfitOwner={username === outfit.username}
                    currentUsername={username || ""}
                    onReplySubmit={(
                      parentId: string | undefined,
                      body: string,
                      gifUrl?: string,
                    ) =>
                      commentMutation.mutate({
                        outfit_id: outfit.id,
                        body,
                        parent_id: parentId,
                        gif_url: gifUrl,
                      })
                    }
                    onMobileReply={(
                      parentId: string,
                      parentUsername: string,
                    ) => {
                      setReplyTarget({
                        parentId,
                        username: parentUsername,
                      });
                    }}
                    onDeleted={() => {
                      queryClient.invalidateQueries({
                        queryKey: qk.comments(outfit.id),
                      });
                      queryClient.invalidateQueries({
                        queryKey: qk.outfitPost(outfit.id),
                      });
                    }}
                  />
                ))
              ) : (
                <p className="text-xs text-xp-muted italic text-center py-4">
                  No comments yet
                </p>
              )}
            </div>
          </div>

          {/* Actions & Input */}
          <div className="border-t border-[#aca899] dark:border-[#3a3a5c] bg-gradient-to-b from-[#f2f0e4] to-[#ece9d8] dark:from-[#252545] dark:to-[#2b2b3d] p-3 shrink-0">
            <div className="flex items-center gap-4 mb-2">
              <button
                onClick={() => likeMutation.mutate(outfit.id)}
                disabled={likeMutation.isPending}
                className="hover:scale-110 transition-transform disabled:opacity-50 text-xl"
                title={outfit.liked_by_me ? "Unlike" : "Like"}
              >
                {!outfit.liked_by_me ? (
                  <svg className="w-6 h-6" viewBox="0 0 32 32">
                    <path d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885zM8.999 1.567c-2.392 0-4.5 0.715-6.255 2.469-3.659 3.649-3.659 9.566 0 13.217 1.045 1.045 11.183 12.323 11.183 12.323 0.578 0.578 1.336 0.865 2.093 0.865s1.512-0.287 2.091-0.865c0 0 11.090-11.97 11.208-12.089 3.657-3.652 3.657-9.57 0-13.219-1.816-1.813-3.845-2.712-6.319-2.712-2.364 0-5 1.885-6.969 3.885-2.031-2-4.585-3.874-7.031-3.874v0z"></path>
                  </svg>
                ) : (
                  <svg className="w-6 h-6" viewBox="0 0 32 32">
                    <path
                      d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885"
                      fill="red"
                      stroke="black"
                    ></path>
                  </svg>
                )}
              </button>
            </div>

            <p className="text-xs font-bold mb-3">
              {outfit.likes_count} like{outfit.likes_count !== 1 && "s"}
            </p>
            {replyTarget && (
              <div className="flex items-center justify-between mb-1.5 px-2 py-1 bg-[#dfe8f0] border border-[#7f9db9] rounded text-xs text-xp-blue">
                <span>Replying to @{replyTarget.username}</span>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="text-xp-muted hover:underline ml-2"
                >
                  Cancel
                </button>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const body = commentDraft.trim();
                if (!body && !commentGif) return;
                commentMutation.mutate({
                  outfit_id: outfit.id,
                  body,
                  parent_id: replyTarget?.parentId,
                  gif_url: commentGif || undefined,
                });
              }}
              className="flex flex-col gap-2"
            >
              {commentGif && (
                <div className="relative inline-block">
                  <img
                    src={commentGif}
                    alt="Selected GIF"
                    className="rounded border border-[#aca899] max-w-[180px] max-h-[140px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setCommentGif(null)}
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
              <div className="flex gap-2 relative">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowGifPicker((v) => !v)}
                    className="btn-xp text-xs !px-2 !py-1"
                    title="Add GIF"
                    aria-label="Add GIF"
                  >
                    GIF
                  </button>
                  {showGifPicker && (
                    <GifPicker
                      onSelect={(url) => {
                        setCommentGif(url);
                        setShowGifPicker(false);
                      }}
                      onClose={() => setShowGifPicker(false)}
                    />
                  )}
                </div>
                <input
                  id="comment-input"
                  type="text"
                  placeholder={
                    replyTarget
                      ? `Reply to @${replyTarget.username}...`
                      : "Add a comment..."
                  }
                  className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={
                  (!commentDraft.trim() && !commentGif) ||
                  commentMutation.isPending
                }
                className="btn-xp text-sm py-2 px-4 font-bold text-xp-blue disabled:opacity-50"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
