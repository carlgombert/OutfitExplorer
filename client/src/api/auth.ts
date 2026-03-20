// Use relative path '/api' in production (served from same origin), 
// but use full URL in development (Vite dev server)
const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:3000/api'

export interface AuthResponse {
    token: string
    username: string
}

export async function loginUser(
    email: string,
    password: string,
): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
    })
    if (!res.ok) throw new Error('Invalid credentials')
    return res.json()
}

export async function registerUser(
    email: string,
    password: string,
    username: string,
): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/users/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, username }),
    })
    if (!res.ok) throw new Error('Registration failed')
    return res.json()
}

export interface UserProfile {
    id: string
    username: string
    email: string
    bio?: string
    avatar_data?: string
    is_private: boolean
    created_at: string
}

/** Fetches current user profile. */
export async function fetchUserProfile(): Promise<UserProfile> {
    const res = await fetch(`${API_BASE}/users/me`, {
        headers: authHeaders(),
    })
    if (!res.ok) throw new Error('Failed to fetch profile')
    return res.json()
}

/** Updates current user profile. */
export async function updateUserProfile(data: Partial<UserProfile>): Promise<UserProfile> {
    const res = await fetch(`${API_BASE}/users/edit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
        },
        body: JSON.stringify(data),
    })
    if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to update profile')
    }
    return res.json()
}

/** Fetches a user profile by username. */
export async function fetchUserByUsername(username: string): Promise<UserProfile> {
    const res = await fetch(`${API_BASE}/users/username/${username}`, {
        headers: authHeaders(),
    })
    if (!res.ok) throw new Error('User not found')
    return res.json()
}

export function authHeaders(): HeadersInit {
    const token = localStorage.getItem('token')
    return token ? { Authorization: `Bearer ${token}` } : {}
}

export function getStoredToken(): string | null {
    const token = localStorage.getItem('token')
    if (token === 'undefined') return null
    return token
}

export function getStoredUsername(): string | null {
    return localStorage.getItem('username')
}

export function clearAuth(): void {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    localStorage.removeItem('email')
    // Remove legacy mock auth key if present
    localStorage.removeItem('loggedIn')
}
