// Use relative path '/api' in production (served from same origin), 
// but use full URL in development (Vite dev server)
const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:3000/api'

export interface AuthResponse {
    token: string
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

/** Returns Authorization header object for authenticated requests. */
export function authHeaders(): HeadersInit {
    const token = localStorage.getItem('token')
    return token ? { Authorization: `Bearer ${token}` } : {}
}

export function getStoredToken(): string | null {
    return localStorage.getItem('token')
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
