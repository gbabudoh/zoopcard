/**
 * Shared upload rules. No server-only imports: the browser and the API route
 * both read this file so their limits can never drift apart.
 *
 * The server still re-validates everything here. These values let the UI
 * reject a file early instead of after a round trip.
 */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

/** Mirrors the server cap in POST /api/zoops. */
export const MAX_ATTACHMENTS = 4;

export type MediaKind = "image" | "video";

/** Extension is derived from the MIME type, never from the filename. */
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

/** For the file input's accept attribute. */
export const ACCEPT_ATTRIBUTE = [
  ...Object.keys(IMAGE_TYPES),
  ...Object.keys(VIDEO_TYPES),
].join(",");

export interface ValidatedMedia {
  kind: MediaKind;
  extension: string;
  maxBytes: number;
}

/**
 * Returns null for anything we will not store. Keep this allowlist narrow:
 * it is the only thing standing between an upload URL and arbitrary content.
 */
export function validateContentType(
  contentType: string
): ValidatedMedia | null {
  const type = contentType.toLowerCase().split(";")[0].trim();

  if (IMAGE_TYPES[type]) {
    return {
      kind: "image",
      extension: IMAGE_TYPES[type],
      maxBytes: MAX_IMAGE_BYTES,
    };
  }
  if (VIDEO_TYPES[type]) {
    return {
      kind: "video",
      extension: VIDEO_TYPES[type],
      maxBytes: MAX_VIDEO_BYTES,
    };
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / 1024 / 1024)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}
