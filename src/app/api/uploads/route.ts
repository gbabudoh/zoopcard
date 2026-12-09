import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  buildKey,
  deleteObject,
  headObject,
  isOwnedKey,
  presignUpload,
  validateContentType,
} from "@/lib/s3";
import { mediaUrl } from "@/lib/imgproxy";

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
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { contentType, contentLength } = body as {
      contentType?: unknown;
      contentLength?: unknown;
    };

    if (typeof contentType !== "string" || !contentType) {
      return NextResponse.json(
        { error: "contentType is required" },
        { status: 400 }
      );
    }

    const media = validateContentType(contentType);
    if (!media) {
      return NextResponse.json(
        { error: `Unsupported media type: ${contentType}` },
        { status: 415 }
      );
    }

    const size = Number(contentLength);
    if (!Number.isFinite(size) || size <= 0) {
      return NextResponse.json(
        { error: "contentLength must be a positive number" },
        { status: 400 }
      );
    }

    if (size > media.maxBytes) {
      return NextResponse.json(
        {
          error: `${media.kind} exceeds the ${Math.round(
            media.maxBytes / 1024 / 1024
          )} MB limit`,
        },
        { status: 413 }
      );
    }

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
      { status: 201 }
    );
  } catch (error) {
    console.error("Presign upload error:", error);
    return NextResponse.json(
      { error: "Failed to create upload URL" },
      { status: 500 }
    );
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
