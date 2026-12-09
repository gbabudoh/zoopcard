import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { MediaKind } from "./media-constraints";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

/* ─── Config ──────────────────────────────────────────────────── */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.startsWith("[")) {
    throw new Error(
      `Missing environment variable ${name}. Set it in .env before using storage.`
    );
  }
  return value;
}

export const S3_BUCKET = process.env.S3_BUCKET ?? "zoopcard";

/**
 * MinIO needs path-style addressing (bucket in the path, not the hostname),
 * because virtual-host style would require per-bucket DNS entries.
 */
let cached: S3Client | null = null;

export function s3(): S3Client {
  if (cached) return cached;

  cached = new S3Client({
    endpoint: required("S3_ENDPOINT"),
    region: process.env.S3_REGION ?? "us-east-1",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    credentials: {
      accessKeyId: required("S3_ACCESS_KEY"),
      secretAccessKey: required("S3_SECRET_KEY"),
    },
  });

  return cached;
}

/* ─── Accepted media ──────────────────────────────────────────── */

// Re-exported so existing server imports keep working, while the browser
// reads the same definitions directly from ./media-constraints.
export {
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MAX_ATTACHMENTS,
  validateContentType,
} from "./media-constraints";
export type { MediaKind, ValidatedMedia } from "./media-constraints";

/* ─── Keys ────────────────────────────────────────────────────── */

/**
 * Keys are server-generated and namespaced by owner, so a caller can never
 * choose where their object lands or overwrite someone else's.
 *
 *   <kind>/<userId>/<yyyy>/<mm>/<uuid>.<ext>
 */
export function buildKey(
  kind: MediaKind,
  userId: string,
  extension: string
): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${kind}/${userId}/${year}/${month}/${randomUUID()}.${extension}`;
}

/** Guards against a key from an untrusted source escaping its prefix. */
export function isOwnedKey(key: string, userId: string): boolean {
  if (key.includes("..") || key.startsWith("/")) return false;
  return (
    key.startsWith(`image/${userId}/`) || key.startsWith(`video/${userId}/`)
  );
}

/* ─── Operations ──────────────────────────────────────────────── */

/**
 * Presigned PUT so the browser uploads straight to MinIO; bytes never pass
 * through the Next.js server. `contentLength` is signed in, so the client
 * cannot upload more than it declared.
 */
export async function presignUpload(opts: {
  key: string;
  contentType: string;
  contentLength: number;
  expiresIn?: number;
}): Promise<string> {
  return getSignedUrl(
    s3(),
    new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: opts.key,
      ContentType: opts.contentType,
      ContentLength: opts.contentLength,
    }),
    { expiresIn: opts.expiresIn ?? 300 }
  );
}

/** Confirms an object actually landed, and how big it really is. */
export async function headObject(key: string) {
  const result = await s3().send(
    new HeadObjectCommand({ Bucket: S3_BUCKET, Key: key })
  );
  return {
    size: result.ContentLength ?? 0,
    contentType: result.ContentType ?? "application/octet-stream",
  };
}

export async function deleteObject(key: string): Promise<void> {
  await s3().send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }));
}

/**
 * Presigned GET. Needed because the bucket is private: a plain origin URL
 * returns 403, so videos (which imgproxy does not process) must be served
 * through a signed link.
 */
export async function presignDownload(
  key: string,
  expiresIn = 3600
): Promise<string> {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }),
    { expiresIn }
  );
}

/** s3:// source, for an imgproxy configured with its own S3 credentials. */
export function s3Uri(key: string): string {
  return `s3://${S3_BUCKET}/${key}`;
}

/** Direct origin URL. Only usable if the bucket allows anonymous reads. */
export function originUrl(key: string): string {
  const base = (process.env.S3_ENDPOINT ?? "").replace(/\/+$/, "");
  return `${base}/${S3_BUCKET}/${key}`;
}
