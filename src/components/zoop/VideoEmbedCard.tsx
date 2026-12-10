"use client";

import { Play, X } from "lucide-react";
import type { VideoEmbed } from "@/lib/video-embed";

export default function VideoEmbedCard({
  embed,
  onRemove,
}: {
  embed: VideoEmbed;
  onRemove?: () => void;
}) {
  return (
    <div className="relative rounded-xl overflow-hidden border border-border bg-black">
      <div className="aspect-video w-full">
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

      <div className="px-3 py-1.5 bg-card border-t border-border flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1 font-medium text-text-primary">
          <Play className="w-3 h-3 text-accent" />
          {embed.label}
        </span>
        <a
          href={embed.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate hover:text-accent hover:underline max-w-[220px]"
        >
          {embed.originalUrl}
        </a>
      </div>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove video link"
          className="absolute top-2 right-2 p-1 rounded-full bg-black/65 hover:bg-black/85 text-white transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
