import { useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './AuthContextDefinition'
import {
    loginUser,
    registerUser,
    clearAuth,
    getStoredToken,
    getStoredUsername,
} from '../api/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(getStoredToken)
    const [username, setUsername] = useState<string | null>(getStoredUsername)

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
