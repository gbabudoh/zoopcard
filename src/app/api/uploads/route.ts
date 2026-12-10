import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  buildKey,
  deleteObject,
  headObject,
  isOwnedKey,
  presignUpload,
} from "@/lib/s3";
import { validateContentType, validateFileUpload } from "@/lib/media-constraints";
import { mediaUrl } from "@/lib/imgproxy";
import { extractMetaFromHeaders, isIpBlocked } from "@/lib/security.server";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";

/**
 * POST /api/uploads
 *
 * Hands the browser a short-lived presigned PUT URL. Bytes go straight to
 * MinIO, so this server never buffers an upload.
 *
 * Body: { contentType: string, contentLength: number }
 * 201:  { key, uploadUrl, expiresIn, maxBytes }
 *
 * The client then does:
 *   PUT <uploadUrl>  with header Content-Type: <contentType> and the raw file
 * and finally PATCH here to confirm the object landed.
 */
export async function POST(req: Request) {
  let release = () => {};
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json({ error: "Your IP address is blocked." }, { status: 403 });
    }

    const rl = enforceSecurityRateLimit({
      tier: "upload",
      endpoint: "POST /api/uploads",
      ip: meta.ipAddress,
      userId: session.user.id,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { contentType, contentLength, fileName, copyrightConfirmed } = body as {
      contentType?: unknown;
      contentLength?: unknown;
      fileName?: unknown;
      copyrightConfirmed?: unknown;
    };

    if (copyrightConfirmed === false) {
      return NextResponse.json(
        {
          error:
            "You must confirm you own the rights or have permission to upload this image or video.",
        },
        { status: 400 }
      );
    }

    if (typeof contentType !== "string" || !contentType) {
      return NextResponse.json(
        { error: "contentType is required" },
        { status: 400 }
      );
    }

    const size = Number(contentLength);
    const check = validateFileUpload({
      fileName: typeof fileName === "string" ? fileName : undefined,
      contentType,
      size,
    });

    if (!check.ok) {
      const status = check.error.includes("limit") ? 413 : 415;
      return NextResponse.json({ error: check.error }, { status });
    }

    const media = check.media;

    const key = buildKey(media.kind, session.user.id, media.extension);
    const expiresIn = 300;

    const uploadUrl = await presignUpload({
      key,
      contentType,
      contentLength: size,
      expiresIn,
    });

    return NextResponse.json(
      { key, uploadUrl, expiresIn, kind: media.kind, maxBytes: media.maxBytes },
      { status: 201, headers: rl.headers }
    );
  } catch (error) {
    console.error("Presign upload error:", error);
    return NextResponse.json(
      { error: "Failed to create upload URL" },
      { status: 500 }
    );
  } finally {
    release();
  }
}

/**
 * PATCH /api/uploads — confirm an upload.
 *
 * The presigned PUT is signed with a ContentLength, but we still verify the
 * object exists before any key is attached to a zoop, so a client cannot
 * reference a key it never actually uploaded.
 *
 * Body: { key: string }
 * 200:  { key, url, size, contentType }
 */
export async function PATCH(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const key = (body as { key?: unknown } | null)?.key;

    if (typeof key !== "string" || !key) {
      return NextResponse.json({ error: "key is required" }, { status: 400 });
    }

    if (!isOwnedKey(key, session.user.id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let info;
    try {
      info = await headObject(key);
    } catch {
      return NextResponse.json(
        { error: "Object not found — upload did not complete" },
        { status: 404 }
      );
    }

    const confirmedMedia = info.contentType ? validateContentType(info.contentType) : null;
    const expectedKind = key.startsWith("video/") ? "video" : "image";
    if (!confirmedMedia || confirmedMedia.kind !== expectedKind || info.size > confirmedMedia.maxBytes) {
      await deleteObject(key).catch(() => {});
      return NextResponse.json(
        { error: "Uploaded file failed server type or size verification." },
        { status: 415 }
      );
    }

    return NextResponse.json({
      key,
      url: await mediaUrl(key),
      size: info.size,
      contentType: info.contentType,
    });
  } catch (error) {
    console.error("Confirm upload error:", error);
    return NextResponse.json(
      { error: "Failed to confirm upload" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/uploads?key=… — discard an object the user owns.
 * Used when someone removes an attachment before posting.
 */
export async function DELETE(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const key = new URL(req.url).searchParams.get("key");
    if (!key) {
      return NextResponse.json({ error: "key is required" }, { status: 400 });
    }

    if (!isOwnedKey(key, session.user.id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteObject(key);
    return NextResponse.json({ deleted: key });
  } catch (error) {
    console.error("Delete upload error:", error);
    return NextResponse.json(
      { error: "Failed to delete object" },
      { status: 500 }
    );
  }
}
