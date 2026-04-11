import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchCommentReplies,
  deleteOutfitComment,
  createCommentLike,
  type OutfitComment,
} from "../../api/outfits";
import { qk } from "../../util/queryKeys";
import profilePic from "../../assets/profile_picture.webp";
import TextWithMentions from "./TextWithMentions";
import GifPicker from "./GifPicker";

function resolveImageSrc(pathOrDataUrl?: string) {
  if (!pathOrDataUrl) return "";
  if (!pathOrDataUrl.startsWith("/api/")) return pathOrDataUrl;
  return import.meta.env.PROD
    ? pathOrDataUrl
    : `http://localhost:3000${pathOrDataUrl}`;
}

function GifDisplay({ gifUrl }: { gifUrl: string }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [gifUrl]);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [gifUrl]);

  if (errored) return null;
  return (
    <div className="mt-1 relative inline-block max-w-[180px]">
      {!loaded && (
        <div className="absolute inset-0 w-[180px] h-[100px] rounded bg-[#ece9d8] animate-pulse" />
      )}
      <img
        ref={imgRef}
        src={gifUrl}
        alt="GIF"
        className={`rounded border border-[#aca899] max-w-[180px] max-h-[180px] object-contain transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
      />
    </div>
  );
}

function timeAgo(dateStr: string) {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

interface CommentRowProps {
  comment: OutfitComment;
  outfitId?: string;
  isOutfitOwner: boolean;
  currentUsername: string;
  isReply?: boolean;
  onReply?: () => void;
  onDeleted: (commentId: string) => void;
}

function CommentRow({
  comment,
  isOutfitOwner,
  currentUsername,
  isReply,
  onReply,
  onDeleted,
}: CommentRowProps) {
  const [showMenu, setShowMenu] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const isDeleted = comment.body === "(deleted)";
  const hasGif = !isDeleted && Boolean(comment.gif_url);

  // Can delete if: you wrote the comment, OR you own the outfit, AND it's not already deleted
  const canDelete =
    !isDeleted && (comment.username === currentUsername || isOutfitOwner);

  const deleteMutation = useMutation({
    mutationFn: () => deleteOutfitComment(comment.id),
    onSuccess: () => {
      onDeleted(comment.id);
      if (comment.parent_id) {
        queryClient.invalidateQueries({
          queryKey: qk.commentReplies(comment.parent_id),
        });
      }
    },
  });

  const likeMutation = useMutation({
    mutationFn: () => createCommentLike(comment.id),
    onSuccess: () => {
      // Invalidate both possibilities
      queryClient.invalidateQueries({ queryKey: ["comments"] });
      queryClient.invalidateQueries({ queryKey: ["comment_replies"] });
      queryClient.invalidateQueries({ queryKey: qk.comment(comment.id) });
    },
  });

  return (
    <div
      className="group/comment relative flex gap-2 items-start"
      onMouseLeave={() => setShowMenu(false)}
    >
      <img
        src={
          !isDeleted && comment.avatar_data
            ? resolveImageSrc(comment.avatar_data)
            : profilePic
        }
        alt={isDeleted ? "deleted" : comment.username}
        className={`${isReply ? "w-4 h-4" : "w-5 h-5"} rounded-full border border-[#aca899] object-cover shrink-0 mt-0.5 ${isDeleted ? "grayscale opacity-50" : ""}`}
        onError={(e) => {
          const target = e.currentTarget;
          if (target.src !== profilePic) target.src = profilePic;
        }}
      />
      <div className="flex-1 min-w-0">
        <p
          className="text-xs cursor-pointer hover:bg-black/5 rounded px-1 -mx-1 transition-colors"
          onClick={(e) => {
            const target = e.target as HTMLElement;
            // Only navigate if we didn't click an actual link (like a mention)
            if (target.tagName !== "A" && !target.closest("a")) {
              navigate(`/comment/${comment.id}`);
            }
          }}
        >
          {isDeleted ? (
            <span className="font-bold text-xp-muted">[deleted]</span>
          ) : (
            <Link
              to={`/user/${comment.username}`}
              className="font-bold hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {comment.username}
            </Link>
          )}{" "}
          {!isDeleted && comment.body && (
            <span>
              <TextWithMentions text={comment.body} />
            </span>
          )}
          {isDeleted && (
            <span className="italic text-xp-muted/70">
              <TextWithMentions text={comment.body} />
            </span>
          )}
        </p>
        {!isDeleted && comment.gif_url && (
          <GifDisplay gifUrl={comment.gif_url} />
        )}
        <div className="flex items-center gap-3 mt-0.5">
          <span className="text-[10px] text-xp-muted">
            {timeAgo(comment.created_at)}
          </span>
          {!isDeleted && (
            <button
              onClick={() => {
                if (isReply) {
                  navigate(`/comment/${comment.id}?reply=true`);
                } else if (onReply) {
                  onReply();
                }
              }}
              className="text-[10px] text-xp-muted font-semibold hover:underline"
            >
              Reply
            </button>
          )}
        </div>
      </div>

      {/* Three-dot menu */}
      {canDelete && (
        <div className="relative">
          <button
            onClick={() => setShowMenu((v) => !v)}
            className="opacity-0 group-hover/comment:opacity-100 transition-opacity text-xp-muted hover:text-black text-sm px-1 py-0.5 rounded"
            title="More"
          >
            ⋯
          </button>
          {showMenu && (
            <div className="absolute right-0 top-5 z-20 bg-white dark:bg-[#2b2b3d] border border-[#aca899] dark:border-[#3a3a5c] rounded shadow-md min-w-[80px]">
              <button
                onClick={() => {
                  setShowMenu(false);
                  deleteMutation.mutate();
                }}
                disabled={deleteMutation.isPending}
                className="block w-full text-left px-3 py-1.5 text-xs text-red-600 font-semibold hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                {deleteMutation.isPending ? "..." : "Delete"}
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className={`flex flex-col items-center shrink-0 pr-1 ${hasGif ? "self-center" : "self-start mt-0.5"}`}
      >
        {!isDeleted && (
          <button
            onClick={() => likeMutation.mutate()}
            className={`flex flex-col items-center gap-0.5 transition-transform active:scale-125 ${comment.liked_by_me ? "text-red-500" : "text-xp-muted hover:text-xp-muted"}`}
          >
            <span className="text-sm leading-none">
              {comment.liked_by_me ? (
                <svg className="w-3 h-3" viewBox="0 0 32 32">
                  <path
                    d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885"
                    fill="red"
                    stroke="black"
                  ></path>
                </svg>
              ) : (
                <svg
                  className="w-3 h-3 fill-none stroke-current"
                  viewBox="0 0 32 32"
                >
                  <path
                    strokeWidth="2"
                    d="M8.999 3.567c0.98 0 2.753 0.469 5.628 3.301l1.425 1.403 1.404-1.426c1.996-2.028 4.12-3.288 5.543-3.288 1.919 0 3.432 0.656 4.907 2.128 1.39 1.386 2.156 3.23 2.156 5.191 0.001 1.962-0.764 3.807-2.169 5.209-0.114 0.116-6.156 6.634-11.218 12.097-0.238 0.227-0.511 0.26-0.656 0.26-0.143 0-0.412-0.032-0.65-0.253-1.233-1.372-10.174-11.313-11.213-12.351-1.391-1.388-2.157-3.233-2.157-5.194s0.766-3.804 2.158-5.192c1.353-1.352 2.937-1.885 4.842-1.885z"
                  ></path>
                </svg>
              )}
            </span>
            {comment.likes_count > 0 && (
              <span className="text-[9px] font-medium text-xp-muted">
                {comment.likes_count}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

interface CommentThreadProps {
  comment: OutfitComment;
  outfitId: string;
  isOutfitOwner: boolean;
  currentUsername: string;
  isReply?: boolean;
  onReplySubmit: (parentId: string, body: string, gifUrl?: string) => void;
  onDeleted: (commentId: string) => void;
  onMobileReply?: (parentId: string, username: string) => void;
}

export default function CommentThread({
  comment,
  outfitId,
  isOutfitOwner,
  currentUsername,
  isReply,
  onReplySubmit,
  onDeleted,
  onMobileReply,
}: CommentThreadProps) {
  const [showReplies, setShowReplies] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyGif, setReplyGif] = useState<string | null>(null);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const replyCount = comment.reply_count ?? 0;

  const { data: replies = [], isLoading: loadingReplies } = useQuery({
    queryKey: qk.commentReplies(comment.id),
    queryFn: () => fetchCommentReplies(outfitId, comment.id),
    enabled: showReplies,
    staleTime: 10_000,
  });

  function handleReplySubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = replyText.trim();
    if (!text && !replyGif) return;
    onReplySubmit(comment.id, text, replyGif || undefined);
    setReplyText("");
    setReplyGif(null);
    setShowGifPicker(false);
    setReplyOpen(false);
    queryClient.invalidateQueries({
      queryKey: qk.commentReplies(comment.id),
    });
    setShowReplies(true);
  }

  function openReply() {
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    if (isMobile && onMobileReply) {
      onMobileReply(comment.id, comment.username);
      setReplyGif(null);
      setShowGifPicker(false);
    } else {
      setReplyOpen(true);
      setReplyGif(null);
      setShowGifPicker(false);
      setReplyText(`@${comment.username} `);
    }
  }

  return (
    <div>
      <CommentRow
        comment={comment}
        outfitId={outfitId}
        isOutfitOwner={isOutfitOwner}
        currentUsername={currentUsername}
        onReply={openReply}
        onDeleted={onDeleted}
      />

      {/* Reply count toggle */}
      {replyCount > 0 && (
        <button
          onClick={() => {
            if (isReply) {
              navigate(`/comment/${comment.id}`);
            } else {
              setShowReplies((v) => !v);
            }
          }}
          className="ml-7 mt-0.5 text-[10px] text-xp-blue font-semibold hover:underline"
        >
          {showReplies && !isReply
            ? "Hide replies"
            : `View ${replyCount > 9 ? "9+" : replyCount} ${replyCount === 1 ? "reply" : "replies"}`}
        </button>
      )}

      {/* Recursive Replies */}
      {showReplies && (
        <div className="ml-7 mt-1 pl-2 border-l-2 border-[#d6d2c2] space-y-1.5">
          {loadingReplies ? (
            <p className="text-[10px] text-xp-muted">Loading replies...</p>
          ) : (
            replies.map((reply) => (
              <CommentThread
                key={reply.id}
                comment={reply}
                outfitId={outfitId}
                isOutfitOwner={isOutfitOwner}
                currentUsername={currentUsername}
                isReply={true} // Children of an expanded thread now force navigation next
                onReplySubmit={onReplySubmit}
                onMobileReply={onMobileReply}
                onDeleted={(id) => {
                  onDeleted(id);
                  queryClient.invalidateQueries({
                    queryKey: qk.commentReplies(comment.id),
                  });
                }}
              />
            ))
          )}
        </div>
      )}

      {/* Reply input */}
      {replyOpen && (
        <form
          onSubmit={handleReplySubmit}
          className="ml-7 mt-1 flex flex-col gap-1"
        >
          {replyGif && (
            <div className="relative inline-block">
              <img
                src={replyGif}
                alt="Selected GIF"
                className="rounded border border-[#aca899] max-w-[140px] max-h-[100px] object-contain"
              />
              <button
                type="button"
                onClick={() => setReplyGif(null)}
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
                onClick={() => setShowGifPicker((v) => !v)}
                className="btn-xp text-xs !px-2 !py-0.5"
                title="Add GIF"
                aria-label="Add GIF"
              >
                GIF
              </button>
              {showGifPicker && (
                <GifPicker
                  onSelect={(url) => {
                    setReplyGif(url);
                    setShowGifPicker(false);
                  }}
                  onClose={() => setShowGifPicker(false)}
                />
              )}
            </div>
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a reply..."
              autoFocus
              className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-xp-blue"
            />
            <button
              type="submit"
              disabled={!replyText.trim() && !replyGif}
              className="btn-xp text-xs !px-2 !py-0.5 disabled:opacity-40"
            >
              Reply
            </button>
            <button
              type="button"
              onClick={() => setReplyOpen(false)}
              className="text-xs text-xp-muted hover:underline"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
