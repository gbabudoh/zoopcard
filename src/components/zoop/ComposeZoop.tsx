"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ImageIcon,
  Smile,
  Globe,
  Lock,
  Users,
  ChevronDown,
  X,
  AlertCircle,
  Loader2,
  Eye,
  Pencil,
  WandSparkles,
  SpellCheck,
  ShieldCheck,
  AlertTriangle,
  Video,
  Link2,
  Upload,
} from "lucide-react";
import type { CardType } from "@/types";
import { ACCEPT_ATTRIBUTE, MAX_ATTACHMENTS, VIDEO_TYPES } from "@/lib/media-constraints";
import { useMediaUploads } from "@/lib/useMediaUploads";
import EmojiPicker from "@/components/zoop/EmojiPicker";
import VideoEmbedCard from "@/components/zoop/VideoEmbedCard";
import { extractVideoLinksFromText, parseVideoLink, stripVideoLinksFromText } from "@/lib/video-embed";
import {
  analyzeToneWithTFJS,
  analyzeWriting,
  rewriteText,
  suggestCardAndTags,
  type ToneResult,
} from "@/lib/writing-assistant";

const cardTypeOptions: { value: CardType; label: string; icon: typeof Globe; desc: string }[] = [
  { value: "OPEN", label: "Open Zoop", icon: Globe, desc: "Anyone can reply" },
  { value: "CIRCLE", label: "Circle Zoop", icon: Users, desc: "Followers only" },
  { value: "CLOSED", label: "Closed Zoop", icon: Lock, desc: "You approve replies" },
];

function renderPreviewContent(text: string) {
  return text.split(/(\s+)/).map((part, i) => {
    if (part.startsWith("#") && part.length > 1) {
      return (
        <span key={i} className="text-accent font-medium">
          {part}
        </span>
      );
    }
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span key={i} className="text-accent font-medium">
          {part}
        </span>
      );
    }
    return part;
  });
}

export default function ComposeZoop({
  onPosted,
  userInitial,
  userAvatar,
  userName,
  userHandle,
  variant = "card",
  initialContent = "",
}: {
  onPosted?: () => void;
  userInitial?: string;
  userAvatar?: string | null;
  userName?: string;
  userHandle?: string;
  variant?: "card" | "modal";
  initialContent?: string;
}) {
  const [content, setContent] = useState(initialContent);
  const [cardType, setCardType] = useState<CardType>("OPEN");
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [showCardTypes, setShowCardTypes] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showVideoMenu, setShowVideoMenu] = useState(false);
  const [showVideoLinkBox, setShowVideoLinkBox] = useState(false);
  const [videoLinkInput, setVideoLinkInput] = useState("");
  const [videoLinkError, setVideoLinkError] = useState<string | null>(null);
  const [showAiWriter, setShowAiWriter] = useState(false);
  const [toneLoading, setToneLoading] = useState(false);
  const [toneResult, setToneResult] = useState<ToneResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copyrightConfirmed, setCopyrightConfirmed] = useState(false);
  const [mediaCredit, setMediaCredit] = useState("");
  const [resolvedInitial, setResolvedInitial] = useState(userInitial || "");
  const [resolvedAvatar, setResolvedAvatar] = useState<string | null>(userAvatar ?? null);
  const [resolvedName, setResolvedName] = useState(userName || "");
  const [resolvedHandle, setResolvedHandle] = useState(userHandle || "");

  useEffect(() => {
    if (userInitial && userAvatar !== undefined && userName && userHandle) return;
    let cancelled = false;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.profile) return;
        const name = data.profile.displayName;
        if (typeof name === "string" && name.trim()) {
          setResolvedInitial(name.trim().charAt(0).toUpperCase());
          setResolvedName(name.trim());
        }
        if (typeof data.profile.username === "string" && data.profile.username.trim()) {
          setResolvedHandle(data.profile.username.trim());
        }
        if (data.profile.avatar) {
          setResolvedAvatar(data.profile.avatar);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userInitial, userAvatar, userName, userHandle]);

  const avatarInitial = userInitial || resolvedInitial || "U";
  const avatarUrl = userAvatar ?? resolvedAvatar;
  const displayName = userName || resolvedName || "You";
  const handle = userHandle || resolvedHandle || "zooper";

  const fileInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const media = useMediaUploads();

  const writingAnalysis = useMemo(() => analyzeWriting(content), [content]);
  const writerSuggestions = useMemo(() => suggestCardAndTags(content), [content]);
  const videoEmbeds = useMemo(() => extractVideoLinksFromText(content), [content]);

  const misspelledSet = useMemo(() => {
    const s = new Set<string>();
    for (const issue of writingAnalysis.issues) {
      if (issue.kind === "spelling") s.add(issue.wrong.toLowerCase());
    }
    return s;
  }, [writingAnalysis.issues]);

  function syncBackdropScroll() {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  }

  function handleInsertEmoji(emoji: string) {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => (prev + emoji).slice(0, charLimit));
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = (content.slice(0, start) + emoji + content.slice(end)).slice(0, charLimit);
    setContent(next);
    const cursorPos = Math.min(start + emoji.length, charLimit);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  async function runToneCheck() {
    if (!content.trim() || toneLoading) return;
    setToneLoading(true);
    try {
      const result = await analyzeToneWithTFJS(content);
      setToneResult(result);
    } finally {
      setToneLoading(false);
    }
  }

  function applyFixedSpelling() {
    if (writingAnalysis.issues.length === 0) return;
    setContent(writingAnalysis.fixedText.slice(0, charLimit));
  }

  function applySingleWordFix(wrong: string, suggestion: string) {
    const escaped = wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    setContent((prev) =>
      prev.replace(new RegExp(`\\b${escaped}\\b`), suggestion).slice(0, charLimit)
    );
  }

  function appendTag(tag: string) {
    const suffix = content.trim().length > 0 ? ` #${tag}` : `#${tag}`;
    setContent((prev) => `${prev.trimEnd()}${suffix}`.slice(0, charLimit));
  }

  function handleAttachVideoLink(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseVideoLink(videoLinkInput);
    if (!parsed) {
      setVideoLinkError("Enter a valid YouTube, Vimeo, or direct .mp4 / .webm video URL.");
      return;
    }
    setVideoLinkError(null);
    if (!content.includes(parsed.originalUrl)) {
      const next = content.trim().length > 0
        ? `${content.trimEnd()}\n${parsed.originalUrl}`
        : parsed.originalUrl;
      setContent(next.slice(0, charLimit));
    }
    setVideoLinkInput("");
    setShowVideoLinkBox(false);
  }

  function removeVideoLink(urlToRemove: string) {
    setContent((prev) =>
      prev
        .split(urlToRemove)
        .join("")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    );
  }

  const selectedType = cardTypeOptions.find((o) => o.value === cardType)!;
  const charLimit = 500;
  const remaining = charLimit - content.length;

  const requiresCopyright = media.attachments.length > 0 || videoEmbeds.length > 0;

  // Posting is blocked while an upload is in flight, otherwise the zoop
  // would be created without the attachment that is still transferring.
  const canPost =
    content.trim().length > 0 &&
    !media.isUploading &&
    !submitting &&
    (!requiresCopyright || copyrightConfirmed);

  async function handlePost() {
    if (!canPost) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const creditSuffix =
        requiresCopyright && mediaCredit.trim()
          ? `\nSource: ${mediaCredit.trim()}`
          : "";
      const finalContent =
        creditSuffix && content.trim().length + creditSuffix.length <= charLimit
          ? `${content.trim()}${creditSuffix}`
          : content.trim();

      const response = await fetch("/api/zoops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: finalContent,
          cardType,
          media: media.keys,
          copyrightConfirmed: requiresCopyright ? copyrightConfirmed : undefined,
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error ?? "Could not post your zoop");
      }

      setContent("");
      setCardType("OPEN");
      setMode("write");
      setShowAiWriter(false);
      setToneResult(null);
      setCopyrightConfirmed(false);
      setMediaCredit("");
      media.reset();
      onPosted?.();
    } catch (error) {
      setSubmitError((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const wrapperClass =
    variant === "modal"
      ? "p-3.5 sm:p-4"
      : "bg-card border border-border rounded-2xl p-3.5 sm:p-4";

  const badgeStyles =
    cardType === "OPEN"
      ? "bg-badge-open-bg text-badge-open-text"
      : cardType === "CLOSED"
      ? "bg-badge-closed-bg text-badge-closed-text"
      : "bg-badge-circle-bg text-badge-circle-text";

  return (
    <div className={wrapperClass}>
      {/* Write / Preview mode bar */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="inline-flex items-center p-0.5 rounded-full bg-subtle border border-border">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              mode === "write"
                ? "bg-card text-text-primary shadow-xs"
                : "text-muted hover:text-text-primary"
            }`}
          >
            <Pencil className="w-3 h-3" />
            Write
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              mode === "preview"
                ? "bg-card text-text-primary shadow-xs"
                : "text-muted hover:text-text-primary"
            }`}
          >
            <Eye className="w-3 h-3" />
            Preview
          </button>
        </div>

        {writingAnalysis.issues.length > 0 && mode === "write" && (
          <button
            type="button"
            onClick={applyFixedSpelling}
            title={writingAnalysis.issues.map((i) => i.label).join(", ")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-accent-tint text-accent hover:opacity-90 transition-opacity cursor-pointer"
          >
            <SpellCheck className="w-3.5 h-3.5" />
            Fix {writingAnalysis.issues.length}{" "}
            {writingAnalysis.issues.length === 1 ? "issue" : "issues"}
          </button>
        )}
      </div>

      {mode === "preview" ? (
        <div className="rounded-xl border border-border bg-subtle/40 p-3.5 mb-2">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text shrink-0 overflow-hidden flex items-center justify-center font-bold text-sm">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                avatarInitial
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-bold text-text-primary truncate">{displayName}</span>
                  <span className="text-xs text-muted truncate">@{handle} · Just now</span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${badgeStyles}`}
                >
                  <selectedType.icon className="w-3 h-3" />
                  {cardType === "OPEN" ? "Open" : cardType === "CLOSED" ? "Closed" : "Circle"}
                </span>
              </div>

              <p className="mt-1.5 text-[15px] leading-relaxed text-text-primary whitespace-pre-wrap break-words">
                {(() => {
                  const previewText =
                    videoEmbeds.length > 0 ? stripVideoLinksFromText(content) : content.trim();
                  if (previewText) return renderPreviewContent(previewText);
                  if (videoEmbeds.length > 0) return null;
                  return <span className="text-text-muted italic">Your zoop preview will appear here...</span>;
                })()}
              </p>

              {media.attachments.length > 0 && (
                <div
                  className={`grid gap-2 mt-3 ${
                    media.attachments.length === 1 ? "grid-cols-1" : "grid-cols-2"
                  }`}
                >
                  {media.attachments.map((item) => (
                    <div
                      key={item.id}
                      className="aspect-video rounded-xl overflow-hidden bg-subtle border border-border"
                    >
                      {item.kind === "video" ? (
                        <video src={item.previewUrl} muted playsInline className="w-full h-full object-cover" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.previewUrl} alt="" className="w-full h-full object-cover" />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {videoEmbeds.length > 0 && (
                <div className="space-y-2 mt-3">
                  {videoEmbeds.map((embed) => (
                    <VideoEmbedCard key={embed.embedUrl} embed={embed} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex gap-2.5 sm:gap-3">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-cta-dark text-cta-dark-text flex-shrink-0 overflow-hidden flex items-center justify-center font-bold text-sm">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              avatarInitial
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="relative">
              {/* Synchronized Word-style spellcheck backdrop */}
              <div
                ref={backdropRef}
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-[15px] leading-relaxed text-text-primary"
              >
                {content.split(/(\b[a-zA-Z]+\b)/).map((part, idx) => {
                  if (/^[a-zA-Z]+$/.test(part) && misspelledSet.has(part.toLowerCase())) {
                    return (
                      <mark
                        key={idx}
                        className="bg-red-500/12 text-text-primary underline decoration-wavy decoration-red-500 decoration-2 underline-offset-4 rounded-[2px]"
                      >
                        {part}
                      </mark>
                    );
                  }
                  return part;
                })}
                {content.endsWith("\n") ? " " : null}
              </div>

              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (toneResult) setToneResult(null);
                }}
                onScroll={syncBackdropScroll}
                spellCheck
                autoCorrect="on"
                placeholder="What's on your mind? Create a zoop..."
                maxLength={charLimit}
                rows={variant === "modal" ? 4 : 3}
                className="relative z-10 w-full resize-none bg-transparent text-transparent caret-text-primary selection:bg-accent/25 placeholder:text-text-muted focus:outline-none text-[15px] leading-relaxed whitespace-pre-wrap break-words"
              />
            </div>

            {/* Live Word-by-Word Spelling & Writing Indicator */}
            {writingAnalysis.issues.length > 0 && (
              <div className="mt-2 px-3 py-2 rounded-xl bg-badge-closed-bg/45 border border-badge-closed-text/20 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-badge-closed-text">
                    <SpellCheck className="w-3.5 h-3.5" />
                    Spelling:
                  </span>
                  {writingAnalysis.issues.slice(0, 4).map((issue) =>
                    issue.kind === "spelling" || issue.kind === "repeat" ? (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => applySingleWordFix(issue.wrong, issue.suggestion)}
                        title={`Replace "${issue.wrong}" with "${issue.suggestion}"`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-card border border-border text-[11px] hover:border-accent transition-colors cursor-pointer"
                      >
                        <span className="line-through text-badge-closed-text">{issue.wrong}</span>
                        <span className="text-muted">→</span>
                        <span className="font-semibold text-text-primary">{issue.suggestion}</span>
                      </button>
                    ) : (
                      <span
                        key={issue.id}
                        className="px-2 py-0.5 rounded-full bg-card border border-border text-[11px] text-muted"
                      >
                        {issue.label}
                      </span>
                    )
                  )}
                </div>
                <button
                  type="button"
                  onClick={applyFixedSpelling}
                  className="text-[11px] font-semibold text-accent hover:underline cursor-pointer shrink-0"
                >
                  Fix all
                </button>
              </div>
            )}

            {/* Hidden pickers, driven by the toolbar buttons */}
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) media.add(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={videoInput}
              type="file"
              accept={Object.keys(VIDEO_TYPES).join(",")}
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) media.add(e.target.files);
                e.target.value = "";
              }}
            />

            {/* Attachment previews */}
            {media.attachments.length > 0 && (
              <div
                className={`grid gap-2 mt-3 ${
                  media.attachments.length === 1 ? "grid-cols-1" : "grid-cols-2"
                }`}
              >
                {media.attachments.map((item) => (
                  <div
                    key={item.id}
                    className="relative aspect-video rounded-xl overflow-hidden bg-subtle border border-border"
                  >
                    {item.kind === "video" ? (
                      <video
                        src={item.previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.previewUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    )}

                    {item.status === "uploading" && (
                      <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                        <div className="w-2/3 h-1 bg-white/30 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-white transition-all duration-150"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-white font-medium">
                          {item.progress}%
                        </span>
                      </div>
                    )}

                    {item.status === "error" && (
                      <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-1 p-2 text-center">
                        <AlertCircle className="w-5 h-5 text-white" />
                        <span className="text-[11px] text-white leading-snug">
                          {item.error}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => media.remove(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Video link embeds detected in draft */}
            {videoEmbeds.length > 0 && (
              <div className="space-y-2 mt-3">
                {videoEmbeds.map((embed) => (
                  <VideoEmbedCard
                    key={embed.embedUrl}
                    embed={embed}
                    onRemove={() => removeVideoLink(embed.originalUrl)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Paste Video Link Inline Bar */}
      {showVideoLinkBox && (
        <form
          onSubmit={handleAttachVideoLink}
          className="mt-3 p-3 rounded-xl bg-subtle/60 border border-border space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-accent" />
              Attach Video Link (YouTube, Vimeo, or .mp4 / .webm)
            </span>
            <button
              type="button"
              onClick={() => {
                setShowVideoLinkBox(false);
                setVideoLinkError(null);
              }}
              aria-label="Close video link input"
              className="p-1 rounded-full text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={videoLinkInput}
              onChange={(e) => {
                setVideoLinkInput(e.target.value);
                if (videoLinkError) setVideoLinkError(null);
              }}
              placeholder="https://youtube.com/watch?v=... or https://.../video.mp4"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              Attach
            </button>
          </div>
          {videoLinkError && (
            <p className="text-[11px] text-badge-closed-text">{videoLinkError}</p>
          )}
        </form>
      )}

      {/* AI Writer (TensorFlow.js + Local Smart Rewrite) Panel */}
      {showAiWriter && (
        <div className="mt-3 p-3 rounded-xl bg-subtle/60 border border-border space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <WandSparkles className="w-3.5 h-3.5 text-accent" />
              Zoop Writing Assistant
            </div>
            <button
              type="button"
              onClick={() => setShowAiWriter(false)}
              aria-label="Close AI Writer"
              className="p-1 rounded-full text-muted hover:text-text-primary cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!content.trim()}
              onClick={() => setContent(rewriteText(content, "polish").slice(0, charLimit))}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-card border border-border text-text-primary hover:border-accent disabled:opacity-40 cursor-pointer"
            >
              Polish & Fix
            </button>
            <button
              type="button"
              disabled={!content.trim()}
              onClick={() => setContent(rewriteText(content, "shorten").slice(0, charLimit))}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-card border border-border text-text-primary hover:border-accent disabled:opacity-40 cursor-pointer"
            >
              Make Punchy
            </button>
            <button
              type="button"
              disabled={!content.trim()}
              onClick={() => setContent(rewriteText(content, "card-rail").slice(0, charLimit))}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-card border border-border text-text-primary hover:border-accent disabled:opacity-40 cursor-pointer"
            >
              Format for Rail
            </button>
            <button
              type="button"
              disabled={!content.trim() || toneLoading}
              onClick={() => void runToneCheck()}
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-accent-tint text-accent hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              {toneLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <ShieldCheck className="w-3 h-3" />
              )}
              {toneLoading ? "Checking tone..." : "Tone Check"}
            </button>
          </div>

          {toneResult && (
            <div
              className={`px-2.5 py-2 rounded-lg text-xs flex items-start gap-2 ${
                toneResult.status === "caution"
                  ? "bg-badge-closed-bg text-badge-closed-text"
                  : "bg-badge-open-bg text-badge-open-text"
              }`}
            >
              {toneResult.status === "caution" ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <span>{toneResult.summary}</span>
            </div>
          )}

          {content.trim().length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-muted">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>Suggested tags:</span>
                {writerSuggestions.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => appendTag(tag)}
                    className="px-2 py-0.5 rounded-full bg-card border border-border text-accent hover:border-accent cursor-pointer"
                  >
                    +#{tag}
                  </button>
                ))}
              </div>
              {writerSuggestions.recommendedCard !== cardType && (
                <button
                  type="button"
                  onClick={() => setCardType(writerSuggestions.recommendedCard)}
                  className="text-accent hover:underline cursor-pointer"
                >
                  Try {writerSuggestions.recommendedCard === "CIRCLE" ? "Circle Zoop" : writerSuggestions.recommendedCard === "CLOSED" ? "Closed Zoop" : "Open Zoop"}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Copyright & Rights Confirmation for Images, Direct Videos, and Video Links */}
      {requiresCopyright && (
        <div className="mt-3 p-3 rounded-xl bg-subtle/60 border border-border space-y-2">
          <label className="flex items-start gap-2 cursor-pointer text-xs text-text-primary">
            <input
              type="checkbox"
              checked={copyrightConfirmed}
              onChange={(e) => setCopyrightConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-border accent-accent cursor-pointer"
            />
            <span>
              <strong className="font-semibold">Copyright confirmation required:</strong>{" "}
              I own the rights or have permission/license to share these images, direct videos, or linked videos.
            </span>
          </label>
          <input
            type="text"
            value={mediaCredit}
            onChange={(e) => setMediaCredit(e.target.value)}
            maxLength={80}
            placeholder="Source / Credit (optional, e.g. © Creator or Channel)"
            className="w-full px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>
      )}

      {/* Rejected files / post failures */}
      {(media.notice || submitError) && (
        <p className="mt-2 text-xs text-badge-closed-text flex items-start gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          <span>{submitError ?? media.notice}</span>
        </p>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-border">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode("write");
              fileInput.current?.click();
            }}
            disabled={media.isFull}
            aria-label={
              media.isFull
                ? `Attachment limit of ${MAX_ATTACHMENTS} reached`
                : "Add image or video"
            }
            title={
              media.isFull
                ? `Up to ${MAX_ATTACHMENTS} attachments`
                : "Add image"
            }
            className="p-1.5 sm:p-2 rounded-lg text-muted hover:text-accent hover:bg-accent-tint disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ImageIcon className="w-4.5 h-4.5" />
          </button>

          {/* Video upload or link */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMode("write");
                setShowVideoMenu((prev) => !prev);
                setShowEmojiPicker(false);
                setShowCardTypes(false);
              }}
              aria-label="Add video or video link"
              aria-expanded={showVideoMenu}
              title="Upload video or paste video link"
              className={`p-1.5 sm:p-2 rounded-lg transition-colors cursor-pointer ${
                showVideoMenu || showVideoLinkBox
                  ? "text-accent bg-accent-tint"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <Video className="w-4.5 h-4.5" />
            </button>

            {showVideoMenu && (
              <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-xl shadow-lg py-1 w-52 z-20">
                <button
                  type="button"
                  disabled={media.isFull}
                  onClick={() => {
                    setShowVideoMenu(false);
                    videoInput.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-subtle disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-accent shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-text-primary">Upload Video</p>
                    <p className="text-[11px] text-muted">MP4, WebM, MOV (max 100MB)</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowVideoMenu(false);
                    setShowVideoLinkBox(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-subtle transition-colors cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-accent shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-text-primary">Video Link</p>
                    <p className="text-[11px] text-muted">YouTube, Vimeo, or .mp4 URL</p>
                  </div>
                </button>
              </div>
            )}
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMode("write");
                setShowEmojiPicker((prev) => !prev);
                setShowCardTypes(false);
              }}
              aria-label="Add emoji"
              aria-expanded={showEmojiPicker}
              className={`p-1.5 sm:p-2 rounded-lg transition-colors cursor-pointer ${
                showEmojiPicker
                  ? "text-accent bg-accent-tint"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <Smile className="w-4.5 h-4.5" />
            </button>
            {showEmojiPicker && (
              <EmojiPicker
                onSelect={handleInsertEmoji}
                onClose={() => setShowEmojiPicker(false)}
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAiWriter((prev) => !prev)}
            aria-label="Zoop Writing Assistant"
            aria-expanded={showAiWriter}
            title="Zoop Writing Assistant"
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
              showAiWriter
                ? "bg-accent-tint text-accent border-accent/30"
                : "bg-subtle text-text-primary border-border hover:bg-accent-tint hover:text-accent"
            }`}
          >
            <WandSparkles className="w-3.5 h-3.5 text-accent" />
            <span>AI</span>
          </button>

          {/* Card type selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCardTypes(!showCardTypes)}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-primary bg-subtle border border-border hover:bg-accent-tint hover:text-accent whitespace-nowrap transition-colors cursor-pointer"
            >
              <selectedType.icon className="w-3.5 h-3.5 text-accent shrink-0" />
              <span className="sm:hidden">
                {cardType === "OPEN" ? "Open" : cardType === "CLOSED" ? "Closed" : "Circle"}
              </span>
              <span className="hidden sm:inline">{selectedType.label}</span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>

            {showCardTypes && (
              <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-xl shadow-lg py-1 w-52 z-20">
                {cardTypeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setCardType(opt.value);
                      setShowCardTypes(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-subtle transition-colors ${
                      cardType === opt.value ? "bg-accent-tint" : ""
                    }`}
                  >
                    <opt.icon className="w-4 h-4 text-accent" />
                    <div>
                      <p className="text-sm font-medium">{opt.label}</p>
                      <p className="text-xs text-muted">{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {content.length > 0 && (
            <span className={`text-xs font-medium ${remaining < 50 ? "text-accent" : "text-muted"}`}>
              {remaining}
            </span>
          )}
          <button
            type="button"
            onClick={handlePost}
            disabled={!canPost}
            className="px-4 py-1.5 bg-accent hover:bg-accent-hover border border-transparent disabled:bg-subtle disabled:text-text-muted disabled:border-border disabled:cursor-not-allowed text-white text-[13px] font-semibold rounded-full transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {media.isUploading ? "Uploading…" : submitting ? "Posting…" : "Zoop"}
          </button>
        </div>
      </div>
    </div>
  );
}
