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

    const [{ allHiddenIds }, myFollows] = await Promise.all([
      getHiddenUserRelations(currentUserId),
      currentUserId
        ? prisma.follow.findMany({
            where: { followerId: currentUserId },
            select: { followingId: true },
          })
        : Promise.resolve([]),
    ]);
    const followingIds = myFollows.map((f) => f.followingId);
    const followingSet = new Set(followingIds);
    const excludeIds = currentUserId
      ? Array.from(new Set([currentUserId, ...allHiddenIds]))
      : [];
    const suggestionExcludeIds = Array.from(new Set([...excludeIds, ...followingIds]));

    const userSelect = {
      id: true,
      username: true,
      displayName: true,
      avatar: true,
      bio: true,
      verified: true,
      _count: { select: { followers: true, zoops: true } },
    } as const;

    const [users, suggestionRows, recentZoops] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: "USER",
          status: "ACTIVE",
          ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: userSelect,
      }),
      prisma.user.findMany({
        where: {
          role: "USER",
          status: "ACTIVE",
          ...(suggestionExcludeIds.length > 0 ? { id: { notIn: suggestionExcludeIds } } : {}),
        },
        orderBy: [
          { zoops: { _count: "desc" } },
          { followers: { _count: "desc" } },
          { createdAt: "desc" },
        ],
        take: 6,
        select: userSelect,
      }),
      prisma.zoop.findMany({
        where: {
          archived: false,
          author: { status: "ACTIVE" },
          ...(allHiddenIds.length > 0 ? { authorId: { notIn: allHiddenIds } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { content: true },
      }),
    ]);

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

    const formatUser = async (u: (typeof users)[number]) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      avatar: await resolveAvatar(u.avatar),
      bio: u.bio,
      verified: u.verified,
      followersCount: u._count.followers,
      zoopsCount: u._count.zoops,
      following: followingSet.has(u.id),
    });

    const [creators, suggestions] = await Promise.all([
      Promise.all(users.map(formatUser)),
      Promise.all(suggestionRows.map(formatUser)),
    ]);

    return NextResponse.json({ trends, creators, suggestions });
  } catch (error) {
    console.error("Explore error:", error);
    return NextResponse.json({ error: "Failed to load explore data" }, { status: 500 });
  }
}
