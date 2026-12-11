import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl, mediaUrls } from "@/lib/imgproxy";

async function resolveAvatar(val: string | null | undefined): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/bookmarks — fetch the signed-in user's bookmarked zoops
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        zoop: {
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
        },
      },
    });

    const items = await Promise.all(
      bookmarks.map(async (b) => ({
        ...b.zoop,
        author: {
          ...b.zoop.author,
          avatar: await resolveAvatar(b.zoop.author.avatar),
        },
        bookmarked: true,
        mediaUrls: await mediaUrls(b.zoop.media),
      }))
    );

    return NextResponse.json({ items });
  } catch (error) {
    console.error("Bookmarks fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch bookmarks" }, { status: 500 });
  }
}

// POST /api/bookmarks — toggle bookmark on a zoop
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const { zoopId } = await req.json();
    if (!zoopId || typeof zoopId !== "string") {
      return NextResponse.json({ error: "zoopId is required" }, { status: 400 });
    }

    const existing = await prisma.bookmark.findUnique({
      where: { userId_zoopId: { userId, zoopId } },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return NextResponse.json({ bookmarked: false });
    }

    await prisma.bookmark.create({ data: { userId, zoopId } });
    return NextResponse.json({ bookmarked: true });
  } catch (error) {
    console.error("Bookmark toggle error:", error);
    return NextResponse.json({ error: "Failed to toggle bookmark" }, { status: 500 });
  }
}

// DELETE /api/bookmarks — clear all bookmarks for the signed-in user
export async function DELETE() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.bookmark.deleteMany({
      where: { userId: session.user.id },
    });

    return NextResponse.json({ cleared: true });
  } catch (error) {
    console.error("Bookmarks clear error:", error);
    return NextResponse.json({ error: "Failed to clear bookmarks" }, { status: 500 });
  }
}
