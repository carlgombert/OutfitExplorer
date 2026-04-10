import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import profilePic from "../assets/profile_picture.webp";
import {
  fetchConversations,
  markConversationRead,
  sendMessage as apiSendMessage,
  type ChatMessage,
  type Conversation,
} from "../api/messages";
import { getSocket } from "../api/socket";
import { fetchFriends } from "../api/friendship";
import { qk } from "../util/queryKeys";
import HintBanner from "../components/HintBanner";

interface NewMessageEvent extends ChatMessage {
  conversation_id: string;
  username: string;
}

const CONVERSATIONS_QUERY_KEY = qk.messageConversations();
const FRIENDS_QUERY_KEY = qk.friends(undefined);

function mergeConversationsWithFriends(
  conversations: Conversation[],
  friends: { id: string; username: string; avatar_data?: string }[],
) {
  const merged = [...conversations];

  friends.forEach((friend) => {
    const hasConvo = merged.some((c) => c.username === friend.username);
    if (!hasConvo) {
      merged.push({
        id: `friend-${friend.id}`,
        username: friend.username,
        avatar_data: friend.avatar_data,
        unread_count: 0,
        messages: [],
      });
    }
  });

  return merged;
}

function appendMessageToConversation(
  current: Conversation[],
  data: {
    conversation_id: string;
    username: string;
    avatar_data?: string;
    message: ChatMessage;
    bumpUnread: boolean;
  },
) {
  const existingIndex = current.findIndex(
    (c) => c.id === data.conversation_id || c.username === data.username,
  );

  if (existingIndex !== -1) {
    const existing = current[existingIndex];
    const alreadyExists = existing.messages.some(
      (m) => m.id === data.message.id,
    );
    const updated: Conversation = {
      ...existing,
      id: existing.id.startsWith("friend-")
        ? data.conversation_id
        : existing.id,
      unread_count: data.bumpUnread
        ? (existing.unread_count || 0) + 1
        : existing.unread_count || 0,
      messages: alreadyExists
        ? existing.messages
        : [...existing.messages, data.message],
    };
    const rest = current.filter((_, i) => i !== existingIndex);
    return [updated, ...rest];
  }

  return [
    {
      id: data.conversation_id,
      username: data.username,
      avatar_data: data.avatar_data,
      unread_count: data.bumpUnread ? 1 : 0,
      messages: [data.message],
    },
    ...current,
  ];
}

function formatLocalTime(isoString: string) {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch (e) {
    return isoString;
  }
}

export default function Messages() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const [activeUser, setActiveUser] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversationData = [], isLoading: conversationsLoading } =
    useQuery({
      queryKey: CONVERSATIONS_QUERY_KEY,
      queryFn: fetchConversations,
      staleTime: 5 * 1000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: 15 * 1000,
    });

  const { data: friendsData = [], isLoading: friendsLoading } = useQuery({
    queryKey: FRIENDS_QUERY_KEY,
    queryFn: () => fetchFriends(),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const conversations = useMemo(
    () => mergeConversationsWithFriends(conversationData, friendsData),
    [conversationData, friendsData],
  );

  const activeConvo = conversations.find((c) => c.username === activeUser);
  const loading = conversationsLoading || friendsLoading;

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeConvo?.messages]);

  // Lock the Layout's xp-body container to perfectly frame the flex layout
  // and prevent the whole page from scrolling when messages exceed the viewport.
  useEffect(() => {
    const xpBody = document.querySelector(".xp-body") as HTMLElement;
    if (xpBody) {
      const prevOverflow = xpBody.style.overflowY;
      const prevDisplay = xpBody.style.display;
      const prevFlexDir = xpBody.style.flexDirection;

      xpBody.style.overflowY = "hidden";
      xpBody.style.display = "flex";
      xpBody.style.flexDirection = "column";

      return () => {
        xpBody.style.overflowY = prevOverflow;
        xpBody.style.display = prevDisplay;
        xpBody.style.flexDirection = prevFlexDir;
      };
    }
  }, []);

  useEffect(() => {
    if (location.state?.to) {
      setActiveUser(location.state.to);
    }
  }, [location.state]);

  useEffect(() => {
    // Real-time updates via Socket.IO
    const socket = getSocket();
    socket.on("new_message", (data: NewMessageEvent) => {
      queryClient.setQueryData<Conversation[]>(
        CONVERSATIONS_QUERY_KEY,
        (prev = []) =>
          appendMessageToConversation(prev, {
            conversation_id: data.conversation_id,
            username: data.username,
            message: {
              id: data.id,
              from: data.from,
              text: data.text,
              time: data.time,
              read: data.from === "me" ? false : true,
            },
            bumpUnread: data.from === "them" && data.username !== activeUser,
          }),
      );
    });

    return () => {
      socket.off("new_message");
    };
  }, [activeUser, queryClient]);

  const sendMessageMutation = useMutation({
    mutationFn: ({ username, text }: { username: string; text: string }) =>
      apiSendMessage(username, text),
    onMutate: async ({ username, text }) => {
      await queryClient.cancelQueries({ queryKey: CONVERSATIONS_QUERY_KEY });
      const previousConversations =
        queryClient.getQueryData<Conversation[]>(CONVERSATIONS_QUERY_KEY) || [];
      const optimisticId = `optimistic-${Date.now()}`;

      queryClient.setQueryData<Conversation[]>(
        CONVERSATIONS_QUERY_KEY,
        appendMessageToConversation(previousConversations, {
          conversation_id:
            previousConversations.find((c) => c.username === username)?.id ||
            `optimistic-${username}`,
          username,
          message: {
            id: optimisticId,
            from: "me",
            text,
            time: new Date().toISOString(),
          },
          bumpUnread: false,
        }),
      );

      setDraft("");

      return { previousConversations, draft: text, optimisticId };
    },
    onError: (_error, _variables, context) => {
      if (!context) return;
      queryClient.setQueryData(
        CONVERSATIONS_QUERY_KEY,
        context.previousConversations,
      );
      setDraft(context.draft);
    },
    onSuccess: (resp, variables, context) => {
      queryClient.setQueryData<Conversation[]>(
        CONVERSATIONS_QUERY_KEY,
        (prev = []) =>
          prev.map((convo) => {
            if (convo.username !== variables.username) return convo;

            return {
              ...convo,
              id: resp.conversation_id,
              messages: convo.messages.map((msg) =>
                msg.id === context?.optimisticId
                  ? {
                      id: resp.id,
                      from: resp.from,
                      text: resp.text,
                      time: resp.time,
                      conversation_id: resp.conversation_id,
                    }
                  : msg,
              ),
            };
          }),
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: CONVERSATIONS_QUERY_KEY });
    },
  });

  const markReadMutation = useMutation({
    mutationFn: (conversationId: string) =>
      markConversationRead(conversationId),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: CONVERSATIONS_QUERY_KEY });
    },
  });

  useEffect(() => {
    if (!activeConvo) return;
    if (activeConvo.id.startsWith("friend-")) return;
    if (!activeConvo.unread_count) return;

    queryClient.setQueryData<Conversation[]>(
      CONVERSATIONS_QUERY_KEY,
      (prev = []) =>
        prev.map((convo) =>
          convo.id === activeConvo.id ? { ...convo, unread_count: 0 } : convo,
        ),
    );

    markReadMutation.mutate(activeConvo.id);
  }, [activeConvo, markReadMutation, queryClient]);

  async function handleSend() {
    const text = draft.trim();
    if (!text || !activeUser) return;

    sendMessageMutation.mutate({ username: activeUser, text });
  }

  /* ── Conversation list (no active chat) ── */
  if (!activeUser) {
    return (
      <div className="flex-1 flex flex-col min-h-0 h-full w-full">
        <h1 className="text-lg font-bold mb-4 shrink-0">Messages</h1>

        <HintBanner
          hintId="messages-intro"
          message="Select a friend to start or continue a conversation. New messages appear at the top."
        />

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
              const last = convo.messages[convo.messages.length - 1];
              return (
                <button
                  key={convo.id}
                  onClick={() => setActiveUser(convo.username)}
                  className="xp-card p-3 w-full text-left flex items-center gap-3 hover:bg-[#d6e7f9] dark:hover:bg-[#2a3a5c] transition-colors cursor-pointer"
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
                        {last.from === "me" ? "You: " : ""}
                        {last.text}
                      </p>
                    ) : (
                      <p className="text-xs text-xp-muted italic">
                        No messages yet
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(convo.unread_count || 0) > 0 && (
                      <span className="min-w-5 h-5 px-1 rounded-full bg-[#0b61d8] text-white text-[10px] font-bold flex items-center justify-center">
                        {convo.unread_count}
                      </span>
                    )}
                    {last && (
                      <span className="text-[10px] text-xp-muted">
                        {formatLocalTime(last.time)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* ── Active chat view ── */
  return (
    <div className="flex-1 flex flex-col min-h-0 h-full w-full">
      {/* Chat header */}
      <div className="flex items-center gap-2 pb-3 border-b border-[#aca899] dark:border-[#3a3a5c] shrink-0">
        <button
          onClick={() => setActiveUser(null)}
          className="btn-xp !px-2 !py-0.5 text-xs"
        >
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
            className={`flex ${msg.from === "me" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[70%] rounded px-3 py-1.5 text-sm ${
                msg.from === "me" ? "bg-[#003c74] text-white" : "xp-card"
              }`}
            >
              <p>{msg.text}</p>
              <p
                className={`text-[10px] mt-0.5 ${msg.from === "me" ? "text-blue-200" : "text-xp-muted"}`}
              >
                {formatLocalTime(msg.time)}
              </p>
            </div>
          </div>
        ))}
        {(!activeConvo || activeConvo.messages.length === 0) && (
          <p className="text-center text-xs text-xp-muted mt-4">
            Start of conversation
          </p>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex gap-2 pt-3 border-t border-[#aca899] dark:border-[#3a3a5c] shrink-0"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message…"
          className="flex-1 rounded border border-[#7f9db9] bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="btn-xp-green disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
