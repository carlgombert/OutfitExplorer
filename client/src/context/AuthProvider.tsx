import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './AuthContextDefinition'
import {
    loginUser,
    registerUser,
    clearAuth,
    getStoredToken,
    getStoredUsername,
    setAuthFailureHandler,
    fetchUserProfile,
} from '../api/auth'
import { getSocket, disconnectSocket } from '../api/socket'

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(getStoredToken)
    const [username, setUsername] = useState<string | null>(getStoredUsername)

    // Register global logout handler for 401/404 errors
    useEffect(() => {
        setAuthFailureHandler(logout)
    }, [])

    // Verify session on mount (catches deleted accounts)
    useEffect(() => {
        if (token) {
            getSocket();
            fetchUserProfile().catch(err => {
                console.warn('Session validation failed:', err.message)
                // apiFetch handles the actual logout call if it was a 401/404
            })
        }
    }, [token])

    async function login(email: string, password: string) {
        const data = await loginUser(email, password)
        localStorage.setItem('token', data.token)
        localStorage.setItem('username', data.username)
        localStorage.setItem('email', email)
        setToken(data.token)
        setUsername(data.username)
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
        disconnectSocket()
        clearAuth()
        setToken(null)
        setUsername(null)
    }

    return (
        <AuthContext.Provider value={{ token, username, setUsername, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    )
}
