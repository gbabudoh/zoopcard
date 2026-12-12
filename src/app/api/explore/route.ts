import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";
import { getHiddenUserRelations } from "@/lib/safety-relations";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

export async function GET() {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;

    const { allHiddenIds } = await getHiddenUserRelations(currentUserId);
    const excludeIds = currentUserId
      ? Array.from(new Set([currentUserId, ...allHiddenIds]))
      : [];

    const [users, recentZoops, myFollows] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: "USER",
          status: "ACTIVE",
          ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          id: true,
          username: true,
          displayName: true,
          avatar: true,
          bio: true,
          verified: true,
          _count: { select: { followers: true, zoops: true } },
        },
      }),
      prisma.zoop.findMany({
        where: { archived: false },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { content: true },
      }),
      currentUserId
        ? prisma.follow.findMany({
            where: { followerId: currentUserId },
            select: { followingId: true },
          })
        : Promise.resolve([]),
    ]);

    const followingSet = new Set(myFollows.map((f) => f.followingId));

    // Extract real hashtags from live zoops
    const tagCounts = new Map<string, number>();
    for (const z of recentZoops) {
      const matches = z.content.match(/#[a-zA-Z0-9_]+/g);
      if (!matches) continue;
      for (const raw of matches) {
        const tag = raw.slice(1);
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }

    const trends = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag, count]) => ({
        tag,
        count,
      }));

    const creators = await Promise.all(
      users.map(async (u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        avatar: await resolveAvatar(u.avatar),
        bio: u.bio,
        verified: u.verified,
        followersCount: u._count.followers,
        zoopsCount: u._count.zoops,
        following: followingSet.has(u.id),
      }))
    );

    return NextResponse.json({ trends, creators });
  } catch (error) {
    console.error("Explore error:", error);
    return NextResponse.json({ error: "Failed to load explore data" }, { status: 500 });
  }
}
