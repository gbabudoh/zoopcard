import { isSafeExternalUrl } from "@/lib/url-security";

export type VideoEmbedKind = "youtube" | "vimeo" | "direct";

export interface VideoEmbed {
  kind: VideoEmbedKind;
  embedUrl: string;
  originalUrl: string;
  label: string;
}

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;
const VIMEO_ID_RE = /^[0-9]{4,15}$/;
const DIRECT_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;
const URL_IN_TEXT_RE = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;

export function parseVideoLink(rawUrl: string): VideoEmbed | null {
  const trimmed = rawUrl.trim().replace(/[),.;!?]+$/, "");
  if (!isSafeExternalUrl(trimmed)) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // YouTube (watch, youtu.be, shorts, embed)
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
    let videoId: string | null = null;
    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.split("/").filter(Boolean)[1] ?? null;
    } else if (parsed.pathname.startsWith("/embed/")) {
      videoId = parsed.pathname.split("/").filter(Boolean)[1] ?? null;
    } else {
      videoId = parsed.searchParams.get("v");
    }

    if (videoId && YOUTUBE_ID_RE.test(videoId)) {
      return {
        kind: "youtube",
        embedUrl: `https://www.youtube.com/embed/${videoId}`,
        originalUrl: trimmed,
        label: "YouTube",
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const segments = parsed.pathname.split("/").filter(Boolean);
    const maybeId = host === "player.vimeo.com" && segments[0] === "video" ? segments[1] : segments[0];
    if (maybeId && VIMEO_ID_RE.test(maybeId)) {
      return {
        kind: "vimeo",
        embedUrl: `https://player.vimeo.com/video/${maybeId}`,
        originalUrl: trimmed,
        label: "Vimeo",
      };
    }
  }

  // Direct video file URL (.mp4, .webm, .mov, .m4v)
  if (DIRECT_VIDEO_EXT_RE.test(parsed.pathname)) {
    return {
      kind: "direct",
      embedUrl: parsed.toString(),
      originalUrl: trimmed,
      label: "Direct Video",
    };
  }

  return null;
}

export function extractVideoLinksFromText(text: string): VideoEmbed[] {
  const matches = text.match(URL_IN_TEXT_RE);
  if (!matches) return [];

  const seen = new Set<string>();
  const results: VideoEmbed[] = [];

  for (const raw of matches) {
    const parsed = parseVideoLink(raw);
    if (!parsed) continue;
    if (seen.has(parsed.embedUrl)) continue;
    seen.add(parsed.embedUrl);
    results.push(parsed);
    if (results.length >= 2) break;
  }

  return results;
}

/**
 * Strips recognized video embed URLs from display text so the raw URL
 * is not duplicated above the rendered VideoEmbedCard.
 */
export function stripVideoLinksFromText(text: string): string {
  return text
    .replace(URL_IN_TEXT_RE, (match) => (parseVideoLink(match) ? "" : match))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
