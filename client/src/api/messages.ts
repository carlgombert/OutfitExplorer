import { apiFetch, authHeaders } from "./auth";

const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:3000/api'

export async function fetchConversations() {
  const res = await apiFetch(`${API_BASE}/messages`, {
    headers: authHeaders(),
  });

  if (!res.ok) {
    throw new Error("Failed to fetch conversations");
  }

  return res.json();
}

export async function sendMessage(username: string, text: string) {
  const res = await apiFetch(`${API_BASE}/messages/${username}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error("Failed to send message");
  }

  return res.json();
}
