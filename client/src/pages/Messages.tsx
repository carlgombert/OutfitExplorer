import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import profilePic from '../assets/profile_picture.webp'
import { fetchConversations, sendMessage as apiSendMessage } from '../api/messages'
import { getSocket } from '../api/socket'
import { fetchFriends } from '../api/friendship'

interface Message {
  id: string
  from: 'me' | 'them'
  text: string
  time: string
  conversation_id?: string
}

interface Conversation {
  id: string
  username: string
  avatar_data?: string
  messages: Message[]
}

interface NewMessageEvent extends Message {
  conversation_id: string
  username: string
}

function formatLocalTime(isoString: string) {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch (e) {
    return isoString;
  }
}

export default function Messages() {
  const location = useLocation()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeUser, setActiveUser] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  const activeConvo = conversations.find((c) => c.username === activeUser)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [activeConvo?.messages])

  // Lock the Layout's xp-body container to perfectly frame the flex layout
  // and prevent the whole page from scrolling when messages exceed the viewport.
  useEffect(() => {
    const xpBody = document.querySelector('.xp-body') as HTMLElement
    if (xpBody) {
      const prevOverflow = xpBody.style.overflowY
      const prevDisplay = xpBody.style.display
      const prevFlexDir = xpBody.style.flexDirection

      xpBody.style.overflowY = 'hidden'
      xpBody.style.display = 'flex'
      xpBody.style.flexDirection = 'column'

      return () => {
        xpBody.style.overflowY = prevOverflow
        xpBody.style.display = prevDisplay
        xpBody.style.flexDirection = prevFlexDir
      }
    }
  }, [])

  useEffect(() => {
    if (location.state?.to) {
      setActiveUser(location.state.to)
    }
  }, [location.state])

  useEffect(() => {
    let unmounted = false;

    const loadData = async () => {
      try {
        const [convoData, friendsData] = await Promise.all([
          fetchConversations(),
          fetchFriends()
        ]);
        
        if (!unmounted) {
          // Merge conversations and friends
          // Friends who don't have a conversation yet will be added as empty conversations
          const merged = [...convoData];
          
          friendsData.forEach(friend => {
            const hasConvo = merged.some(c => c.username === friend.username);
            if (!hasConvo) {
              merged.push({
                id: `friend-${friend.id}`, // temp ID
                username: friend.username,
                avatar_data: friend.avatar_data,
                messages: []
              });
            }
          });

          setConversations(merged);
          setLoading(false);
        }
      } catch (e) {
        console.error("Failed to load messaging data", e);
        if (!unmounted) setLoading(false);
      }
    };

    loadData();

    // Real-time updates via Socket.IO
    const socket = getSocket();
    socket.on('new_message', (data: NewMessageEvent) => {
      setConversations(prev => {
        const existingIndex = prev.findIndex(c => c.id === data.conversation_id || c.username === data.username);
        if (existingIndex !== -1) {
          const updated = { 
            ...prev[existingIndex], 
            messages: [
              ...prev[existingIndex].messages, 
              { id: data.id, from: data.from, text: data.text, time: data.time }
            ] 
          };
          const rest = prev.filter((_, i) => i !== existingIndex);
          return [updated, ...rest];
        } else {
          // New conversation
          const newConvo: Conversation = {
            id: data.conversation_id,
            username: data.username,
            messages: [{ id: data.id, from: data.from, text: data.text, time: data.time }]
          };
          return [newConvo, ...prev];
        }
      });
    });

    // Poll every 30 seconds for background sync (fallback)
    const interval = setInterval(loadData, 30000);

    return () => {
      unmounted = true;
      socket.off('new_message');
      clearInterval(interval);
    };
  }, []);

  async function handleSend() {
    const text = draft.trim()
    if (!text || !activeUser) return

    setDraft('') // optimistic clear

    try {
      const resp = await apiSendMessage(activeUser, text);
      const newMsg: Message = {
        id: resp.id,
        from: 'me',
        text: resp.text,
        time: resp.time,
        conversation_id: resp.conversation_id
      };

      setConversations((prev) => {
        const existingIndex = prev.findIndex(c => c.username === activeUser);
        if (existingIndex !== -1) {
          const updated = {
            ...prev[existingIndex],
            messages: [...prev[existingIndex].messages, newMsg]
          };
          const rest = prev.filter((_, i) => i !== existingIndex);
          return [updated, ...rest];
        } else {
          // If a new conversation was created on the server, add it to our list
          const newConvo: Conversation = {
            id: resp.conversation_id,
            username: activeUser,
            messages: [newMsg],
          };
          return [newConvo, ...prev];
        }
      });
    } catch (e) {
      console.error("Failed to send message", e);
    }
  }

  /* ── Conversation list (no active chat) ── */
  if (!activeUser) {
    return (
      <div className="flex-1 flex flex-col min-h-0 h-full w-full">
        <h1 className="text-lg font-bold mb-4 shrink-0">Messages</h1>

        {loading ? (
          <div className="xp-card p-8 text-center text-xp-muted">
            <p className="text-sm">Loading...</p>
          </div>
        ) : conversations.length === 0 ? (
          <div className="xp-card p-8 text-center text-xp-muted">
            <p className="text-sm">No conversations yet</p>
          </div>
        ) : (
          <div className="space-y-2 flex-1 overflow-y-auto min-h-0 pr-1">
            {conversations.map((convo) => {
              const last = convo.messages[convo.messages.length - 1]
              return (
                <button
                  key={convo.id}
                  onClick={() => setActiveUser(convo.username)}
                  className="xp-card p-3 w-full text-left flex items-center gap-3 hover:bg-[#d6e7f9] transition-colors cursor-pointer"
                >
                  <img
                    src={convo.avatar_data || profilePic}
                    alt={convo.username}
                    className="w-10 h-10 rounded-full border border-[#aca899] object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold">{convo.username}</p>
                    {last ? (
                      <p className="text-xs text-xp-muted truncate">
                        {last.from === 'me' ? 'You: ' : ''}
                        {last.text}
                      </p>
                    ) : (
                      <p className="text-xs text-xp-muted italic">No messages yet</p>
                    )}
                  </div>
                  {last && (
                    <span className="text-[10px] text-xp-muted shrink-0">{formatLocalTime(last.time)}</span>
                  )}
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
    <div className="flex-1 flex flex-col min-h-0 h-full w-full">
      {/* Chat header */}
      <div className="flex items-center gap-2 pb-3 border-b border-[#aca899] shrink-0">
        <button onClick={() => setActiveUser(null)} className="btn-xp !px-2 !py-0.5 text-xs">
          ← Back
        </button>
        <img
          src={activeConvo?.avatar_data || profilePic}
          alt={activeUser}
          className="w-8 h-8 rounded-full border border-[#aca899] object-cover"
        />
        <span className="font-bold text-sm">{activeUser}</span>
      </div>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto py-3 space-y-2 min-h-0 min-w-0"
      >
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
                {formatLocalTime(msg.time)}
              </p>
            </div>
          </div>
        ))}
        {(!activeConvo || activeConvo.messages.length === 0) && (
          <p className="text-center text-xs text-xp-muted mt-4">Start of conversation</p>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSend()
        }}
        className="flex gap-2 pt-3 border-t border-[#aca899] shrink-0"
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
