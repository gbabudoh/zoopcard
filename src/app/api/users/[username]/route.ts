import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl, mediaUrls } from "@/lib/imgproxy";
import { isUserOnline } from "@/lib/presence";
import { extractMetaFromHeaders } from "@/lib/security";
import { countryCodeToName } from "@/lib/country-flag";
import { getHiddenUserRelations } from "@/lib/safety-relations";

async function resolveImage(val: string | null | undefined): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

export async function GET(
  req: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;

    const { username } = await context.params;
    const cleanUsername = decodeURIComponent(username).trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: { username: { equals: cleanUsername, mode: "insensitive" } },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        headline: true,
        website: true,
        countryCode: true,
        city: true,
        avatar: true,
        coverImage: true,
        verified: true,
        status: true,
        showOnlineStatus: true,
        lastActiveAt: true,
        createdAt: true,
        _count: { select: { followers: true, following: true, zoops: true } },
      },
    });

    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Record profile view (throttled to once per 30 mins per viewer)
    if (currentUserId !== user.id) {
      try {
        const meta = extractMetaFromHeaders(req.headers);
        const isoCode = /^[A-Z]{2}$/i.test(meta.country) ? meta.country.toUpperCase() : null;
        const countryName = isoCode ? countryCodeToName(isoCode, meta.country) : meta.country;
        const cityName = meta.city && meta.city !== "Unknown" ? meta.city : null;
        const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);

        const recentView = currentUserId
          ? await prisma.profileView.findFirst({
              where: {
                profileUserId: user.id,
                viewerId: currentUserId,
                createdAt: { gte: thirtyMinsAgo },
              },
              select: { id: true },
            })
          : null;

        if (!recentView) {
          await prisma.profileView.create({
            data: {
              profileUserId: user.id,
              viewerId: currentUserId,
              countryCode: isoCode,
              country: countryName,
              city: cityName,
            },
          });
        }
      } catch {
        // Non-blocking: never fail profile load if view logging fails.
      }
    }

    const { mutedIds, blockedByMeIds, blockedMeIds } =
      await getHiddenUserRelations(currentUserId);
    const isMuted = mutedIds.includes(user.id);
    const isBlocked = blockedByMeIds.includes(user.id);
    const blockedByOther = blockedMeIds.includes(user.id);
    const anyBlock = isBlocked || blockedByOther;

    const [followRecord, followsYouRecord, zoopRows, avatar, coverImage] = await Promise.all([
      currentUserId && currentUserId !== user.id
        ? prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: currentUserId,
                followingId: user.id,
              },
            },
            select: { id: true },
          })
        : Promise.resolve(null),
      currentUserId && currentUserId !== user.id
        ? prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: user.id,
                followingId: currentUserId,
              },
            },
            select: { id: true },
          })
        : Promise.resolve(null),
      anyBlock
        ? Promise.resolve([])
        : prisma.zoop.findMany({
        where: { authorId: user.id, archived: false },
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
      resolveImage(user.avatar),
      resolveImage(user.coverImage),
    ]);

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
            avatar,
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

    return NextResponse.json({
      profile: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        bio: user.bio ?? "",
        headline: user.headline ?? "",
        website: user.website ?? "",
        countryCode: user.countryCode ?? "",
        city: user.city ?? "",
        avatar,
        coverImage,
        verified: user.verified,
        isOnline: isUserOnline(user.showOnlineStatus, user.lastActiveAt),
        createdAt: user.createdAt.toISOString(),
        followers: user._count.followers,
        following: user._count.following,
        zoopCount: user._count.zoops,
        isFollowing: Boolean(followRecord),
        followsYou: Boolean(followsYouRecord),
        isMuted,
        isBlocked,
        blockedByOther,
        isSelf: currentUserId === user.id,
      },
      zoops,
    });
  } catch (error) {
    console.error("Public profile GET error:", error);
    return NextResponse.json({ error: "Failed to load user profile" }, { status: 500 });
  }
}
