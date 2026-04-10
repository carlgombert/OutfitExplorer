import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

type CreateAccountProps = {
  isDemo?: boolean;
};

function normalizeUsername(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

export default function CreateAccount({ isDemo = false }: CreateAccountProps) {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next") || "";
  const isInviteAcceptFlow = nextPath.startsWith("/invite/");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !username.trim() || !password || !confirm) {
      setError("Please fill in all fields.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await register(email.trim(), password, normalizeUsername(username));
      const next = searchParams.get("next");
      const safeNext = next && next.startsWith("/") ? next : "/";
      navigate(safeNext);
    } catch {
      setError("Could not create account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#3a6ea5] dark:bg-[#0d0d1a] p-4">
      <div className="xp-window w-full max-w-sm">
        <div className="xp-titlebar">
          <span className="text-sm">📝</span>
          <span>Create Account — OutfitExplorer</span>
        </div>
        <div className="xp-body">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {isDemo && !isInviteAcceptFlow && (
              <div className="bg-xp-silver border-l-4 border-xp-blue p-2.5 text-[11px] text-xp-muted">
                <p className="font-semibold mb-1">Try Demo Account</p>
                <p>
                  Username: <span className="font-mono">demo</span>
                </p>
                <p>
                  Password: <span className="font-mono">outfit</span>
                </p>
              </div>
            )}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError("");
                }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Confirm Password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError("");
                }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            {error && (
              <p className="text-xs text-red-600 font-semibold">{error}</p>
            )}

            <button type="submit" className="btn-xp-green" disabled={loading}>
              {loading ? "Creating account…" : "Create Account"}
            </button>

            <p className="text-xs text-center text-xp-muted">
              Already have an account?{" "}
              <Link
                to={isDemo ? "/demo/login" : "/login"}
                className="text-xp-blue font-semibold hover:underline"
              >
                Log in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
