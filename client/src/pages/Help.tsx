import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { sendMessage } from "../api/messages";
import { useAuth } from "../context/AuthContext";

export default function Help() {
  const { username } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim()) throw new Error("Title is required");
      if (!description.trim()) throw new Error("Description is required");

      const message = `[ISSUE TICKET]\nTitle: ${title}\n\nDescription: ${description}\n\nFrom: @${username}`;
      await sendMessage("admin", message);
    },
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    },
    onError: (err: any) => {
      setError(err.message || "Failed to submit issue");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    submitMutation.mutate();
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold">Help & Support</h1>
      </div>

      <div className="xp-card p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase text-xp-muted">Feature Guide</h3>
        <p className="text-[11px] text-xp-muted">
          New to the app or looking to get more out of it? The Feature Guide covers every feature in depth with step-by-step instructions and use cases.
        </p>
        <Link to="/tutorial" className="btn-xp-green text-xs inline-flex">
          View Feature Guide
        </Link>
      </div>

      <div className="xp-card p-4 space-y-3">
        <p className="text-sm text-xp-muted">
          Found a bug or have a feature request? Submit an issue ticket below
          and our team will get back to you.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold">Issue Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError("");
              }}
              placeholder="Brief description of the issue"
              maxLength={100}
              className="px-2 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
            />
            <span className="text-[10px] text-xp-muted">
              {title.length}/100
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold">Description</label>
            <textarea
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError("");
              }}
              placeholder="Provide more details about the issue..."
              maxLength={1000}
              rows={5}
              className="px-2 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue resize-none"
            />
            <span className="text-[10px] text-xp-muted">
              {description.length}/1000
            </span>
          </div>

          {error && (
            <p className="text-xs text-red-600 font-semibold">{error}</p>
          )}

          {success && (
            <p className="text-xs text-green-700 font-semibold">
              Issue submitted successfully! Thank you for your feedback.
            </p>
          )}

          <button
            type="submit"
            disabled={
              submitMutation.isPending || !title.trim() || !description.trim()
            }
            className="btn-xp-green w-full py-2 text-sm disabled:opacity-40"
          >
            {submitMutation.isPending ? "Submitting..." : "Submit Issue"}
          </button>
        </form>
      </div>

      <div className="xp-card p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase text-xp-muted">FAQ</h3>
        <div className="space-y-2 text-[11px] text-xp-muted">
          <div>
            <p className="font-semibold">
              Q: How do I add clothes to my closet?
            </p>
            <p>
              A: Go to the Closet page and click the upload button to add photos
              of your clothes.
            </p>
          </div>
          <div>
            <p className="font-semibold">
              Q: Can I share my outfits with friends?
            </p>
            <p>
              A: Yes! When you create outfits in the Outfits page they will show
              up in your friends' feed.
            </p>
          </div>
          <div>
            <p className="font-semibold">Q: How do I add friends?</p>
            <p>
              A: Go to Add Friends and search for usernames, or create a
              shareable invite link on your profile.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
