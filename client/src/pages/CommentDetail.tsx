import { useState, useEffect } from "react";
import {
  useParams,
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import {
  fetchComment,
  createCommentLike,
  createOutfitComment,
  fetchCommentReplies,
  deleteOutfitComment,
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

export default function CommentDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const shouldReply = searchParams.get("reply") === "true";

  const { username } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [commentDraft, setCommentDraft] = useState("");
  const [commentGif, setCommentGif] = useState<string | null>(null);
  const [showGifPicker, setShowGifPicker] = useState(false);

  const {
    data: comment,
    isLoading,
    error,
  } = useQuery({
    queryKey: qk.comment(id!),
    queryFn: () => fetchComment(id!),
    enabled: !!id,
  });

  const { data: replies = [], isLoading: repliesLoading } = useQuery({
    queryKey: qk.commentReplies(id!),
    queryFn: () => fetchCommentReplies(comment?.outfit_id!, id!),
    enabled: !!id && !!comment,
  });

  useEffect(() => {
    if (shouldReply && comment) {
      setCommentDraft(`@${comment.username} `);
      const input = document.getElementById("comment-input");
      if (input) input.focus();
    }
  }, [shouldReply, comment]);

  const likeMutation = useMutation({
    mutationFn: (commentId: string) => createCommentLike(commentId),
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: qk.comment(commentId) });
      const previous = queryClient.getQueryData<any>(qk.comment(commentId));

      if (previous) {
        queryClient.setQueryData(qk.comment(commentId), {
          ...previous,
          liked_by_me: !previous.liked_by_me,
          likes_count: previous.liked_by_me
            ? previous.likes_count - 1
            : previous.likes_count + 1,
        });
      }
      return { previous, commentId };
    },
    onError: (_err, _commentId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          qk.comment(context.commentId),
          context.previous,
        );
      }
    },
    onSettled: (_data, _error, commentId) => {
      queryClient.invalidateQueries({ queryKey: qk.comment(commentId) });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: string) => deleteOutfitComment(commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: qk.comments(comment?.outfit_id!),
      });
      navigate(-1);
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
      setCommentGif(null);
      // Invalidate the main comment and its replies
      queryClient.invalidateQueries({ queryKey: qk.comment(id!) });
      queryClient.invalidateQueries({ queryKey: qk.commentReplies(id!) });
      // If we replied to a nested comment, invalidate its replies specifically
      if (variables.parent_id && variables.parent_id !== id) {
        queryClient.invalidateQueries({
          queryKey: qk.commentReplies(variables.parent_id),
        });
      }
    },
  });

  // WebSocket Integration for real-time updates
  useEffect(() => {
    if (!comment?.outfit_id || !id) return;
    const socket = getSocket();

    socket.emit("join_outfit", comment.outfit_id);

    socket.on("outfit_update", (data: { outfit_id: string }) => {
      if (data.outfit_id === comment.outfit_id) {
        // Invalidate the main comment and its replies
        queryClient.invalidateQueries({ queryKey: qk.comment(id!) });
        queryClient.invalidateQueries({ queryKey: qk.commentReplies(id!) });
      }
    });

    return () => {
      socket.off("outfit_update");
      socket.emit("leave_outfit", comment.outfit_id);
    };
  }, [comment?.outfit_id, id, queryClient]);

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

  if (isLoading) {
    return (
      <div className="p-10 text-center text-xp-muted italic text-sm">
        Loading comment...
      </div>
    );
  }

  if (error || !comment) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <div className="xp-card p-6 text-center text-xp-muted text-sm border-red-200 bg-red-50 text-red-600">
          Comment not found.
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[900px] mx-auto flex flex-col flex-1 min-h-0 w-full lg:px-0">
      <div className="xp-card flex flex-col overflow-hidden border border-[#aca899] flex-1 min-h-0">
        <div className="flex bg-[#ece9d8] dark:bg-[#2b2b3d] flex-col flex-1 min-w-0 min-h-0">
          {/* Main Content Pane */}
          <div className="flex-1 overflow-y-auto bg-white/50 dark:bg-[#1e1e2f]/80 min-h-0">
            <div className="p-4 md:p-6 border-b border-[#aca899] dark:border-[#3a3a5c] bg-[#f9f8f4] dark:bg-[#1e1e2f] relative shrink-0">
              <div className="flex justify-between items-start mb-4">
                <button
                  onClick={() => navigate(-1)}
                  className="btn-xp text-xs px-3 py-1.5 inline-flex items-center gap-1 font-semibold opacity-90 hover:opacity-100 shadow-md"
                  aria-label="Go back"
                >
                  <span>&larr;</span> Back
                </button>

                {username === comment.username && (
                  <button
                    onClick={() => {
                      if (window.confirm("Delete this comment?")) {
                        deleteMutation.mutate(comment.id);
                      }
                    }}
                    className="btn-xp text-xs px-3 py-1.5 inline-flex items-center gap-1 font-semibold opacity-90 hover:opacity-100 shadow-md text-red-600"
                    title="Delete Comment"
                  >
                    Delete
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 mb-4">
                <Link to={`/user/${comment.username}`} className="shrink-0">
                  <img
                    src={
                      comment.avatar_data
                        ? resolveImageSrc(comment.avatar_data)
                        : profilePic
                    }
                    alt={comment.username}
                    className="w-12 h-12 rounded-full border border-[#aca899] object-cover"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (target.src !== profilePic) target.src = profilePic;
                    }}
                  />
                </Link>
                <div className="flex flex-col">
                  <Link
                    to={`/user/${comment.username}`}
                    className="font-bold text-base hover:underline truncate"
                  >
                    {comment.username}
                  </Link>
                  <span className="text-xs text-xp-muted italic">
                    {new Date(comment.created_at).toLocaleDateString()} at{" "}
                    {new Date(comment.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {comment.parent_id && comment.parent_username && (
                  <div className="text-[13px] text-xp-muted italic">
                    <Link
                      to={`/comment/${comment.parent_id}`}
                      className="hover:underline text-xp-blue"
                    >
                      Replying to{" "}
                      <span className="font-bold">
                        @{comment.parent_username}
                      </span>
                    </Link>
                  </div>
                )}

                {comment.body && (
                  <p className="text-[17px] md:text-[20px] font-medium whitespace-pre-wrap leading-relaxed text-[#333] dark:text-[#d4d4d4]">
                    <TextWithMentions text={comment.body} />
                  </p>
                )}
                {comment.gif_url && (
                  <div>
                    <img
                      src={comment.gif_url}
                      alt="GIF"
                      className="rounded border border-[#aca899] max-w-[260px] max-h-[260px] object-contain"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Replies Section */}
            <div className="p-4 space-y-4">
              <h3 className="text-xs font-bold text-xp-muted uppercase tracking-wider mb-2">
                Replies
              </h3>
              {repliesLoading ? (
                <p className="text-xs text-xp-muted italic text-center">
                  Loading replies...
                </p>
              ) : replies.length > 0 ? (
                replies.map((reply) => (
                  <CommentThread
                    key={reply.id}
                    comment={reply}
                    outfitId={comment.outfit_id}
                    isOutfitOwner={false}
                    currentUsername={username || ""}
                    isReply={false}
                    onReplySubmit={(
                      parentId: string,
                      body: string,
                      gifUrl?: string,
                    ) =>
                      commentMutation.mutate({
                        outfit_id: comment.outfit_id,
                        body,
                        parent_id: parentId,
                        gif_url: gifUrl,
                      })
                    }
                    onDeleted={() => {
                      queryClient.invalidateQueries({
                        queryKey: qk.commentReplies(id!),
                      });
                      queryClient.invalidateQueries({
                        queryKey: qk.comment(id!),
                      });
                    }}
                  />
                ))
              ) : (
                <p className="text-xs text-xp-muted italic text-center py-4">
                  No replies yet
                </p>
              )}
            </div>
          </div>

          {/* Actions & Input */}
          <div className="border-t border-[#aca899] dark:border-[#3a3a5c] bg-gradient-to-b from-[#f2f0e4] to-[#ece9d8] dark:from-[#252545] dark:to-[#2b2b3d] p-3 shrink-0">
            <div className="flex items-center gap-4 mb-2">
              <button
                onClick={() => likeMutation.mutate(comment.id)}
                disabled={likeMutation.isPending}
                className="hover:scale-110 transition-transform disabled:opacity-50 text-xl"
                title={comment.liked_by_me ? "Unlike" : "Like"}
              >
                {!comment.liked_by_me ? (
                  <svg
                    className="w-6 h-6 fill-none stroke-current"
                    viewBox="0 0 32 32"
                  >
                    <path
                      strokeWidth="2"
                      d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885z"
                    ></path>
                  </svg>
                ) : (
                  <svg className="w-6 h-6" viewBox="0 0 32 32">
                    <path
                      d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885"
                      fill="red"
                      stroke="black"
                      strokeWidth="1"
                    ></path>
                  </svg>
                )}
              </button>
            </div>

            <p className="text-xs font-bold mb-3">
              {comment.likes_count} like{comment.likes_count !== 1 && "s"}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentDraft.trim() && !commentGif) return;
                commentMutation.mutate({
                  outfit_id: comment.outfit_id,
                  body: commentDraft.trim(),
                  parent_id: comment.id,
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
                    className="rounded border border-[#aca899] max-w-[160px] max-h-[120px] object-contain"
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
                    className="btn-xp text-sm py-2 px-4 font-bold"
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
                  placeholder="Reply to this comment..."
                  className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={
                    (!commentDraft.trim() && !commentGif) ||
                    commentMutation.isPending
                  }
                  className="btn-xp text-sm py-2 px-4 font-bold text-xp-blue disabled:opacity-50"
                >
                  Reply
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
