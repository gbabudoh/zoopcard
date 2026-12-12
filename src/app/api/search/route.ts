import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl, mediaUrls } from "@/lib/imgproxy";

async function resolveAvatar(val: string | null | undefined): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}
import { extractMetaFromHeaders } from "@/lib/security";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";
import { getHiddenUserRelations } from "@/lib/safety-relations";

export async function GET(req: Request) {
  let release = () => {};
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;
    const meta = extractMetaFromHeaders(req.headers);
    const rl = enforceSecurityRateLimit({
      tier: "search",
      endpoint: "GET /api/search",
      ip: meta.ipAddress,
      userId: currentUserId,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";

    if (!q) {
      return NextResponse.json({ people: [], zoops: [] });
    }

    const { allHiddenIds } = await getHiddenUserRelations(currentUserId);

    const [peopleRows, zoopRows, myFollows] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: "USER",
          status: "ACTIVE",
          ...(allHiddenIds.length > 0 ? { id: { notIn: allHiddenIds } } : {}),
          OR: [
            { displayName: { contains: q, mode: "insensitive" } },
            { username: { contains: q, mode: "insensitive" } },
            { bio: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 20,
        select: {
          id: true,
          username: true,
          displayName: true,
          avatar: true,
          bio: true,
          verified: true,
          _count: { select: { followers: true } },
        },
      }),
      prisma.zoop.findMany({
        where: {
          archived: false,
          author: { status: "ACTIVE" },
          ...(allHiddenIds.length > 0 ? { authorId: { notIn: allHiddenIds } } : {}),
          OR: [
            { content: { contains: q, mode: "insensitive" } },
            { author: { username: { contains: q, mode: "insensitive" } } },
            { author: { displayName: { contains: q, mode: "insensitive" } } },
          ],
        },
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
          ...(currentUserId
            ? {
                likes: { where: { userId: currentUserId }, select: { id: true } },
                bookmarks: { where: { userId: currentUserId }, select: { id: true } },
              }
            : {}),
        },
      }),
      currentUserId
        ? prisma.follow.findMany({
            where: { followerId: currentUserId },
            select: { followingId: true },
          })
        : Promise.resolve([]),
    ]);

    const followingSet = new Set(myFollows.map((f) => f.followingId));

    const people = await Promise.all(
      peopleRows.map(async (p) => ({
        id: p.id,
        username: p.username,
        displayName: p.displayName,
        avatar: await resolveAvatar(p.avatar),
        bio: p.bio,
        verified: p.verified,
        followersCount: p._count.followers,
        following: followingSet.has(p.id),
      }))
    );

    const zoops = await Promise.all(
      zoopRows.map(async (zoop) => {
        const z = zoop as typeof zoop & {
          likes?: { id: string }[];
          bookmarks?: { id: string }[];
        };
        return {
          id: z.id,
          content: z.content,
          media: z.media,
          mediaUrls: await mediaUrls(z.media),
          author: {
            ...z.author,
            avatar: await resolveAvatar(z.author.avatar),
          },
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

    return NextResponse.json({ people, zoops }, { headers: rl.headers });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  } finally {
    release();
  }
}
