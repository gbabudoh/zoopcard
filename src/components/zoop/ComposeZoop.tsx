"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Smile, Globe, Lock, Users, ChevronDown, X, AlertCircle, Loader2 } from "lucide-react";
import type { CardType } from "@/types";
import { ACCEPT_ATTRIBUTE, MAX_ATTACHMENTS } from "@/lib/media-constraints";
import { useMediaUploads } from "@/lib/useMediaUploads";
import EmojiPicker from "@/components/zoop/EmojiPicker";

const cardTypeOptions: { value: CardType; label: string; icon: typeof Globe; desc: string }[] = [
  { value: "OPEN", label: "Open Card", icon: Globe, desc: "Anyone can reply" },
  { value: "CIRCLE", label: "Circle", icon: Users, desc: "Followers only" },
  { value: "CLOSED", label: "Closed Card", icon: Lock, desc: "You approve replies" },
];

export default function ComposeZoop({
  onPosted,
  userInitial,
}: {
  onPosted?: () => void;
  userInitial?: string;
}) {
  const [content, setContent] = useState("");
  const [cardType, setCardType] = useState<CardType>("OPEN");
  const [showCardTypes, setShowCardTypes] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resolvedInitial, setResolvedInitial] = useState(userInitial || "");

  useEffect(() => {
    if (userInitial) return;
    let cancelled = false;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const name = data?.profile?.displayName;
        if (!cancelled && typeof name === "string" && name.trim()) {
          setResolvedInitial(name.trim().charAt(0).toUpperCase());
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userInitial]);

  const avatarInitial = userInitial || resolvedInitial || "U";

  const fileInput = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const media = useMediaUploads();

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

  const selectedType = cardTypeOptions.find((o) => o.value === cardType)!;
  const charLimit = 500;
  const remaining = charLimit - content.length;

  // Posting is blocked while an upload is in flight, otherwise the zoop
  // would be created without the attachment that is still transferring.
  const canPost =
    content.trim().length > 0 && !media.isUploading && !submitting;

  async function handlePost() {
    if (!canPost) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/zoops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          cardType,
          media: media.keys,
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error ?? "Could not post your zoop");
      }

      setContent("");
      setCardType("OPEN");
      media.reset();
      onPosted?.();
    } catch (error) {
      setSubmitError((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex gap-3">
        <div className="w-11 h-11 rounded-full bg-cta-dark text-cta-dark-text flex-shrink-0 flex items-center justify-center font-bold text-sm">
          {avatarInitial}
        </div>
        <div className="flex-1 min-w-0">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's on your mind? Create a zoop..."
            maxLength={charLimit}
            rows={3}
            className="w-full resize-none bg-transparent text-[15px] placeholder:text-text-muted focus:outline-none leading-relaxed"
          />

          {/* Hidden picker, driven by the toolbar button */}
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) media.add(e.target.files);
              // Reset so picking the same file twice still fires onChange.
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

                  {/* Upload progress */}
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

          {/* Rejected files / post failures */}
          {(media.notice || submitError) && (
            <p className="mt-2 text-xs text-badge-closed-text flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{submitError ?? media.notice}</span>
            </p>
          )}

          {/* Toolbar */}
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={media.isFull}
                aria-label={
                  media.isFull
                    ? `Attachment limit of ${MAX_ATTACHMENTS} reached`
                    : "Add image or video"
                }
                title={
                  media.isFull
                    ? `Up to ${MAX_ATTACHMENTS} attachments`
                    : "Add image or video"
                }
                className="p-2 rounded-lg text-muted hover:text-accent hover:bg-accent-tint disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ImageIcon className="w-4.5 h-4.5" />
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker((prev) => !prev);
                    setShowCardTypes(false);
                  }}
                  aria-label="Add emoji"
                  aria-expanded={showEmojiPicker}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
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

              {/* Card type selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowCardTypes(!showCardTypes)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-primary bg-subtle border border-border hover:bg-accent-tint hover:text-accent transition-colors cursor-pointer"
                >
                  <selectedType.icon className="w-3.5 h-3.5 text-accent" />
                  {selectedType.label}
                  <ChevronDown className="w-3 h-3" />
                </button>

                {showCardTypes && (
                  <div className="absolute top-full left-0 mt-1 bg-card border border-border rounded-xl shadow-lg py-1 w-52 z-10">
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
      </div>
    </div>
  );
}
