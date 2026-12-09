import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrls } from "@/lib/imgproxy";
import { isOwnedKey } from "@/lib/s3";

// GET /api/zoops — fetch live feed
export async function GET(req: Request) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;

    const { searchParams } = new URL(req.url);
    const cursor = searchParams.get("cursor");
    const tab = searchParams.get("tab");
    const limit = Math.min(Number(searchParams.get("limit")) || 20, 50);

    let followingIds: string[] | undefined;
    if (tab === "following" && currentUserId) {
      const follows = await prisma.follow.findMany({
        where: { followerId: currentUserId },
        select: { followingId: true },
      });
      followingIds = [currentUserId, ...follows.map((f) => f.followingId)];
    }

    const zoops = await prisma.zoop.findMany({
      take: limit + 1,
      where: followingIds ? { authorId: { in: followingIds } } : undefined,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: { createdAt: "desc" },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
            bio: true,
            verified: true,
          },
        },
        ...(currentUserId
          ? {
              likes: { where: { userId: currentUserId }, select: { id: true } },
              bookmarks: { where: { userId: currentUserId }, select: { id: true } },
            }
          : {}),
      },
    });

    const hasMore = zoops.length > limit;
    const page = hasMore ? zoops.slice(0, limit) : zoops;
    const nextCursor = hasMore ? page[page.length - 1].id : null;

    // `media` holds object keys; imgproxy URLs are derived here so signing
    // stays on the server and the delivery host can change without a backfill.
    const items = await Promise.all(
      page.map(async (zoop) => {
        const z = zoop as typeof zoop & {
          likes?: { id: string }[];
          bookmarks?: { id: string }[];
        };
        return {
          id: z.id,
          content: z.content,
          media: z.media,
          mediaUrls: await mediaUrls(z.media),
          author: z.author,
          cardType: z.cardType,
          cardCount: z.cardCount,
          likeCount: z.likeCount,
          rezoopCount: z.rezoopCount,
          viewCount: z.viewCount,
          isRezoop: z.isRezoop,
          createdAt: z.createdAt,
          liked: (z.likes?.length ?? 0) > 0,
          bookmarked: (z.bookmarks?.length ?? 0) > 0,
        };
      })
    );

    return NextResponse.json({ items, nextCursor });
  } catch (error) {
    console.error("Feed error:", error);
    return NextResponse.json({ error: "Failed to fetch feed" }, { status: 500 });
  }
}

// POST /api/zoops — create a zoop
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Hoisted so the narrowing survives inside the callback below.
    const userId = session.user.id;

    const { content, cardType, media } = await req.json();

    if (!content?.trim()) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }

    if (content.length > 500) {
      return NextResponse.json({ error: "Content exceeds 500 characters" }, { status: 400 });
    }

    // Only keys this user actually uploaded may be attached, so a caller
    // cannot reference someone else's object by guessing its key.
    const keys: string[] = Array.isArray(media) ? media : [];
    if (keys.length > 4) {
      return NextResponse.json({ error: "At most 4 attachments" }, { status: 400 });
    }
    if (keys.some((k) => typeof k !== "string" || !isOwnedKey(k, userId))) {
      return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
    }

    const zoop = await prisma.zoop.create({
      data: {
        content: content.trim(),
        cardType: cardType || "OPEN",
        media: keys,
        authorId: userId,
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
            bio: true,
            verified: true,
          },
        },
      },
    });

    return NextResponse.json(
      { ...zoop, mediaUrls: await mediaUrls(zoop.media) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create zoop error:", error);
    return NextResponse.json({ error: "Failed to create zoop" }, { status: 500 });
  }
}
