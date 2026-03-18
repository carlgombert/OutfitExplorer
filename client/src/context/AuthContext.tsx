import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import {
  loginUser,
  registerUser,
  clearAuth,
  getStoredToken,
  getStoredUsername,
} from '../api/auth'

interface AuthContextType {
  token: string | null
  username: string | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, username: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  // Initialize from localStorage so state survives page refresh
  const [token, setToken] = useState<string | null>(getStoredToken)
  const [username, setUsername] = useState<string | null>(getStoredUsername)

  async function login(email: string, password: string) {
    const data = await loginUser(email, password)
    localStorage.setItem('token', data.token)
    localStorage.setItem('email', email)
    setToken(data.token)
    // Optionally: decode JWT or call GET /me to get username
  }

  async function register(email: string, password: string, usernameValue: string) {
    const data = await registerUser(email, password, usernameValue)
    localStorage.setItem('token', data.token)
    localStorage.setItem('username', usernameValue)
    localStorage.setItem('email', email)
    setToken(data.token)
    setUsername(usernameValue)
  }

  function logout() {
    clearAuth()
    setToken(null)
    setUsername(null)
  }

  return (
    <AuthContext.Provider value={{ token, username, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
