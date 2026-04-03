import { useEffect, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { sendFriendRequest } from "../api/friendship";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";

export default function InviteFriend() {
  const { username: inviterUsername } = useParams<{ username: string }>();
  const location = useLocation();
  const { token, username: currentUsername } = useAuth();
  const didAttempt = useRef(false);

  const inviteMutation = useMutation({
    mutationFn: (username: string) => sendFriendRequest(username),
  });

  useEffect(() => {
    if (!token || !inviterUsername || didAttempt.current) return;
    if (currentUsername === inviterUsername) return;

    didAttempt.current = true;
    inviteMutation.mutate(inviterUsername);
  }, [token, inviterUsername, currentUsername, inviteMutation]);

  const next = encodeURIComponent(location.pathname);

  const content = (() => {
    if (!inviterUsername) {
      return (
        <div className="space-y-4 max-w-md mx-auto">
          <div className="xp-card p-6 text-center text-sm text-red-600">
            Invalid invite link.
          </div>
          <Link to="/home" className="btn-xp w-full text-center py-2">
            Go Home
          </Link>
        </div>
      );
    }
    if (!token) {
      return (
        <div className="space-y-4 max-w-md mx-auto">
          <div className="xp-card p-6 text-center">
            <h1 className="text-base font-bold mb-2">Friend Invite</h1>
            <p className="text-sm text-xp-muted mb-4">
              @{inviterUsername} invited you to connect.
              <br />
              Log in or create an account to send the friend request
              automatically.
            </p>
            <div className="flex gap-2 justify-center">
              <Link
                to={`/login?next=${next}`}
                className="btn-xp-green px-4 py-2 text-sm"
              >
                Log In
              </Link>
              <Link
                to={`/create-account?next=${next}`}
                className="btn-xp px-4 py-2 text-sm"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      );
    } else {
      return (
        <div className="flex flex-col items-center gap-6">
          <div className="space-y-4 max-w-md mx-auto">
            <div className="xp-card p-6 text-center">
              <h1 className="text-base font-bold mb-2">Friend Invite</h1>

              {inviteMutation.isPending && (
                <p className="text-sm text-xp-muted">
                  Sending friend request to @{inviterUsername}...
                </p>
              )}

              {inviteMutation.isError && (
                <p className="text-sm text-red-600">
                  Could not send request. You might already have a request
                  pending.
                </p>
              )}

              {inviteMutation.isSuccess && (
                <p className="text-sm text-green-700">
                  Friend request sent to @{inviterUsername}.
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <Link to="/" className="btn-xp w-full text-center py-2">
                Home
              </Link>
            </div>
          </div>
        </div>
      );
    }
  })();

  return (
    <div className="min-h-[100dvh] flex flex-col p-2 md:p-4 gap-2">
      <div className="xp-window flex-1 flex flex-col">
        <div className="xp-titlebar justify-between">
          <div className="flex items-center gap-1.5">
            <img src={logo} alt="" className="w-5 h-5" />
            <span>OutfitExplorer</span>
          </div>
        </div>

        <div className="xp-body flex flex-col md:flex-row flex-1 items-center justify-center">
          {content}
        </div>
      </div>

      {/* ── Mobile bottom nav bar ── */}
      <div className="md:hidden xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm items-center justify-between">
        <span className="font-bold"></span>
        <span>OutfitExplorer &middot; {new Date().getFullYear()}</span>
      </div>

      {/* Desktop taskbar footer */}
      <div className="hidden md:flex xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm items-center justify-between">
        <span className="font-bold"></span>
        <span>OutfitExplorer &middot; {new Date().getFullYear()}</span>
      </div>
    </div>
  );
}
