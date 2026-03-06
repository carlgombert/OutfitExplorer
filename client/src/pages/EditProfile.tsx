import { useState } from 'react'
import profilePic from '../assets/profile_picture.webp'

export default function EditProfile() {
  const [username, setUsername] = useState('my_username')
  const [bio, setBio] = useState('')
  const [saved, setSaved] = useState(false)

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
            src={profilePic}
            alt="Profile"
            className="w-20 h-20 rounded-full border-2 border-[#aca899] object-cover"
          />
          <button className="btn-xp text-xs">Change Picture</button>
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

        {/* Save */}
        <div className="flex items-center gap-3">
          <button className="btn-xp-green" onClick={handleSave}>
            Save Changes
          </button>
          {saved && (
            <span className="text-xs text-xp-muted font-semibold">Saved ✓</span>
          )}
        </div>
      </div>
    </div>
  )
}
