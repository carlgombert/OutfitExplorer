import { useState } from 'react'
import profilePic from '../assets/profile_picture.webp'

interface Message {
  id: string
  from: 'me' | 'them'
  text: string
  time: string
}

interface Conversation {
  username: string
  messages: Message[]
}

const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    username: 'alex_style',
    messages: [
      { id: '1', from: 'them', text: 'Hey love your new outfit!', time: '2:30 PM' },
      { id: '2', from: 'me', text: 'Thanks! Just put it together today', time: '2:32 PM' },
      { id: '3', from: 'them', text: 'Where did you get the jacket?', time: '2:33 PM' },
    ],
  },
  {
    username: 'jordan_fits',
    messages: [
      { id: '1', from: 'them', text: 'Wanna share outfit ideas for the weekend?', time: '11:00 AM' },
      { id: '2', from: 'me', text: 'Yes! I have a few saved already', time: '11:05 AM' },
    ],
  },
  {
    username: 'sam_wardrobe',
    messages: [
      { id: '1', from: 'me', text: 'Hey, nice kicks!', time: '9:15 AM' },
    ],
  },
]

export default function Messages() {
  const [conversations, setConversations] = useState<Conversation[]>(INITIAL_CONVERSATIONS)
  const [activeUser, setActiveUser] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const activeConvo = conversations.find((c) => c.username === activeUser)

  function handleSend() {
    const text = draft.trim()
    if (!text || !activeUser) return

    const newMsg: Message = {
      id: crypto.randomUUID(),
      from: 'me',
      text,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.username === activeUser ? { ...c, messages: [...c.messages, newMsg] } : c
      )
    )
    setDraft('')
  }

  /* ── Conversation list (no active chat) ── */
  if (!activeUser) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-bold">Messages</h1>

        {conversations.length === 0 ? (
          <div className="xp-card p-8 text-center text-xp-muted">
            <p className="text-sm">No conversations yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {conversations.map((convo) => {
              const last = convo.messages[convo.messages.length - 1]
              return (
                <button
                  key={convo.username}
                  onClick={() => setActiveUser(convo.username)}
                  className="xp-card p-3 w-full text-left flex items-center gap-3 hover:bg-[#d6e7f9] transition-colors cursor-pointer"
                >
                  <img
                    src={profilePic}
                    alt={convo.username}
                    className="w-10 h-10 rounded-full border border-[#aca899] object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold">{convo.username}</p>
                    <p className="text-xs text-xp-muted truncate">
                      {last.from === 'me' ? 'You: ' : ''}
                      {last.text}
                    </p>
                  </div>
                  <span className="text-[10px] text-xp-muted shrink-0">{last.time}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  /* ── Active chat view ── */
  return (
    <div className="flex flex-col h-full" style={{ minHeight: 0 }}>
      {/* Chat header */}
      <div className="flex items-center gap-2 pb-3 border-b border-[#aca899]">
        <button onClick={() => setActiveUser(null)} className="btn-xp !px-2 !py-0.5 text-xs">
          ← Back
        </button>
        <img
          src={profilePic}
          alt={activeUser}
          className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
        />
        <span className="font-bold text-sm">{activeUser}</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2 min-h-0">
        {activeConvo?.messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.from === 'me' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[70%] rounded px-3 py-1.5 text-sm ${
                msg.from === 'me'
                  ? 'bg-[#003c74] text-white'
                  : 'xp-card'
              }`}
            >
              <p>{msg.text}</p>
              <p className={`text-[10px] mt-0.5 ${msg.from === 'me' ? 'text-blue-200' : 'text-xp-muted'}`}>
                {msg.time}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSend()
        }}
        className="flex gap-2 pt-3 border-t border-[#aca899]"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message…"
          className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
        />
        <button type="submit" disabled={!draft.trim()} className="btn-xp-green disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  )
}
