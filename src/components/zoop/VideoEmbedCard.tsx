"use client";

import { ExternalLink, Play, X } from "lucide-react";
import type { VideoEmbed } from "@/lib/video-embed";

export default function VideoEmbedCard({
  embed,
  onRemove,
}: {
  embed: VideoEmbed;
  onRemove?: () => void;
}) {
  return (
    <div className="relative rounded-2xl border border-border bg-card shadow-sm p-1.5 transition-colors hover:border-text-muted/40">
      <div className="aspect-video w-full rounded-xl overflow-hidden bg-black ring-1 ring-black/10">
        {embed.kind === "direct" ? (
          <video
            src={embed.embedUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <iframe
            src={embed.embedUrl}
            title={`${embed.label} video`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
        )}
      </div>

      <div className="px-2.5 pt-2 pb-1 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-subtle border border-border font-semibold text-text-primary">
          <Play className="w-3 h-3 text-accent fill-current" />
          {embed.label}
        </span>
        <a
          href={embed.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-accent hover:underline"
        >
          <span>{embed.kind === "direct" ? "Open video" : `Watch on ${embed.label}`}</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      </div>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove video link"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-black/65 hover:bg-black/85 text-white transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
