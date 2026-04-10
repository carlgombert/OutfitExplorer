import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

type LoginProps = {
  isDemo?: boolean;
};

function normalizeIdentifier(value: string) {
  const trimmed = value.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  return trimmed.toLowerCase().replace(/\s+/g, "_");
}

export default function Login({ isDemo = false }: LoginProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next") || "";
  const isInviteAcceptFlow = nextPath.startsWith("/invite/");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError("Please fill in all fields.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await login(normalizeIdentifier(identifier), password);
      const next = searchParams.get("next");
      const safeNext = next && next.startsWith("/") ? next : "/";
      navigate(safeNext);
    } catch {
      setError("Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#3a6ea5] dark:bg-[#0d0d1a] p-4">
      <div className="xp-window w-full max-w-sm">
        <div className="xp-titlebar">
          <span className="text-sm">🔑</span>
          <span>Log In — OutfitExplorer</span>
        </div>
        <div className="xp-body">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {isDemo && !isInviteAcceptFlow && (
              <div className="bg-xp-silver border-l-4 border-xp-blue p-2.5 text-[11px] text-xp-muted">
                <p className="font-semibold mb-1">Demo Account</p>
                <p>
                  Username: <span className="font-mono">demo</span>
                </p>
                <p>
                  Password: <span className="font-mono">outfit</span>
                </p>
              </div>
            )}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Email or Username</label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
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

            {error && (
              <p className="text-xs text-red-600 font-semibold">{error}</p>
            )}

            <button type="submit" className="btn-xp-green" disabled={loading}>
              {loading ? "Logging in…" : "Log In"}
            </button>

            <p className="text-xs text-center text-xp-muted">
              Don't have an account?{" "}
              <Link
                to={isDemo ? "/demo/create-account" : "/create-account"}
                className="text-xp-blue font-semibold hover:underline"
              >
                Create one
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
