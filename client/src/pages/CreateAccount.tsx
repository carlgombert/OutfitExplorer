import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function CreateAccount() {
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !username.trim() || !password || !confirm) {
      setError('Please fill in all fields.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await register(email.trim(), password, username.trim())
      navigate('/')
    } catch {
      setError('Could not create account. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#3a6ea5] p-4">
      <div className="xp-window w-full max-w-sm">
        <div className="xp-titlebar">
          <span className="text-sm">📝</span>
          <span>Create Account — OutfitExplorer</span>
        </div>
        <div className="xp-body">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError('') }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError('') }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError('') }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold">Confirm Password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => { setConfirm(e.target.value); setError('') }}
                className="px-3 py-1.5 text-sm border border-[#7f9db9] bg-white rounded-sm focus:outline-none focus:border-xp-blue"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

            <button type="submit" className="btn-xp-green" disabled={loading}>
              {loading ? 'Creating account…' : 'Create Account'}
            </button>

            <p className="text-xs text-center text-xp-muted">
              Already have an account?{' '}
              <Link to="/login" className="text-xp-blue font-semibold hover:underline">
                Log in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}
