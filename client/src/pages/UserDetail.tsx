import { useParams, Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchUserByUsername } from "../api/auth";
import { fetchUserOutfits } from "../api/outfits";
import {
  fetchRelationshipStatus,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
} from "../api/friendship";
import { useAuth } from "../context/AuthContext";
import profilePic from "../assets/profile_picture.webp";
import TextWithMentions from "../components/ui/TextWithMentions";
import HintBanner from "../components/HintBanner";

export default function UserDetail() {
  const { username } = useParams<{ username: string }>();
  const { username: currentUsername } = useAuth();
  const [inviteCopied, setInviteCopied] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function copyInviteLink() {
    if (!currentUsername) return;
    const inviteLink = `${window.location.origin}/invite/${currentUsername}`;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      window.prompt("Copy this invite link:", inviteLink);
    }
  }

  // Fetch target user profile
  const {
    data: user,
    isLoading: userLoading,
    error: userError,
  } = useQuery({
    queryKey: ["user", username],
    queryFn: () => fetchUserByUsername(username!),
    enabled: !!username,
  });

  // Fetch relationship status
  const { data: relStatus, isLoading: relLoading } = useQuery({
    queryKey: ["relationship", username],
    queryFn: () => fetchRelationshipStatus(username!),
    enabled: !!username && username !== currentUsername,
  });

  // Fetch target user's outfits
  const isFriend = relStatus?.status === "accepted";
  const isOwnProfile = username === currentUsername;
  const canSeeOutfits = isOwnProfile || isFriend || (user && !user.is_private);

  const { data: outfits, isLoading: outfitsLoading } = useQuery({
    queryKey: ["user-outfits", user?.id],
    queryFn: () => fetchUserOutfits(user!.id),
    enabled: !!user?.id && !!canSeeOutfits,
  });

  const visibleOutfits = (outfits || []).filter((outfit) => !outfit.is_draft);

  const friendMutation = useMutation({
    mutationFn: async () => {
      if (!username) return;
      const status = relStatus?.status || "none";
      if (status === "none") return sendFriendRequest(username);
      if (status === "pending_received") return acceptFriendRequest(username);
      if (status === "accepted" || status === "pending_sent") {
        if (confirm(`Stop being friends with ${username}?`)) {
          return removeFriend(username);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["relationship", username] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["user-outfits", user?.id] });
    },
  });

  if (userLoading || (relLoading && username !== currentUsername)) {
    return (
      <div className="p-10 text-center text-xp-muted italic text-sm">
        Searching for user...
      </div>
    );
  }

  if (userError || !user) {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <Link to="/friends" className="btn-xp text-xs">
          &larr; Back
        </Link>
        <div className="xp-card p-6 text-center text-xp-muted text-sm border-red-200 bg-red-50 text-red-600">
          User "@ {username}" not found.
        </div>
      </div>
    );
  }

  const getFriendButtonLabel = () => {
    if (friendMutation.isPending) return "Processing...";
    const status = relStatus?.status || "none";
    switch (status) {
      case "accepted":
        return "Remove Friend";
      case "pending_sent":
        return "Request Sent";
      case "pending_received":
        return "Accept Request";
      default:
        return "Add Friend";
    }
  };

  const getFriendButtonClass = () => {
    const status = relStatus?.status || "none";
    if (status === "accepted" || status === "pending_sent")
      return "btn-xp w-full py-2";
    return "btn-xp-green w-full py-2";
  };

  return (
    <div className="max-w-6xl mx-auto pb-10 px-2 md:px-0">
      {isOwnProfile && (
        <HintBanner
          hintId="profile-intro-own"
          message="This is your public profile. You can change your avatar, bio, and privacy settings in 'Edit Profile'."
        />
      )}
      {!isOwnProfile && user.is_private && !isFriend && (
        <HintBanner
          hintId="profile-private-hint"
          message="This user's profile is private. Send a friend request to see their outfits!"
        />
      )}
      <div className="flex flex-col md:flex-row gap-6 items-start mt-2">
        {/* Sidebar: Profile Info */}
        <aside className="w-full md:w-72 shrink-0 space-y-4">
          <div className="xp-card p-5 flex flex-col items-center gap-4 text-center">
            <div className="relative">
              <img
                src={user.avatar_data || profilePic}
                alt={user.username}
                className="w-28 h-28 md:w-32 md:h-32 rounded-full border-2 border-[#aca899] object-cover bg-white shadow-sm"
              />
              {user.is_private && (
                <div
                  className="absolute bottom-1 right-1 bg-xp-silver border border-[#aca899] p-1.5 rounded-full shadow-sm"
                  title="Private Profile"
                >
                  🔒
                </div>
              )}
            </div>

            <div className="space-y-1">
              <h1 className="text-xl font-bold">@{user.username}</h1>
              <p className="text-sm text-xp-muted italic px-2">
                {user.bio || "This user hasn't added a bio yet."}
              </p>
            </div>

            <div className="w-full pt-4 border-t border-xp-silver/50 flex flex-col gap-2">
              {!isOwnProfile && (
                <button
                  onClick={() => friendMutation.mutate()}
                  disabled={friendMutation.isPending}
                  className={getFriendButtonClass()}
                >
                  {getFriendButtonLabel()}
                </button>
              )}
              {!isOwnProfile && isFriend && (
                <Link
                  to="/messages"
                  state={{ to: username }}
                  className="btn-xp w-full py-2 text-center"
                >
                  Message
                </Link>
              )}
              {!isOwnProfile && (
                <Link
                  to={`/user/${username}/friends`}
                  className="btn-xp w-full py-2 text-center"
                >
                  View Friends
                </Link>
              )}
              {isOwnProfile && (
                <>
                  <button
                    onClick={copyInviteLink}
                    className="btn-xp-green w-full py-2 text-center text-xs"
                  >
                    {inviteCopied
                      ? "Invite Link Copied!"
                      : "Create Invite Link"}
                  </button>
                  <Link
                    to="/edit_profile"
                    className="btn-xp w-full py-2 text-center text-xs"
                  >
                    Edit Profile
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Additional Sidebar Info */}
          <div className="xp-card p-4 hidden md:block">
            <h3 className="text-xs font-bold uppercase text-xp-muted mb-3">
              User Stats
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span>Member since:</span>
                <span className="font-bold">
                  {new Date(user.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span>Total Outfits:</span>
                <span className="font-bold">{visibleOutfits.length}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content: Outfits Grid */}
        <main className="flex-1 min-w-0 w-full">
          {user.is_private && !isFriend && !isOwnProfile ? (
            <div className="xp-card p-12 flex flex-col items-center justify-center text-center text-xp-muted border-dashed border-2">
              <div className="text-4xl mb-3">🔒</div>
              <p className="text-sm font-bold">This profile is private</p>
              <p className="text-xs mt-1">
                Add them as a friend to see their outfit collection!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  Outfits
                  <span className="text-[10px] font-normal text-xp-muted bg-xp-silver px-2 py-0.5 rounded-full border border-[#aca899]">
                    {visibleOutfits.length}
                  </span>
                </h2>
              </div>

              {outfitsLoading ? (
                <div className="xp-card p-10 text-center text-xs text-xp-muted italic">
                  Loading user outfits...
                </div>
              ) : visibleOutfits.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {visibleOutfits.map((outfit) => (
                      <div
                        key={outfit.id}
                        className={`xp-card p-4 flex flex-col gap-2 relative group hover:ring-2 hover:ring-xp-blue hover:bg-[#f6f6f6] dark:hover:bg-[#33334a] transition-all cursor-pointer ${
                          outfit.is_thread
                            ? "col-span-1 sm:col-span-2 md:col-span-3"
                            : ""
                        }`}
                        onClick={() => navigate(`/post/${outfit.id}`)}
                      >
                        {outfit.is_thread ? (
                          <div className="w-full bg-[#f9f8f4] dark:bg-[#1e1e2f] border border-[#d6d2c2] dark:border-[#3a3a5c] shadow-inner p-5 flex flex-col">
                            <p className="text-[15px] font-medium text-[#222] dark:text-[#d4d4d4] leading-relaxed whitespace-pre-wrap line-clamp-5">
                              <TextWithMentions text={outfit.body || ""} />
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-2 gap-1.5">
                              {outfit.items.slice(0, 4).map((item, i) => (
                                <div
                                  key={i}
                                  className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden"
                                >
                                  <img
                                    src={item.image_data || undefined}
                                    alt={item.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ))}
                              {/* Fill empty slots up to 4 */}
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
                            </div>
                            <h3 className="font-bold text-sm">{outfit.name}</h3>
                          </>
                        )}
                        <p className="text-[11px] text-xp-muted">
                          {outfit.is_thread
                            ? "Thread"
                            : `${outfit.items.length} item${outfit.items.length !== 1 ? "s" : ""}`}{" "}
                          · Created{" "}
                          {new Date(outfit.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="xp-card p-12 text-center text-xp-muted italic text-sm border-dashed">
                  <p>No outfits shared yet.</p>
                  <p className="text-xs mt-1">
                    Check back later or follow this user!
                  </p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
