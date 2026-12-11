import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl, mediaUrls } from "@/lib/imgproxy";
import { isOwnedKey } from "@/lib/s3";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { isSafeExternalUrl } from "@/lib/url-security";

async function resolveImageField(value: string | null | undefined): Promise<string | null> {
  if (!value) return null;
  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:image/")
  ) {
    return value;
  }
  return mediaUrl(value);
}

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
          avatar: true,
          coverImage: true,
          bio: true,
          headline: true,
          website: true,
          countryCode: true,
          city: true,
          verified: true,
          dmPolicy: true,
          showOnlineStatus: true,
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

    const [avatarUrl, coverUrl] = await Promise.all([
      resolveImageField(user.avatar),
      resolveImageField(user.coverImage),
    ]);

    const zoops = await Promise.all(
      myZoops.map(async (z) => ({
        id: z.id,
        content: z.content,
        media: z.media,
        mediaUrls: await mediaUrls(z.media),
        author: {
          ...z.author,
          avatar: await resolveImageField(z.author.avatar),
        },
        cardType: z.cardType,
        cardCount: z.cardCount,
        likeCount: z.likeCount,
        rezoopCount: z.rezoopCount,
        viewCount: z.viewCount,
        isRezoop: z.isRezoop,
        archived: z.archived,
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
        author: {
          ...z.author,
          avatar: await resolveImageField(z.author.avatar),
        },
        cardType: z.cardType,
        cardCount: z.cardCount,
        likeCount: z.likeCount,
        rezoopCount: z.rezoopCount,
        viewCount: z.viewCount,
        isRezoop: z.isRezoop,
        archived: z.archived,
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
        avatar: avatarUrl,
        coverImage: coverUrl,
        bio: user.bio ?? "",
        headline: user.headline ?? "",
        website: user.website ?? "",
        countryCode: user.countryCode ?? "",
        city: user.city ?? "",
        verified: user.verified,
        dmPolicy: user.dmPolicy,
        showOnlineStatus: user.showOnlineStatus,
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

    const rl = checkRateLimit(`profile-patch:${userId}`, 20, 60_000);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterSec);
    }

    const body = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    // Mass-assignment protection: reject attempts to tamper with privileged fields
    const FORBIDDEN_FIELDS = ["role", "permissions", "verified", "status", "strikeCount", "riskScore", "sessionVersion", "id"];
    if (FORBIDDEN_FIELDS.some((k) => k in body)) {
      return NextResponse.json({ error: "Forbidden field in payload" }, { status: 403 });
    }

    const {
      displayName,
      username,
      bio,
      headline,
      website,
      countryCode,
      city,
      avatar,
      coverImage,
      dmPolicy,
      showOnlineStatus,
    } = body;
    const validDmPolicy =
      dmPolicy === "MUTUALS" || dmPolicy === "FOLLOWING" || dmPolicy === "EVERYONE"
        ? dmPolicy
        : undefined;

    const actorId: string = userId;

    function isValidImageInput(val: unknown): val is string | null {
      if (val === null) return true;
      if (typeof val !== "string" || !val) return false;
      if (val.startsWith("data:image/")) return val.length <= 2_000_000;
      if (val.startsWith("https://") || val.startsWith("http://")) return isSafeExternalUrl(val);
      return isOwnedKey(val, actorId);
    }

    if (avatar !== undefined && !isValidImageInput(avatar)) {
      return NextResponse.json({ error: "Invalid avatar image" }, { status: 400 });
    }
    if (coverImage !== undefined && !isValidImageInput(coverImage)) {
      return NextResponse.json({ error: "Invalid cover image" }, { status: 400 });
    }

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

    let cleanWebsite: string | null | undefined;
    if (website !== undefined) {
      if (website === null || (typeof website === "string" && !website.trim())) {
        cleanWebsite = null;
      } else if (typeof website === "string") {
        const rawSite = website.trim().slice(0, 200);
        const withProtocol = /^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`;
        if (!isSafeExternalUrl(withProtocol)) {
          return NextResponse.json(
            { error: "Please enter a valid http(s) website URL." },
            { status: 400 }
          );
        }
        cleanWebsite = withProtocol;
      } else {
        return NextResponse.json({ error: "Invalid website URL." }, { status: 400 });
      }
    }

    let cleanCountryCode: string | null | undefined;
    if (countryCode !== undefined) {
      if (countryCode === null || (typeof countryCode === "string" && !countryCode.trim())) {
        cleanCountryCode = null;
      } else if (typeof countryCode === "string" && /^[A-Za-z]{2}$/.test(countryCode.trim())) {
        cleanCountryCode = countryCode.trim().toUpperCase();
      } else {
        return NextResponse.json({ error: "Invalid country code." }, { status: 400 });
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
        ...(headline !== undefined
          ? {
              headline:
                typeof headline === "string" && headline.trim()
                  ? headline.trim().slice(0, 80)
                  : null,
            }
          : {}),
        ...(cleanWebsite !== undefined ? { website: cleanWebsite } : {}),
        ...(cleanCountryCode !== undefined ? { countryCode: cleanCountryCode } : {}),
        ...(city !== undefined
          ? {
              city:
                typeof city === "string" && city.trim()
                  ? city.trim().slice(0, 60)
                  : null,
            }
          : {}),
        ...(avatar !== undefined ? { avatar } : {}),
        ...(coverImage !== undefined ? { coverImage } : {}),
        ...(validDmPolicy ? { dmPolicy: validDmPolicy } : {}),
        ...(typeof showOnlineStatus === "boolean" ? { showOnlineStatus } : {}),
      },
      select: {
        displayName: true,
        username: true,
        bio: true,
        headline: true,
        website: true,
        countryCode: true,
        city: true,
        avatar: true,
        coverImage: true,
        dmPolicy: true,
        showOnlineStatus: true,
      },
    });

    return NextResponse.json({
      profile: {
        ...updated,
        avatar: await resolveImageField(updated.avatar),
        coverImage: await resolveImageField(updated.coverImage),
      },
    });
  } catch (error) {
    console.error("Profile PATCH error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
