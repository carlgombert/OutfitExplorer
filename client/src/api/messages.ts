import { apiFetch, authHeaders } from "./auth";

const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:3000/api'

export interface ChatMessage {
  id: string;
  from: "me" | "them";
  text: string;
  time: string;
  conversation_id?: string;
}

export interface Conversation {
  id: string;
  username: string;
  avatar_data?: string;
  messages: ChatMessage[];
}

export interface SendMessageResponse {
  id: string;
  conversation_id: string;
  from: "me";
  text: string;
  time: string;
}

export async function fetchConversations(): Promise<Conversation[]> {
  const res = await apiFetch(`${API_BASE}/messages`, {
    headers: authHeaders(),
  });

  if (!res.ok) {
    throw new Error("Failed to fetch conversations");
  }

  return res.json();
}

export async function sendMessage(
  username: string,
  text: string,
): Promise<SendMessageResponse> {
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
