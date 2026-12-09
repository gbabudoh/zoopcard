import { createHmac } from "node:crypto";
import { originUrl, presignDownload, s3Uri } from "./s3";

/**
 * imgproxy URL builder.
 *
 * Server-only: it imports node:crypto to sign URLs, so never import it from a
 * Client Component. Build the URLs on the server and pass them down as props.
 *
 * URL shape:  /<signature>/<processing options>/<base64url source>
 * Unsigned:   /insecure/<processing options>/<base64url source>
 */

function base64url(input: Buffer | string): string {
  return (typeof input === "string" ? Buffer.from(input) : input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const IMGPROXY_BASE = (
  process.env.IMGPROXY_URL ??
  process.env.NEXT_PUBLIC_IMGPROXY_URL ??
  ""
).replace(/\/+$/, "");

/**
 * imgproxy expects the key and salt hex-encoded. If either is absent we fall
 * back to /insecure/, which only works when imgproxy itself runs with
 * signature verification disabled.
 */
function signPath(path: string): string {
  const keyHex = process.env.IMGPROXY_KEY;
  const saltHex = process.env.IMGPROXY_SALT;

  if (!keyHex || !saltHex) return `/insecure${path}`;

  const signature = createHmac("sha256", Buffer.from(keyHex, "hex"))
    .update(Buffer.from(saltHex, "hex"))
    .update(path)
    .digest();

  return `/${base64url(signature)}${path}`;
}

export interface ImgproxyOptions {
  width?: number;
  height?: number;
  /** fit (letterbox), fill (crop to cover), or fit-in. Default: fill. */
  resize?: "fit" | "fill" | "fit-in";
  gravity?: "sm" | "ce" | "no" | "so" | "ea" | "we";
  quality?: number;
  /** Output format. webp is a good default for photos. */
  format?: "webp" | "avif" | "jpg" | "png";
  /** Avoid upscaling small originals. Default: true. */
  noEnlarge?: boolean;
}

/**
 * How imgproxy should reach the original object.
 *
 *   s3        imgproxy holds its own S3 credentials and fetches s3://bucket/key.
 *             Recommended: the bucket stays private and URLs are stable, so
 *             imgproxy and the CDN can cache them.
 *   presigned imgproxy fetches a short-lived signed HTTPS URL. Works with a
 *             private bucket and no imgproxy config, but the URL changes every
 *             time it is built, which defeats caching.
 *   http      plain origin URL. Only works if the bucket allows anonymous reads.
 */
export type SourceMode = "s3" | "presigned" | "http";

export const SOURCE_MODE: SourceMode =
  (process.env.IMGPROXY_SOURCE_MODE as SourceMode) || "http";

function sourceFor(key: string): string {
  return SOURCE_MODE === "s3" ? s3Uri(key) : originUrl(key);
}

export function imgproxyUrl(key: string, opts: ImgproxyOptions = {}): string {
  if (!IMGPROXY_BASE) return originUrl(key);

  const {
    width = 0,
    height = 0,
    resize = "fill",
    gravity = "sm",
    quality,
    format = "webp",
    noEnlarge = true,
  } = opts;

  const segments = [
    `rs:${resize}:${width}:${height}:${noEnlarge ? 1 : 0}`,
    `g:${gravity}`,
  ];
  if (quality) segments.push(`q:${quality}`);

  return buildUrl(sourceFor(key), segments, format);
}

/** Same as imgproxyUrl but for a source URL that is already resolved. */
export function imgproxyUrlForSource(
  source: string,
  opts: ImgproxyOptions = {}
): string {
  if (!IMGPROXY_BASE) return source;

  const {
    width = 0,
    height = 0,
    resize = "fill",
    gravity = "sm",
    quality,
    format = "webp",
    noEnlarge = true,
  } = opts;

  const segments = [
    `rs:${resize}:${width}:${height}:${noEnlarge ? 1 : 0}`,
    `g:${gravity}`,
  ];
  if (quality) segments.push(`q:${quality}`);

  return buildUrl(source, segments, format);
}

function buildUrl(source: string, segments: string[], format: string): string {
  const path = `/${segments.join("/")}/${base64url(source)}.${format}`;
  return `${IMGPROXY_BASE}${signPath(path)}`;
}

/* ─── Presets ─────────────────────────────────────────────────── */

export const presets = {
  avatar: (key: string) => imgproxyUrl(key, { width: 96, height: 96, quality: 80 }),
  feed: (key: string) => imgproxyUrl(key, { width: 1200, height: 0, resize: "fit", quality: 82 }),
  thumb: (key: string) => imgproxyUrl(key, { width: 400, height: 300, quality: 75 }),
};

/**
 * Images go through imgproxy so we never ship an unresized original.
 * Videos are not processed by imgproxy, so they need a directly playable URL:
 * presigned, because the bucket is private.
 *
 * Async for that reason — presigning is local HMAC work, no network call.
 */
export async function mediaUrl(key: string): Promise<string> {
  if (key.startsWith("video/")) {
    return SOURCE_MODE === "http" ? originUrl(key) : presignDownload(key);
  }

  if (SOURCE_MODE === "presigned") {
    // imgproxy fetches the signed URL itself, so no imgproxy-side S3 config
    // is needed. Rebuilt per request, so these URLs do not cache well.
    const signed = await presignDownload(key);
    return imgproxyUrlForSource(signed, { width: 1200, height: 0, resize: "fit", quality: 82 });
  }

  return presets.feed(key);
}

export async function mediaUrls(keys: string[]): Promise<string[]> {
  return Promise.all(keys.map(mediaUrl));
}
