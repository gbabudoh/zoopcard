import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrls } from "@/lib/imgproxy";

export async function GET() {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [user, myZoops, myLikes] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          bio: true,
          verified: true,
          createdAt: true,
          _count: { select: { followers: true, following: true, zoops: true } },
        },
      }),
      prisma.zoop.findMany({
        where: { authorId: userId },
        orderBy: { createdAt: "desc" },
        take: 30,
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
          likes: { where: { userId }, select: { id: true } },
          bookmarks: { where: { userId }, select: { id: true } },
        },
      }),
      prisma.like.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 30,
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
              bookmarks: { where: { userId }, select: { id: true } },
            },
          },
        },
      }),
    ]);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const zoops = await Promise.all(
      myZoops.map(async (z) => ({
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
        liked: z.likes.length > 0,
        bookmarked: z.bookmarks.length > 0,
      }))
    );

    const likedZoops = await Promise.all(
      myLikes.map(async ({ zoop: z }) => ({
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
        liked: true,
        bookmarked: z.bookmarks.length > 0,
      }))
    );

    return NextResponse.json({
      profile: {
        id: user.id,
        displayName: user.displayName,
        username: user.username,
        email: user.email,
        bio: user.bio ?? "",
        verified: user.verified,
        createdAt: user.createdAt.toISOString(),
        followers: user._count.followers,
        following: user._count.following,
        zoopCount: user._count.zoops,
      },
      zoops,
      likedZoops,
    });
  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { displayName, username, bio } = await req.json();

    let cleanUsername: string | undefined;
    if (typeof username === "string" && username.trim()) {
      cleanUsername = username
        .trim()
        .toLowerCase()
        .replace(/^@/, "")
        .replace(/[^a-z0-9_]/g, "");

      if (cleanUsername.length < 2) {
        return NextResponse.json(
          { error: "Username must be at least 2 characters (letters, numbers, underscores)." },
          { status: 400 }
        );
      }

      const taken = await prisma.user.findFirst({
        where: { username: cleanUsername, id: { not: userId } },
        select: { id: true },
      });
      if (taken) {
        return NextResponse.json(
          { error: `@${cleanUsername} is already taken.` },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(typeof displayName === "string" && displayName.trim()
          ? { displayName: displayName.trim().slice(0, 50) }
          : {}),
        ...(cleanUsername ? { username: cleanUsername.slice(0, 30) } : {}),
        ...(typeof bio === "string" ? { bio: bio.trim().slice(0, 160) } : {}),
      },
      select: { displayName: true, username: true, bio: true },
    });

    return NextResponse.json({ profile: updated });
  } catch (error) {
    console.error("Profile PATCH error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
