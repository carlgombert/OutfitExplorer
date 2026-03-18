import { useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Cropper from 'react-easy-crop'
import type { Area } from 'react-easy-crop'
import profilePic from '../assets/profile_picture.webp'

function getCroppedImg(imageSrc: string, crop: Area): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.src = imageSrc
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = crop.width
      canvas.height = crop.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height)
      resolve(canvas.toDataURL('image/jpeg'))
    }
  })
}

export default function EditProfile() {
  const [username, setUsername] = useState('my_username')
  const [bio, setBio] = useState('')
  const [privateProfile, setPrivateProfile] = useState(false)
  const [saved, setSaved] = useState(false)
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null)
  const navigate = useNavigate()
  const { logout } = useAuth()

  // Crop state
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedArea, setCroppedArea] = useState<Area | null>(null)

  const fileRef = useRef<HTMLInputElement>(null)

  const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedArea(croppedAreaPixels)
  }, [])

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setCropSrc(reader.result as string)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
    }
    reader.readAsDataURL(file)
    // Reset so the same file can be re-selected
    e.target.value = ''
  }

  async function handleCropSave() {
    if (!cropSrc || !croppedArea) return
    const cropped = await getCroppedImg(cropSrc, croppedArea)
    setAvatarSrc(cropped)
    setCropSrc(null)
  }

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <h1 className="text-lg font-bold">Edit Profile</h1>

      <div className="xp-card p-5 flex flex-col gap-4">
        {/* Profile picture */}
        <div className="flex flex-col items-center gap-2">
          <img
            src={avatarSrc || profilePic}
            alt="Profile"
            className="w-20 h-20 rounded-full border-2 border-[#aca899] object-cover"
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button className="btn-xp text-xs" onClick={() => fileRef.current?.click()}>
            Change Picture
          </button>
        </div>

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
            placeholder="Tell us about your style..."
            rows={3}
            className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm resize-none focus:outline-none focus:border-xp-blue"
          />
        </div>

        {/* Private profile */}
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex flex-col">
            <span className="text-xs font-semibold">Private Profile</span>
            <span className="text-[11px] text-xp-muted">Only friends can see your outfits</span>
          </div>
          <button
            onClick={() => setPrivateProfile(p => !p)}
            className={`relative w-10 h-5 rounded-full transition-colors ${
              privateProfile ? 'bg-xp-blue' : 'bg-[#aca899]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                privateProfile ? 'translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        {/* Save */}
        <div className="flex items-center gap-3">
          <button className="btn-xp-green" onClick={handleSave}>
            Save Changes
          </button>
          {saved && (
            <span className="text-xs text-xp-muted font-semibold">Saved ✓</span>
          )}
        </div>

        {/* Logout */}
        <div className="border-t border-[#aca899] pt-4 mt-2">
          <button
            className="btn-xp text-xs w-full"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            Log Out
          </button>
        </div>
      </div>

      {/* ── Crop Modal ── */}
      {cropSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="xp-window w-[90vw] max-w-md flex flex-col">
            <div className="xp-titlebar">
              <span className="text-sm">🖼️</span>
              <span>Crop Profile Picture</span>
            </div>
            <div className="xp-body flex flex-col gap-3">
              {/* Cropper area */}
              <div className="relative w-full" style={{ height: 300 }}>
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

              {/* Zoom slider */}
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

              {/* Actions */}
              <div className="flex gap-2 justify-end">
                <button className="btn-xp" onClick={() => setCropSrc(null)}>
                  Cancel
                </button>
                <button className="btn-xp-green" onClick={handleCropSave}>
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
