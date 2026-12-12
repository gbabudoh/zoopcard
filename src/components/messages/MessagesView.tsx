"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquarePlus,
  Search,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";

interface ChatUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  verified: boolean;
  isOnline?: boolean;
  youFollow?: boolean;
  followsYou?: boolean;
  isMutual?: boolean;
}

interface ConversationSummary {
  id: string;
  status: "ACTIVE" | "REQUEST" | "DECLINED";
  initiatorId: string;
  requestDirection: "incoming" | "outgoing" | null;
  lastMessageAt: string;
  lastMessagePreview: string;
  unread: boolean;
  blockedByMe: boolean;
  blockedByOther: boolean;
  otherUser: ChatUser;
}

interface ThreadMessage {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
  isMine: boolean;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return "now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

export default function MessagesView() {
  const searchParams = useSearchParams();
  const withUserId = searchParams.get("with");
  const initialConvId = searchParams.get("c");

  const [tab, setTab] = useState<"inbox" | "requests">("inbox");
  const [search, setSearch] = useState("");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(initialConvId);
  const [activeConv, setActiveConv] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState("");
  const [peopleResults, setPeopleResults] = useState<ChatUser[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(false);
  const [pickedRecipient, setPickedRecipient] = useState<ChatUser | null>(null);
  const [modalMessage, setModalMessage] = useState("");
  const [modalSending, setModalSending] = useState(false);
  const [newChatError, setNewChatError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/messages");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.conversations)) {
        setConversations(data.conversations);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadThread = useCallback(async (convId: string) => {
    try {
      const res = await fetch(`/api/messages/${encodeURIComponent(convId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.conversation) {
        setActiveConv(data.conversation);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unread: false } : c))
        );
        window.dispatchEvent(new Event("zoopcard-messages-change"));
      }
    } finally {
      setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // Live 4-second background polling while tab is visible
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void loadConversations();
      if (selectedId) {
        void loadThread(selectedId);
      }
    }, 4000);
    return () => clearInterval(id);
  }, [selectedId, loadConversations, loadThread]);

  // Auto-open or start conversation when ?with=userId is passed
  useEffect(() => {
    if (!withUserId) return;
    let cancelled = false;
    fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: withUserId }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.conversationId) return;
        setSelectedId(data.conversationId);
        if (data.status === "REQUEST") setTab("requests");
        void loadConversations();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [withUserId, loadConversations]);

  useEffect(() => {
    if (!selectedId) return;
    void loadThread(selectedId);
  }, [selectedId, loadThread]);

  function selectConversation(convId: string | null) {
    setSendError(null);
    setSelectedId(convId);
    if (!convId) {
      setActiveConv(null);
      setMessages([]);
      setLoadingThread(false);
    } else {
      setLoadingThread(true);
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Load people to start a new chat
  useEffect(() => {
    if (!newChatOpen) return;
    let cancelled = false;
    const endpoint = peopleQuery.trim()
      ? `/api/search?q=${encodeURIComponent(peopleQuery.trim())}`
      : "/api/explore";
    fetch(endpoint)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data.people)
          ? data.people
          : Array.isArray(data.creators)
          ? data.creators
          : [];
        setPeopleResults(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingPeople(false);
      });
    return () => {
      cancelled = true;
    };
  }, [newChatOpen, peopleQuery]);

  function openNewChat() {
    setPickedRecipient(null);
    setModalMessage("");
    setNewChatError(null);
    setLoadingPeople(true);
    setNewChatOpen(true);
  }

  async function startChatWith(targetUserId: string, initialText?: string) {
    setModalSending(true);
    setNewChatError(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId,
          ...(initialText?.trim() ? { content: initialText.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNewChatError(data?.error ?? "Could not start message. Please try again.");
        return;
      }
      if (data?.conversationId) {
        setNewChatOpen(false);
        setPickedRecipient(null);
        setModalMessage("");
        selectConversation(data.conversationId);
        if (data.status === "REQUEST") setTab("requests");
        await loadConversations();
      }
    } finally {
      setModalSending(false);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !draft.trim() || sending) return;
    setSending(true);
    setSendError(null);

    try {
      const res = await fetch(`/api/messages/${encodeURIComponent(selectedId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: draft.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSendError(data?.error ?? "Could not send message.");
        return;
      }
      if (data?.message) {
        setMessages((prev) => [...prev, data.message]);
        setDraft("");
        await loadConversations();
      }
    } finally {
      setSending(false);
    }
  }

  async function handleAction(action: "accept" | "decline" | "block" | "unblock") {
    if (!selectedId) return;
    const res = await fetch(`/api/messages/${encodeURIComponent(selectedId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return;

    if (action === "decline") {
      selectConversation(null);
      await loadConversations();
      window.dispatchEvent(new Event("zoopcard-messages-change"));
      return;
    }
    if (action === "accept") {
      setTab("inbox");
    }
    await Promise.all([loadThread(selectedId), loadConversations()]);
    window.dispatchEvent(new Event("zoopcard-messages-change"));
  }

  const inboxItems = useMemo(
    () =>
      conversations.filter(
        (c) => c.status === "ACTIVE" || (c.status === "REQUEST" && c.requestDirection === "outgoing")
      ),
    [conversations]
  );

  const requestItems = useMemo(
    () =>
      conversations.filter(
        (c) => c.status === "REQUEST" && c.requestDirection === "incoming"
      ),
    [conversations]
  );

  const visibleList = useMemo(() => {
    const base = tab === "inbox" ? inboxItems : requestItems;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.otherUser.displayName.toLowerCase().includes(q) ||
        c.otherUser.username.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [tab, inboxItems, requestItems, search]);

  return (
    <div className="fixed inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] z-30 lg:static lg:pt-0 lg:z-auto flex flex-col md:flex-row lg:h-dvh bg-canvas overflow-hidden">
      {/* Left Conversation List */}
      <section
        aria-label="Conversations"
        className={`${
          selectedId ? "hidden md:flex" : "flex"
        } flex-col w-full md:w-80 border-r border-border bg-card h-full min-h-0`}
      >
        <div className="px-4 h-14 border-b border-border flex items-center justify-between gap-2 shrink-0">
          <h1 className="text-lg font-bold tracking-tight text-text-primary">Messages</h1>
          <button
            type="button"
            onClick={openNewChat}
            aria-label="New message"
            title="New message"
            className="p-2 rounded-full bg-subtle border border-border text-text-primary hover:border-accent hover:text-accent transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4" />
          </button>
        </div>

        {/* Inbox vs Requests tabs */}
        <div className="flex border-b border-border shrink-0">
          <button
            type="button"
            onClick={() => setTab("inbox")}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === "inbox"
                ? "border-accent text-text-primary"
                : "border-transparent text-muted hover:text-text-primary"
            }`}
          >
            Inbox
          </button>
          <button
            type="button"
            onClick={() => setTab("requests")}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === "requests"
                ? "border-accent text-text-primary"
                : "border-transparent text-muted hover:text-text-primary"
            }`}
          >
            <span>Requests</span>
            {requestItems.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-accent-tint text-accent">
                {requestItems.length}
              </span>
            )}
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-border shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search messages"
              aria-label="Search messages"
              className="w-full pl-8.5 pr-3 py-1.5 rounded-full bg-subtle border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {loadingList ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-muted">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading chats...
            </div>
          ) : visibleList.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto text-text-muted">
                <Mail className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold text-text-primary">
                {tab === "requests" ? "No message requests" : "No messages yet"}
              </p>
              <p className="text-xs text-muted">
                {tab === "requests"
                  ? "Requests from non-followers appear here safely."
                  : "Start a private conversation with someone you follow."}
              </p>
              {tab === "inbox" && (
                <button
                  type="button"
                  onClick={openNewChat}
                  className="mt-2 px-4 py-1.5 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  New Message
                </button>
              )}
            </div>
          ) : (
            visibleList.map((conv) => {
              const isSelected = conv.id === selectedId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`w-full px-4 py-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                    isSelected ? "bg-accent-tint/50" : "hover:bg-subtle/60"
                  }`}
                >
                  <div className="relative w-10 h-10 shrink-0">
                    <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-sm">
                      {conv.otherUser.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={conv.otherUser.avatar}
                          alt={conv.otherUser.displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        conv.otherUser.displayName.charAt(0).toUpperCase()
                      )}
                    </div>
                    {conv.otherUser.isOnline && (
                      <span
                        title="Online"
                        aria-label="Online"
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-sm font-bold text-text-primary truncate">
                          {conv.otherUser.displayName}
                        </span>
                        {conv.otherUser.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] text-muted shrink-0">
                        {formatShortTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-xs text-muted truncate">
                        {conv.lastMessagePreview || `@${conv.otherUser.username}`}
                      </p>
                      {conv.unread && (
                        <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right Active Thread */}
      <section
        aria-label="Active conversation"
        className={`${
          selectedId ? "flex" : "hidden md:flex"
        } flex-col flex-1 min-w-0 min-h-0 bg-canvas h-full`}
      >
        {!selectedId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-subtle border border-border flex items-center justify-center mb-3 text-accent">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-text-primary">Safer Direct Messages</h2>
            <p className="text-xs text-muted mt-1 max-w-xs leading-relaxed">
              Messages from people outside your circle go to Requests first — with built-in spam and safety protection.
            </p>
            <button
              type="button"
              onClick={openNewChat}
              className="mt-4 px-5 py-2 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              New Message
            </button>
          </div>
        ) : loadingThread && !activeConv ? (
          <div className="flex-1 flex items-center justify-center gap-2 text-xs text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading messages...
          </div>
        ) : activeConv ? (
          <>
            {/* Chat Header */}
            <header className="px-4 h-14 bg-card border-b border-border flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => selectConversation(null)}
                  aria-label="Back to messages"
                  className="md:hidden p-1.5 -ml-1.5 rounded-full text-text-primary hover:bg-subtle cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <Link
                  href={`/u/${activeConv.otherUser.username}`}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <div className="relative w-9 h-9 shrink-0">
                    <div className="w-9 h-9 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-xs">
                      {activeConv.otherUser.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={activeConv.otherUser.avatar}
                          alt={activeConv.otherUser.displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        activeConv.otherUser.displayName.charAt(0).toUpperCase()
                      )}
                    </div>
                    {activeConv.otherUser.isOnline && (
                      <span
                        title="Online"
                        aria-label="Online"
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-text-primary truncate hover:underline">
                        {activeConv.otherUser.displayName}
                      </span>
                      {activeConv.otherUser.isMutual ? (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-badge-open-bg text-badge-open-text">
                          Mutual
                        </span>
                      ) : activeConv.otherUser.followsYou ? (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-subtle border border-border text-muted">
                          Follows you
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted truncate">
                      @{activeConv.otherUser.username}
                      {activeConv.otherUser.isOnline && (
                        <span className="ml-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                          · Online
                        </span>
                      )}
                    </p>
                  </div>
                </Link>
              </div>

              <button
                type="button"
                onClick={() =>
                  void handleAction(activeConv.blockedByMe ? "unblock" : "block")
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  activeConv.blockedByMe
                    ? "bg-badge-closed-bg text-badge-closed-text border-transparent"
                    : "bg-subtle text-muted border-border hover:text-text-primary"
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                {activeConv.blockedByMe ? "Unblock" : "Block"}
              </button>
            </header>

            {/* Incoming Request Banner */}
            {activeConv.status === "REQUEST" && activeConv.requestDirection === "incoming" && (
              <div className="px-4 py-3 bg-accent-tint/50 border-b border-border flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-text-primary">
                  <strong>{activeConv.otherUser.displayName}</strong> wants to message you. They won&apos;t know you read this until you accept.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAction("accept")}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAction("decline")}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold hover:opacity-90 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            )}

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-muted py-10">
                  Say hello to {activeConv.otherUser.displayName}.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.isMine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                        m.isMine
                          ? "bg-accent text-white rounded-br-sm"
                          : "bg-card border border-border text-text-primary rounded-bl-sm"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      <p
                        className={`text-[10px] mt-1 text-right ${
                          m.isMine ? "text-white/75" : "text-muted"
                        }`}
                      >
                        {formatShortTime(m.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply Composer */}
            <div className="p-3 bg-card border-t border-border shrink-0">
              {sendError && (
                <p className="mb-2 text-xs text-badge-closed-text">{sendError}</p>
              )}
              {activeConv.blockedByMe || activeConv.blockedByOther ? (
                <p className="text-xs text-muted text-center py-2">
                  {activeConv.blockedByMe
                    ? "You blocked this conversation. Unblock to reply."
                    : "You cannot reply to this conversation."}
                </p>
              ) : (
                <form onSubmit={handleSend} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (sendError) setSendError(null);
                    }}
                    maxLength={1000}
                    placeholder="Write a message..."
                    className="flex-1 min-w-0 px-4 py-2 rounded-full bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label="Send message"
                    className="w-9 h-9 rounded-full bg-accent hover:bg-accent-hover disabled:bg-subtle disabled:text-text-muted text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
              )}
            </div>
          </>
        ) : null}
      </section>

      {/* New Message User Picker Modal */}
      {newChatOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="New message"
          onClick={() => setNewChatOpen(false)}
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] flex items-start justify-center pt-16 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-bold text-text-primary">New Message</h2>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {pickedRecipient ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void startChatWith(pickedRecipient.id, modalMessage);
                }}
                className="p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-subtle border border-border">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs text-muted">To:</span>
                    <span className="text-xs font-bold text-text-primary truncate">
                      {pickedRecipient.displayName}
                    </span>
                    <span className="text-xs text-muted truncate">
                      @{pickedRecipient.username}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPickedRecipient(null);
                      setNewChatError(null);
                    }}
                    className="text-xs text-accent hover:underline cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>

                <textarea
                  value={modalMessage}
                  onChange={(e) => setModalMessage(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder={`Write a direct message to ${pickedRecipient.displayName}...`}
                  className="w-full resize-none rounded-xl bg-subtle border border-border p-3 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent"
                />

                {newChatError && (
                  <p className="text-xs text-badge-closed-text">{newChatError}</p>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={modalSending}
                    onClick={() => void startChatWith(pickedRecipient.id)}
                    className="text-xs font-medium text-muted hover:text-text-primary cursor-pointer"
                  >
                    Open empty chat
                  </button>
                  <button
                    type="submit"
                    disabled={!modalMessage.trim() || modalSending}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-accent hover:bg-accent-hover disabled:bg-subtle disabled:text-text-muted text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {modalSending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Send Message
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="p-3 border-b border-border">
                  <input
                    type="search"
                    value={peopleQuery}
                    onChange={(e) => {
                      setLoadingPeople(true);
                      setPeopleQuery(e.target.value);
                    }}
                    placeholder="Search people by name or @username"
                    className="w-full px-3.5 py-2 rounded-full bg-subtle border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {loadingPeople ? (
                    <div className="p-8 flex items-center justify-center gap-2 text-xs text-muted">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Searching...
                    </div>
                  ) : peopleResults.length === 0 ? (
                    <p className="p-8 text-center text-xs text-muted">No users found.</p>
                  ) : (
                    peopleResults.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => setPickedRecipient(person)}
                        className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-subtle transition-colors cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-xs shrink-0">
                          {person.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={person.avatar}
                              alt={person.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            person.displayName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-text-primary truncate">
                            {person.displayName}
                          </p>
                          <p className="text-xs text-muted truncate">@{person.username}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
