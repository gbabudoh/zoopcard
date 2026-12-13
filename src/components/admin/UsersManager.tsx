"use client";

import { useEffect, useState } from "react";
import {
  Search,
  CheckCircle2,
  Ban,
  RotateCcw,
  Loader2,
  X,
  Trash2,
  Mail,
  Send,
  Check,
  ExternalLink,
} from "lucide-react";

type AdminEmailTemplate = "WELCOME" | "INFORMATION" | "WARNING" | "GENERAL";

interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  bio: string | null;
  verified: boolean;
  emailVerified: string | null;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  isOnline?: boolean;
  lastActiveAt?: string | null;
  lastLoginLocation?: string | null;
  lastLoginIp?: string | null;
  showOnlineStatus?: boolean;
  securityEvents?: {
    id: string;
    eventType: string;
    ipAddress: string;
    country: string | null;
    city: string | null;
    createdAt: string;
  }[];
  createdAt: string;
  _count: { zoops: number; cards: number; followers: number };
}

const EMAIL_PRESETS: Record<
  AdminEmailTemplate,
  { label: string; subject: string; message: string }
> = {
  WELCOME: {
    label: "Welcome",
    subject: "Welcome to zoopcard!",
    message:
      "Welcome to zoopcard — a calmer space for real conversations.\n\nTry creating an Open Card for public discussion, a Circle for close followers, or a Closed Card when you want to approve every reply.",
  },
  INFORMATION: {
    label: "Information",
    subject: "Important update about your zoopcard account",
    message:
      "We're reaching out to share an important update regarding your zoopcard account and upcoming platform improvements.\n\nPlease reply or visit Settings if you have any questions.",
  },
  WARNING: {
    label: "Warning",
    subject: "Community Guidelines Warning — zoopcard",
    message:
      "Your recent activity was flagged under zoopcard's Community Guidelines.\n\nPlease review our guidelines to keep card-rails respectful and safe. Repeated violations may result in account suspension.",
  },
  GENERAL: {
    label: "General",
    subject: "Message from zoopcard Support",
    message: "",
  },
};

export default function UsersManager() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected user inspector state
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Direct email composer state
  const [emailTemplate, setEmailTemplate] = useState<AdminEmailTemplate>("WELCOME");
  const [emailSubject, setEmailSubject] = useState(EMAIL_PRESETS.WELCOME.subject);
  const [emailMessage, setEmailMessage] = useState(EMAIL_PRESETS.WELCOME.message);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSentMsg, setEmailSentMsg] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);

    fetch(`/api/admin/users?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          throw new Error(err?.error ?? "Failed to load users");
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setUsers(data.users ?? []);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, statusFilter]);

  function openAccount(user: AdminUserRow) {
    setSelectedUser(user);
    setConfirmDelete(false);
    setEmailTemplate("WELCOME");
    setEmailSubject(EMAIL_PRESETS.WELCOME.subject);
    setEmailMessage(EMAIL_PRESETS.WELCOME.message);
    setEmailSentMsg(null);
    setEmailError(null);
  }

  function applyPreset(template: AdminEmailTemplate) {
    setEmailTemplate(template);
    setEmailSubject(EMAIL_PRESETS[template].subject);
    setEmailMessage(EMAIL_PRESETS[template].message);
    setEmailSentMsg(null);
    setEmailError(null);
  }

  async function updateUser(
    userId: string,
    patch: { verified?: boolean; status?: "ACTIVE" | "SUSPENDED" }
  ) {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...patch }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(err?.error ?? "Action failed");
        return;
      }
      const { user } = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...user } : u)));
      setSelectedUser((prev) => (prev && prev.id === userId ? { ...prev, ...user } : prev));
    } catch {
      setError("Network error updating user");
    }
  }

  async function handleDeleteUser(userId: string) {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(err?.error ?? "Failed to delete account");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setSelectedUser(null);
      setConfirmDelete(false);
    } catch {
      setError("Network error deleting account");
    } finally {
      setDeleting(false);
    }
  }

  async function handleSendEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser || sendingEmail) return;
    setSendingEmail(true);
    setEmailError(null);
    setEmailSentMsg(null);

    try {
      const res = await fetch("/api/admin/users/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedUser.id,
          template: emailTemplate,
          subject: emailSubject,
          message: emailMessage,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ?? "Could not send email.");
      }
      setEmailSentMsg(`Email sent to ${selectedUser.email}`);
    } catch (err) {
      setEmailError((err as Error).message);
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Accounts &amp; Users
        </h1>
        <p className="text-sm text-muted mt-1">
          Click any account to inspect details, suspend or delete, and send direct emails.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, @username, or email..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-card border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>

        {(["ALL", "ONLINE", "ACTIVE", "SUSPENDED"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              statusFilter === st
                ? "bg-cta-dark text-cta-dark-text"
                : "bg-card border border-border text-muted hover:text-text-primary"
            }`}
          >
            {st === "ALL"
              ? "All accounts"
              : st === "ONLINE"
              ? "Online Now"
              : st === "ACTIVE"
              ? "Active"
              : "Suspended"}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading accounts...
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">No matching accounts found.</div>
        ) : (
          <div className="divide-y divide-border">
            {users.map((u) => (
              <div
                key={u.id}
                onClick={() => openAccount(u)}
                className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-subtle/50 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-text-primary">{u.displayName}</span>
                    {u.verified && <CheckCircle2 className="w-3.5 h-3.5 text-accent" />}
                    {u.isOnline && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Online
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.status === "ACTIVE"
                          ? "bg-badge-open-bg text-badge-open-text"
                          : "bg-badge-closed-bg text-badge-closed-text"
                      }`}
                    >
                      {u.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        u.emailVerified
                          ? "bg-subtle border border-border text-text-primary"
                          : "bg-badge-circle-bg text-badge-circle-text"
                      }`}
                    >
                      {u.emailVerified ? "Email verified" : "Unverified email"}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    @{u.username} · {u.email} · {u._count.zoops} {u._count.zoops === 1 ? "zoop" : "zoops"} · {u._count.followers}{" "}
                    followers
                    {u.lastLoginLocation ? ` · ${u.lastLoginLocation}` : ""}
                  </p>
                </div>

                <div
                  className="flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openAccount(u)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Open
                  </button>

                  <button
                    type="button"
                    onClick={() => updateUser(u.id, { verified: !u.verified })}
                    className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
                  >
                    {u.verified ? "Unverify" : "Verify"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateUser(u.id, {
                        status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                      })
                    }
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      u.status === "ACTIVE"
                        ? "bg-badge-closed-bg text-badge-closed-text hover:opacity-90"
                        : "bg-badge-open-bg text-badge-open-text hover:opacity-90"
                    }`}
                  >
                    {u.status === "ACTIVE" ? (
                      <>
                        <Ban className="w-3 h-3" />
                        Suspend
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account Inspector & Direct Email Modal */}
      {selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect account ${selectedUser.displayName}`}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl">
            {/* Modal Header */}
            <div className="sticky top-0 bg-card/95 backdrop-blur-md px-5 py-4 border-b border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text flex items-center justify-center font-bold text-sm shrink-0">
                  {selectedUser.displayName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-base font-bold text-text-primary truncate">
                      {selectedUser.displayName}
                    </h2>
                    {selectedUser.verified && <CheckCircle2 className="w-4 h-4 text-accent" />}
                  </div>
                  <p className="text-xs text-muted truncate">
                    @{selectedUser.username} · {selectedUser.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close inspector"
                className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-6">
              {/* Account Metadata & Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-subtle border border-border rounded-xl p-3 text-center">
                  <p className="text-lg font-bold text-text-primary">
                    {selectedUser._count.zoops}
                  </p>
                  <p className="text-[11px] text-muted">Zoop</p>
                </div>
                <div className="bg-subtle border border-border rounded-xl p-3 text-center">
                  <p className="text-lg font-bold text-text-primary">
                    {selectedUser._count.cards}
                  </p>
                  <p className="text-[11px] text-muted">Rail Cards</p>
                </div>
                <div className="bg-subtle border border-border rounded-xl p-3 text-center">
                  <p className="text-lg font-bold text-text-primary">
                    {selectedUser._count.followers}
                  </p>
                  <p className="text-[11px] text-muted">Followers</p>
                </div>
              </div>

              <div className="text-xs text-muted space-y-1">
                <p>
                  <strong className="text-text-primary">Status:</strong> {selectedUser.status} ·{" "}
                  <strong className="text-text-primary">Email:</strong>{" "}
                  {selectedUser.emailVerified ? "Verified" : "Unverified"} ·{" "}
                  <strong className="text-text-primary">Joined:</strong>{" "}
                  {new Date(selectedUser.createdAt).toUTCString()}
                </p>
                <p>
                  <strong className="text-text-primary">Presence:</strong>{" "}
                  {selectedUser.isOnline ? "Online now" : "Offline"}
                  {selectedUser.showOnlineStatus === false ? " (hidden publicly by user)" : ""} ·{" "}
                  <strong className="text-text-primary">Location:</strong>{" "}
                  {selectedUser.lastLoginLocation || "Local / Unknown"}
                  {selectedUser.lastLoginIp ? ` (${selectedUser.lastLoginIp})` : ""}
                </p>
                {selectedUser.bio && (
                  <p>
                    <strong className="text-text-primary">Bio:</strong> {selectedUser.bio}
                  </p>
                )}
              </div>

              {selectedUser.securityEvents && selectedUser.securityEvents.length > 0 && (
                <div className="bg-subtle border border-border rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold text-text-primary">Recent User Activity</p>
                  <div className="divide-y divide-border/70">
                    {selectedUser.securityEvents.map((ev) => (
                      <div key={ev.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-text-primary font-medium">{ev.eventType}</span>
                        <span className="text-muted truncate">
                          {ev.city && ev.country ? `${ev.city}, ${ev.country}` : ev.country || "Local"} ·{" "}
                          {ev.ipAddress} · {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Account Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateUser(selectedUser.id, { verified: !selectedUser.verified })
                    }
                    className="px-3.5 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 cursor-pointer"
                  >
                    {selectedUser.verified ? "Remove Verification" : "Grant Verification"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateUser(selectedUser.id, {
                        status: selectedUser.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                      })
                    }
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      selectedUser.status === "ACTIVE"
                        ? "bg-badge-closed-bg text-badge-closed-text"
                        : "bg-badge-open-bg text-badge-open-text"
                    }`}
                  >
                    {selectedUser.status === "ACTIVE" ? (
                      <>
                        <Ban className="w-3.5 h-3.5" />
                        Suspend Account
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore Account
                      </>
                    )}
                  </button>
                </div>

                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-badge-closed-text font-medium">
                      Delete permanently?
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => handleDeleteUser(selectedUser.id)}
                      className="px-3.5 py-1.5 rounded-full bg-badge-closed-text text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {deleting ? "Deleting..." : "Confirm Delete"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold hover:opacity-90 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Account
                  </button>
                )}
              </div>

              {/* Direct Email Composer */}
              <form
                onSubmit={handleSendEmail}
                className="pt-4 border-t border-border space-y-3"
              >
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-accent" />
                  <h3 className="text-sm font-bold text-text-primary">
                    Send Direct Email to {selectedUser.email}
                  </h3>
                </div>

                {/* Template Presets */}
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(EMAIL_PRESETS) as AdminEmailTemplate[]).map((key) => {
                    const active = emailTemplate === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-accent-tint border-accent text-accent"
                            : "bg-subtle border-border text-muted hover:text-text-primary"
                        }`}
                      >
                        {EMAIL_PRESETS[key].label} Email
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Subject</label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Email subject..."
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Message</label>
                  <textarea
                    value={emailMessage}
                    onChange={(e) => setEmailMessage(e.target.value)}
                    placeholder="Write your message..."
                    rows={4}
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary resize-none focus:outline-none focus:bg-card focus:border-accent"
                  />
                </div>

                {emailError && (
                  <p className="text-xs text-badge-closed-text font-medium">{emailError}</p>
                )}

                {emailSentMsg && (
                  <p className="text-xs text-badge-open-text font-medium inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    {emailSentMsg}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sendingEmail || !emailSubject.trim() || !emailMessage.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cta-dark hover:bg-cta-dark-hover disabled:opacity-50 text-cta-dark-text text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {sendingEmail ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    {sendingEmail ? "Sending..." : "Send Email"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
