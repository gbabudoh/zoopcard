"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowLeft,
  Check,
  Globe,
  Lock,
  Users,
  Shield,
  Bell,
  Palette,
  User,
  LogOut,
  Loader2,
} from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import type { CardType } from "@/types";

type SettingsTab = "account" | "privacy" | "notifications" | "appearance";

const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
  { id: "account", label: "Account", icon: User },
  { id: "privacy", label: "Privacy & Cards", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "appearance", label: "Appearance", icon: Palette },
];

const defaultCardOptions: {
  value: CardType;
  label: string;
  desc: string;
  icon: typeof Globe;
}[] = [
  { value: "OPEN", label: "Open Zoop", desc: "Anyone can reply to your rail", icon: Globe },
  { value: "CIRCLE", label: "Circle Zoop", desc: "Only your followers can reply", icon: Users },
  { value: "CLOSED", label: "Closed Zoop", desc: "You approve every reply", icon: Lock },
];

function SettingSwitch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-text-primary">{label}</p>
        <p className="text-xs text-muted mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
          checked ? "bg-accent border-accent" : "bg-subtle border-border"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
            checked ? "translate-x-6 bg-white" : "translate-x-1 bg-text-muted"
          }`}
        />
      </button>
    </div>
  );
}

export default function SettingsView() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTab>("account");

  // Account state loaded from live PostgreSQL
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  // Privacy & Card defaults
  const [defaultCardType, setDefaultCardType] = useState<CardType>("OPEN");
  const [dmPolicy, setDmPolicy] = useState<"MUTUALS" | "FOLLOWING" | "EVERYONE">("MUTUALS");
  const [savingDmPolicy, setSavingDmPolicy] = useState(false);
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [approveClosedReplies, setApproveClosedReplies] = useState(true);
  const [allowCircleRezoop, setAllowCircleRezoop] = useState(false);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [hideViewCounts, setHideViewCounts] = useState(false);

  // Notifications
  const [notifyRequests, setNotifyRequests] = useState(true);
  const [notifyMentions, setNotifyMentions] = useState(true);
  const [notifyLikes, setNotifyLikes] = useState(true);
  const [notifyFollows, setNotifyFollows] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  // Appearance
  const [compactDensity, setCompactDensity] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Danger zone confirm
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.profile) {
          setDisplayName(data.profile.displayName ?? "");
          if (
            data.profile.dmPolicy === "MUTUALS" ||
            data.profile.dmPolicy === "FOLLOWING" ||
            data.profile.dmPolicy === "EVERYONE"
          ) {
            setDmPolicy(data.profile.dmPolicy);
          }
          if (typeof data.profile.showOnlineStatus === "boolean") {
            setShowOnlineStatus(data.profile.showOnlineStatus);
          }
          setUsername(data.profile.username ?? "");
          setEmail(data.profile.email ?? "");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (savingAccount) return;
    setSavingAccount(true);
    setAccountError(null);
    setSavedNotice(false);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, username }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(payload?.error ?? "Could not save changes.");
      }
      if (payload?.profile) {
        setDisplayName(payload.profile.displayName);
        setUsername(payload.profile.username);
      }
      setSavedNotice(true);
      router.refresh();
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setAccountError((err as Error).message);
    } finally {
      setSavingAccount(false);
    }
  }

  return (
    <div className="pb-20 lg:pb-6">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="px-4 h-14 flex items-center gap-4">
          <Link
            href="/"
            aria-label="Back to home"
            className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-text-primary">Settings</h1>
          </div>
        </div>

        {/* Section Tabs */}
        <nav aria-label="Settings sections" className="flex items-center px-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-fit px-3 py-3 text-sm whitespace-nowrap border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  isActive
                    ? "font-bold text-text-primary border-accent"
                    : "font-medium text-muted border-transparent hover:text-text-primary"
                }`}
              >
                <tab.icon className={`w-3.5 h-3.5 ${isActive ? "text-accent" : ""}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <div className="p-4 space-y-4">
        {/* ACCOUNT TAB */}
        {activeTab === "account" && (
          <>
            <form
              onSubmit={handleSaveAccount}
              className="bg-card border border-border rounded-2xl p-4 space-y-4"
            >
              <div>
                <h2 className="text-sm font-bold text-text-primary">Account information</h2>
                <p className="text-xs text-muted mt-0.5">
                  Update your display name and public @handle.
                </p>
              </div>

              {loadingProfile ? (
                <div className="py-4 flex items-center gap-2 text-xs text-muted">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading account details...
                </div>
              ) : (
                <>
                  {accountError && (
                    <p className="text-xs font-medium text-badge-closed-text">{accountError}</p>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        maxLength={50}
                        required
                        className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        maxLength={30}
                        required
                        className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">
                      Verified Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      readOnly
                      className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-muted cursor-not-allowed"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {savedNotice ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-badge-open-text">
                        <Check className="w-3.5 h-3.5" />
                        Changes saved
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={savingAccount}
                      className="px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {savingAccount ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </>
              )}
            </form>

            {/* Session & Account Actions */}
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-text-primary">Sign out</p>
                  <p className="text-xs text-muted">
                    End your current session on this browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/welcome" })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>

              <div className="border-t border-border pt-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-badge-closed-text">
                    Deactivate account
                  </p>
                  <p className="text-xs text-muted">
                    Temporarily hide your profile, zoop, and card-rails.
                  </p>
                </div>
                {confirmDeactivate ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeactivate(false)}
                      className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeactivate(false)}
                      className="px-3 py-1.5 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold cursor-pointer"
                    >
                      Confirm
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeactivate(true)}
                    className="px-3.5 py-1.5 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Deactivate
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* PRIVACY & CARDS TAB */}
        {activeTab === "privacy" && (
          <>
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-text-primary">Default card type</h2>
                <p className="text-xs text-muted mt-0.5">
                  Choose which card type is pre-selected when you compose a new zoop.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-2.5">
                {defaultCardOptions.map((opt) => {
                  const selected = defaultCardType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDefaultCardType(opt.value)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? "bg-accent-tint border-accent"
                          : "bg-subtle border-border hover:border-text-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <opt.icon
                          className={`w-4 h-4 ${selected ? "text-accent" : "text-muted"}`}
                        />
                        <span className="text-xs font-bold text-text-primary">{opt.label}</span>
                      </div>
                      <p className="text-[11px] text-muted leading-snug">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-text-primary">Direct Message privacy</h2>
                <p className="text-xs text-muted mt-0.5">
                  Control who can message your primary Inbox directly. Others go to Message Requests.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      value: "MUTUALS",
                      label: "Mutuals only",
                      desc: "Only people who follow you and you follow back",
                    },
                    {
                      value: "FOLLOWING",
                      label: "People you follow",
                      desc: "Anyone you follow can message you directly",
                    },
                    {
                      value: "EVERYONE",
                      label: "Everyone",
                      desc: "Open inbox (safety filter still protects you)",
                    },
                  ] as const
                ).map((opt) => {
                  const selected = dmPolicy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={savingDmPolicy}
                      onClick={async () => {
                        setDmPolicy(opt.value);
                        setSavingDmPolicy(true);
                        try {
                          await fetch("/api/profile", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ dmPolicy: opt.value }),
                          });
                        } finally {
                          setSavingDmPolicy(false);
                        }
                      }}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? "bg-accent-tint border-accent"
                          : "bg-subtle border-border hover:border-text-muted/50"
                      }`}
                    >
                      <p className="text-xs font-bold text-text-primary">{opt.label}</p>
                      <p className="text-[11px] text-muted leading-snug mt-0.5">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl px-4 divide-y divide-border">
              <SettingSwitch
                label="Show my online status"
                description="Let others see a green indicator when you are active on zoopcard."
                checked={showOnlineStatus}
                onChange={async (next) => {
                  setShowOnlineStatus(next);
                  await fetch("/api/profile", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ showOnlineStatus: next }),
                  }).catch(() => {});
                }}
              />
              <SettingSwitch
                label="Require approval for Closed Card replies"
                description="Hold new replies in your Notifications tab until you approve them."
                checked={approveClosedReplies}
                onChange={setApproveClosedReplies}
              />
              <SettingSwitch
                label="Allow Circle members to re-zoop"
                description="Let followers inside a Circle share your zoop to their own rail."
                checked={allowCircleRezoop}
                onChange={setAllowCircleRezoop}
              />
              <SettingSwitch
                label="Private account"
                description="Require manual approval before new people can follow you."
                checked={privateAccount}
                onChange={setPrivateAccount}
              />
              <SettingSwitch
                label="Hide view counts"
                description="Keep impression counts hidden on your own zoop."
                checked={hideViewCounts}
                onChange={setHideViewCounts}
              />
            </div>
          </>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === "notifications" && (
          <div className="bg-card border border-border rounded-2xl px-4 divide-y divide-border">
            <SettingSwitch
              label="Closed Card approval requests"
              description="Notify me immediately when someone requests to reply to a Closed Card."
              checked={notifyRequests}
              onChange={setNotifyRequests}
            />
            <SettingSwitch
              label="Mentions & replies"
              description="Notify me when someone mentions my handle or adds a card to my rail."
              checked={notifyMentions}
              onChange={setNotifyMentions}
            />
            <SettingSwitch
              label="Likes & re-zoop"
              description="Notify me when people like or re-zoop my posts."
              checked={notifyLikes}
              onChange={setNotifyLikes}
            />
            <SettingSwitch
              label="New followers"
              description="Notify me when someone starts following my profile."
              checked={notifyFollows}
              onChange={setNotifyFollows}
            />
            <SettingSwitch
              label="Weekly community digest"
              description="Receive a calm Sunday summary of top Circle discussions."
              checked={weeklyDigest}
              onChange={setWeeklyDigest}
            />
          </div>
        )}

        {/* APPEARANCE TAB */}
        {activeTab === "appearance" && (
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-text-primary">Theme</h2>
                <p className="text-xs text-muted mt-0.5">
                  Switch between Warm Alabaster (Light), Warm Charcoal (Dark), or match your system.
                </p>
              </div>
              <div className="max-w-xs">
                <ThemeToggle variant="segmented" />
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-text-primary">Direct Message privacy</h2>
                <p className="text-xs text-muted mt-0.5">
                  Control who can message your primary Inbox directly. Others go to Message Requests.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      value: "MUTUALS",
                      label: "Mutuals only",
                      desc: "Only people who follow you and you follow back",
                    },
                    {
                      value: "FOLLOWING",
                      label: "People you follow",
                      desc: "Anyone you follow can message you directly",
                    },
                    {
                      value: "EVERYONE",
                      label: "Everyone",
                      desc: "Open inbox (safety filter still protects you)",
                    },
                  ] as const
                ).map((opt) => {
                  const selected = dmPolicy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={savingDmPolicy}
                      onClick={async () => {
                        setDmPolicy(opt.value);
                        setSavingDmPolicy(true);
                        try {
                          await fetch("/api/profile", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ dmPolicy: opt.value }),
                          });
                        } finally {
                          setSavingDmPolicy(false);
                        }
                      }}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? "bg-accent-tint border-accent"
                          : "bg-subtle border-border hover:border-text-muted/50"
                      }`}
                    >
                      <p className="text-xs font-bold text-text-primary">{opt.label}</p>
                      <p className="text-[11px] text-muted leading-snug mt-0.5">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl px-4 divide-y divide-border">
              <SettingSwitch
                label="Compact feed density"
                description="Tighten card padding to fit more zoop on screen at once."
                checked={compactDensity}
                onChange={setCompactDensity}
              />
              <SettingSwitch
                label="Reduce motion"
                description="Minimize transitions and hover animations across the interface."
                checked={reduceMotion}
                onChange={setReduceMotion}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
