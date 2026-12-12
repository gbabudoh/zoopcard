import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";
import { isUserOnline } from "@/lib/presence";
import { isBlockedBetween } from "@/lib/safety-relations";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/follows?type=following|followers&userId=...
export async function GET(req: Request) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") === "followers" ? "followers" : "following";
    const rawUserId = searchParams.get("userId");
    const targetUserId = !rawUserId || rawUserId === "me" ? currentUserId : rawUserId;

    const [rows, myFollows, myFollowers] = await Promise.all([
      type === "following"
        ? prisma.follow.findMany({
            where: { followerId: targetUserId },
            orderBy: { createdAt: "desc" },
            include: {
              following: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatar: true,
                  bio: true,
                  verified: true,
                  showOnlineStatus: true,
                  lastActiveAt: true,
                },
              },
            },
          })
        : prisma.follow.findMany({
            where: { followingId: targetUserId },
            orderBy: { createdAt: "desc" },
            include: {
              follower: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatar: true,
                  bio: true,
                  verified: true,
                  showOnlineStatus: true,
                  lastActiveAt: true,
                },
              },
            },
          }),
      prisma.follow.findMany({
        where: { followerId: currentUserId },
        select: { followingId: true },
      }),
      prisma.follow.findMany({
        where: { followingId: currentUserId },
        select: { followerId: true },
      }),
    ]);

    const followingSet = new Set(myFollows.map((f) => f.followingId));
    const followerSet = new Set(myFollowers.map((f) => f.followerId));

    const users = await Promise.all(
      rows.map(async (row) => {
        const u =
          "following" in row
            ? row.following
            : (row as { follower: { id: string; username: string; displayName: string; avatar: string | null; bio: string | null; verified: boolean; showOnlineStatus: boolean; lastActiveAt: Date | null } }).follower;
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          bio: u.bio,
          verified: u.verified,
          avatar: await resolveAvatar(u.avatar),
          isOnline: isUserOnline(u.showOnlineStatus, u.lastActiveAt),
          following: followingSet.has(u.id),
          followsYou: followerSet.has(u.id),
          isSelf: u.id === currentUserId,
        };
      })
    );

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Follows GET error:", error);
    return NextResponse.json({ error: "Failed to load follow list" }, { status: 500 });
  }
}

// POST /api/follows — toggle follow on another user
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const followerId = session.user.id;

    const { targetUserId } = await req.json();
    if (!targetUserId || typeof targetUserId !== "string") {
      return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
    }
    if (targetUserId === followerId) {
      return NextResponse.json({ error: "Cannot follow yourself" }, { status: 400 });
    }

    if (await isBlockedBetween(followerId, targetUserId)) {
      return NextResponse.json(
        { error: "You cannot follow this user." },
        { status: 403 }
      );
    }

    const existing = await prisma.follow.findUnique({
      where: { followerId_followingId: { followerId, followingId: targetUserId } },
    });

    if (existing) {
      await prisma.$transaction([
        prisma.follow.delete({ where: { id: existing.id } }),
        prisma.notification.deleteMany({
          where: {
            type: "FOLLOW",
            recipientId: targetUserId,
            actorId: followerId,
          },
        }),
      ]);
      return NextResponse.json({ following: false });
    }

    await prisma.$transaction([
      prisma.follow.create({
        data: { followerId, followingId: targetUserId },
      }),
      prisma.notification.deleteMany({
        where: {
          type: "FOLLOW",
          recipientId: targetUserId,
          actorId: followerId,
        },
      }),
      prisma.notification.create({
        data: {
          type: "FOLLOW",
          recipientId: targetUserId,
          actorId: followerId,
        },
      }),
    ]);

    return NextResponse.json({ following: true });
  } catch (error) {
    console.error("Follow toggle error:", error);
    return NextResponse.json({ error: "Failed to toggle follow" }, { status: 500 });
  }
}
