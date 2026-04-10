import { useState, useCallback, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useHints } from "../context/HintsContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchUserProfile, updateUserProfile } from "../api/auth";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";
import profilePic from "../assets/profile_picture.webp";
import githubIcon from "../assets/github.svg";

function getCroppedImg(imageSrc: string, crop: Area): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = crop.width;
      canvas.height = crop.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(
        image,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        crop.width,
        crop.height,
      );
      resolve(canvas.toDataURL("image/jpeg"));
    };
  });
}

function createAvatarThumbnail(imageSrc: string, size = 96): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
  });
}

export default function EditProfile() {
  const navigate = useNavigate();
  const { logout, setUsername: setAuthUsername } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { hintsEnabled, toggleHints } = useHints();
  const queryClient = useQueryClient();

  // Fetch profile data
  const {
    data: profile,
    isLoading,
    error: fetchError,
  } = useQuery({
    queryKey: ["profile"],
    queryFn: fetchUserProfile,
  });

  // Profile mutation
  const updateMutation = useMutation({
    mutationFn: updateUserProfile,
    onSuccess: (data) => {
      queryClient.setQueryData(["profile"], data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      setError(null);
      // Update AuthContext and localStorage if username changed
      if (data && data.username) {
        setAuthUsername(data.username);
        localStorage.setItem("username", data.username);
      }
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  // Local form state
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null);
  const [avatarThumbSrc, setAvatarThumbSrc] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync local state when data is loaded
  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setBio(profile.bio || "");
      setIsPrivate(profile.is_private);
      setAvatarSrc(profile.avatar_data || null);
      setAvatarThumbSrc(profile.avatar_thumbnail_data || null);
    }
  }, [profile]);

  // Crop state
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedArea(croppedAreaPixels);
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleCropSave() {
    if (!cropSrc || !croppedArea) return;
    const cropped = await getCroppedImg(cropSrc, croppedArea);
    const thumb = await createAvatarThumbnail(cropped);
    setAvatarSrc(cropped);
    setAvatarThumbSrc(thumb);
    setCropSrc(null);
  }

  const handleSave = () => {
    updateMutation.mutate({
      username,
      bio,
      is_private: isPrivate,
      avatar_data: avatarSrc || undefined,
      avatar_thumbnail_data: avatarThumbSrc || undefined,
    });
  };

  if (isLoading)
    return <div className="p-10 text-center">Loading profile...</div>;
  if (fetchError)
    return (
      <div className="p-10 text-center text-red-500">
        Error: {(fetchError as Error).message}
      </div>
    );

  return (
    <div className="space-y-4 max-w-md mx-auto pb-10">
      <h1 className="text-lg font-bold">Edit Profile</h1>

      <div className="xp-card p-5 flex flex-col gap-4">
        {/* Profile picture */}
        <div className="flex flex-col items-center gap-2">
          <img
            src={avatarSrc || profilePic}
            alt="Profile"
            className="w-20 h-20 rounded-full border-2 border-[#aca899] object-cover bg-white"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            className="btn-xp text-xs"
            onClick={() => fileRef.current?.click()}
          >
            Change Picture
          </button>
        </div>

        {error && (
          <div className="text-xs text-red-600 font-semibold bg-red-50 p-2 border border-red-200 rounded">
            {error}
          </div>
        )}

        {/* Username */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
          />
        </div>

        {/* Bio */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold">Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell us about yourself..."
            rows={3}
            className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm resize-none focus:outline-none focus:border-xp-blue"
          />
        </div>

        {/* Private profile */}
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex flex-col">
            <span className="text-xs font-semibold">Private Profile</span>
            <span className="text-[11px] text-xp-muted text-left">
              Only friends can see your outfits
            </span>
          </div>
          <button
            onClick={() => setIsPrivate((p) => !p)}
            className={`relative w-10 h-5 rounded-full transition-colors ${
              isPrivate ? "bg-xp-blue" : "bg-[#aca899]"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                isPrivate ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>

        {/* Dark Mode toggle */}
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex flex-col">
            <span className="text-xs font-semibold">Dark Mode</span>
            <span className="text-[11px] text-xp-muted text-left">
              Switch between light and dark themes
            </span>
          </div>
          <button
            onClick={toggleTheme}
            className={`relative w-10 h-5 rounded-full transition-colors ${
              isDark ? "bg-xp-blue" : "bg-[#aca899]"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                isDark ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>

        {/* Show Hints toggle */}
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex flex-col">
            <span className="text-xs font-semibold">Show Hints</span>
            <span className="text-[11px] text-xp-muted text-left">
              Display contextual tips throughout the app
            </span>
          </div>
          <button
            onClick={toggleHints}
            className={`relative w-10 h-5 rounded-full transition-colors ${
              hintsEnabled ? "bg-xp-blue" : "bg-[#aca899]"
            }`}
            aria-pressed={hintsEnabled}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                hintsEnabled ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>

        {/* Save */}
        <div className="flex items-center gap-3">
          <button
            className="btn-xp-green disabled:opacity-50"
            onClick={handleSave}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? "Saving..." : "Save Changes"}
          </button>
          {saved && (
            <span className="text-xs text-green-600 font-bold">Saved ✓</span>
          )}
        </div>

        {/* Logout */}
        <div className="border-t border-[#aca899] pt-4 mt-2">
          <button
            className="btn-xp text-xs w-full"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Log Out
          </button>
        </div>

        <a
          href="https://github.com/carlgombert/WardrobeOrganizer"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-xp-muted hover:text-xp-blue hover:underline flex items-center justify-center gap-1"
        >
          <img src={githubIcon} className="w-4 h-4" />
          View Source on GitHub
        </a>
      </div>

      {/* ── Crop Modal ── */}
      {cropSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="xp-window w-full max-w-sm flex flex-col">
            <div className="xp-titlebar">
              <span className="text-sm">🖼️</span>
              <span>Crop Profile Picture</span>
            </div>
            <div className="xp-body flex flex-col gap-3">
              <div className="relative w-full" style={{ height: 260 }}>
                <Cropper
                  image={cropSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold shrink-0">Zoom</label>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1"
                />
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  className="btn-xp px-4"
                  onClick={() => setCropSrc(null)}
                >
                  Cancel
                </button>
                <button className="btn-xp-green px-4" onClick={handleCropSave}>
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
