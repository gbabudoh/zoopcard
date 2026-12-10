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

export const ALLOWED_IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "avif"]);
export const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov"]);

const DANGEROUS_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "sh",
  "ps1",
  "msi",
  "dll",
  "php",
  "js",
  "mjs",
  "cjs",
  "ts",
  "html",
  "htm",
  "svg",
  "vbs",
  "jar",
  "scr",
  "pif",
  "com",
  "apk",
]);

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

/**
 * Validates filename extension:
 * - Blocks missing extensions and executable/script double extensions (e.g. photo.php.jpg)
 * - Ensures extension is in the allowlist and matches the declared media kind
 */
export function validateFileExtension(
  fileName: string,
  expectedKind?: MediaKind
): { ok: true; ext: string } | { ok: false; error: string } {
  const cleanName = fileName.trim().split(/[/\\]/).pop() ?? "";
  if (!cleanName || !cleanName.includes(".")) {
    return { ok: false, error: "File must have a valid extension." };
  }

  const segments = cleanName.toLowerCase().split(".").slice(1);
  if (segments.some((seg) => DANGEROUS_EXTENSIONS.has(seg))) {
    return { ok: false, error: "Executable or script file extensions are not allowed." };
  }

  const ext = segments[segments.length - 1];
  const isImageExt = ALLOWED_IMAGE_EXTENSIONS.has(ext);
  const isVideoExt = ALLOWED_VIDEO_EXTENSIONS.has(ext);

  if (!isImageExt && !isVideoExt) {
    return { ok: false, error: `Unsupported file extension: .${ext}` };
  }
  if (expectedKind === "image" && !isImageExt) {
    return { ok: false, error: `File extension .${ext} does not match image type.` };
  }
  if (expectedKind === "video" && !isVideoExt) {
    return { ok: false, error: `File extension .${ext} does not match video type.` };
  }

  return { ok: true, ext };
}

/**
 * Unified validator for file type, file extension, and file size.
 */
export function validateFileUpload(params: {
  fileName?: string;
  contentType: string;
  size: number;
}): { ok: true; media: ValidatedMedia } | { ok: false; error: string } {
  const media = validateContentType(params.contentType);
  if (!media) {
    return { ok: false, error: `Unsupported file type: ${params.contentType || "unknown"}` };
  }

  if (typeof params.fileName === "string" && params.fileName.trim()) {
    const extCheck = validateFileExtension(params.fileName, media.kind);
    if (!extCheck.ok) {
      return { ok: false, error: extCheck.error };
    }
  }

  if (!Number.isFinite(params.size) || params.size <= 0) {
    return { ok: false, error: "File is empty or has invalid size." };
  }

  if (params.size > media.maxBytes) {
    return {
      ok: false,
      error: `${media.kind === "image" ? "Image" : "Video"} exceeds the ${formatBytes(media.maxBytes)} limit.`,
    };
  }

  return { ok: true, media };
}

/**
 * Checks leading magic bytes to ensure the binary file matches its declared format.
 */
export function validateMagicBytes(bytes: Uint8Array, ext: string): boolean {
  if (bytes.length < 12) return false;

  switch (ext) {
    case "jpg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "png":
      return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    case "gif":
      return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38;
    case "webp":
      return (
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    case "avif":
    case "mp4":
    case "mov":
      // ISO Base Media File Format: "ftyp" at offset 4
      return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
    case "webm":
      // EBML header: 1A 45 DF A3
      return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    default:
      return false;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / 1024 / 1024)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}
