import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl, mediaUrls } from "@/lib/imgproxy";
import { isOwnedKey } from "@/lib/s3";
import { screenTextForViolations } from "@/lib/safety";
import { analyzeTextWithLocalAi } from "@/lib/ai-capture";
import { extractMetaFromHeaders, isIpBlocked, recordSecurityEvent } from "@/lib/security.server";
import { enforceSecurityRateLimit } from "@/lib/rate-limit";
import { extractVideoLinksFromText } from "@/lib/video-embed";
import { getHiddenUserRelations } from "@/lib/safety-relations";

// GET /api/zoops — fetch live feed
export async function GET(req: Request) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;

    const { searchParams } = new URL(req.url);
    const cursor = searchParams.get("cursor");
    const tab = searchParams.get("tab");
    const limit = Math.min(Number(searchParams.get("limit")) || 20, 50);

    let followedIds: string[] = [];
    const [{ allHiddenIds }, follows] = await Promise.all([
      getHiddenUserRelations(currentUserId),
      currentUserId
        ? prisma.follow.findMany({
            where: { followerId: currentUserId },
            select: { followingId: true },
          })
        : Promise.resolve([]),
    ]);
    followedIds = follows.map((f) => f.followingId);
    const hiddenSet = new Set(allHiddenIds);
    const visibleFollowedIds = followedIds.filter((id) => !hiddenSet.has(id));

    const circleGate = currentUserId
      ? {
          OR: [
            { cardType: { not: "CIRCLE" as const } },
            { authorId: { in: [currentUserId, ...visibleFollowedIds] } },
          ],
        }
      : { cardType: { not: "CIRCLE" as const } };

    const hiddenFilter =
      allHiddenIds.length > 0 ? { authorId: { notIn: allHiddenIds } } : {};

    const where =
      tab === "following" && currentUserId
        ? {
            archived: false,
            author: { status: "ACTIVE" as const },
            authorId: { in: [currentUserId, ...visibleFollowedIds] },
          }
        : {
            archived: false,
            author: { status: "ACTIVE" as const },
            ...hiddenFilter,
            ...circleGate,
          };

    const isTrending = tab === "trending";
    const algo = isTrending
      ? await prisma.algorithmConfig.findUnique({ where: { id: "default" } })
      : null;

    const zoops = await prisma.zoop.findMany({
      take: isTrending ? Math.max(limit * 3, 60) : limit + 1,
      where,
      ...(!isTrending && cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: isTrending
        ? [
            { cardCount: "desc" },
            { rezoopCount: "desc" },
            { likeCount: "desc" },
            { createdAt: "desc" },
          ]
        : { createdAt: "desc" },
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

    let hasMore = false;
    let page = zoops;
    if (isTrending) {
      const likeW = algo?.likeWeight ?? 1;
      const rezoopW = algo?.rezoopWeight ?? 2;
      const cardW = algo?.cardWeight ?? 3;
      const verifiedBoost = algo?.verifiedBoost ?? 1.2;
      const halfLife = Math.max(1, algo?.recencyHalfLifeHours ?? 24);
      const nowMs = Date.now();

      page = [...zoops]
        .sort((a, b) => {
          const ageA = Math.max(0, (nowMs - a.createdAt.getTime()) / 3_600_000);
          const ageB = Math.max(0, (nowMs - b.createdAt.getTime()) / 3_600_000);
          const engA = 1 + a.likeCount * likeW + a.rezoopCount * rezoopW + a.cardCount * cardW;
          const engB = 1 + b.likeCount * likeW + b.rezoopCount * rezoopW + b.cardCount * cardW;
          const scoreA =
            (engA * (a.author.verified ? verifiedBoost : 1)) /
            Math.pow(2, ageA / halfLife);
          const scoreB =
            (engB * (b.author.verified ? verifiedBoost : 1)) /
            Math.pow(2, ageB / halfLife);
          return scoreB - scoreA;
        })
        .slice(0, limit);
    } else {
      hasMore = zoops.length > limit;
      page = hasMore ? zoops.slice(0, limit) : zoops;
    }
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
          author: {
            ...z.author,
            avatar:
              z.author.avatar &&
              !z.author.avatar.startsWith("http") &&
              !z.author.avatar.startsWith("data:image/")
                ? await mediaUrl(z.author.avatar)
                : z.author.avatar,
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

    return NextResponse.json({ items, nextCursor });
  } catch (error) {
    console.error("Feed error:", error);
    return NextResponse.json({ error: "Failed to fetch feed" }, { status: 500 });
  }
}

// POST /api/zoops — create a zoop
export async function POST(req: Request) {
  let release = () => {};
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Hoisted so the narrowing survives inside the callback below.
    const userId = session.user.id;

    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json({ error: "Your IP address is blocked." }, { status: 403 });
    }

    const rl = enforceSecurityRateLimit({
      tier: "expensive",
      endpoint: "POST /api/zoops",
      ip: meta.ipAddress,
      userId,
    });
    if (!rl.allowed) return rl.response!;
    release = rl.release;

    const body = await req.json();
    const content = typeof body?.content === "string" ? body.content : "";
    const media = body?.media;
    const cardType =
      body?.cardType === "OPEN" || body?.cardType === "CLOSED" || body?.cardType === "CIRCLE"
        ? body.cardType
        : "OPEN";

    if (!content?.trim()) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }

    if (content.length > 500) {
      return NextResponse.json({ error: "Content exceeds 500 characters" }, { status: 400 });
    }

    const safety = screenTextForViolations(content);
    if (safety.blocked) {
      return NextResponse.json(
        { error: safety.reason ?? "Content violates platform safety policy." },
        { status: 422 }
      );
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

    const videoLinks = extractVideoLinksFromText(content);
    if ((keys.length > 0 || videoLinks.length > 0) && body?.copyrightConfirmed !== true) {
      return NextResponse.json(
        {
          error:
            "Please confirm you own the copyright or have permission to post these images, videos, or video links.",
        },
        { status: 400 }
      );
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

    const mentionMatches = Array.from(
      content.matchAll(/@([a-zA-Z0-9_]+)/g) as Iterable<RegExpMatchArray>
    ).map((m) => String(m[1]).toLowerCase());
    const uniqueMentions = Array.from(new Set(mentionMatches));
    if (uniqueMentions.length > 0) {
      const mentionedUsers = await prisma.user.findMany({
        where: {
          username: { in: uniqueMentions },
          id: { not: userId },
          status: "ACTIVE",
        },
        select: { id: true },
      });
      if (mentionedUsers.length > 0) {
        await prisma.notification.createMany({
          data: mentionedUsers.map((u) => ({
            type: "MENTION",
            recipientId: u.id,
            actorId: userId,
            zoopId: zoop.id,
          })),
        });
      }
    }

    const recentUserZoops = await prisma.zoop.findMany({
      where: { authorId: userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { content: true },
    });
    const aiCapture = analyzeTextWithLocalAi(
      content.trim(),
      recentUserZoops.map((z) => z.content)
    );

    if (safety.flagged && safety.category) {
      await prisma.violationReport.create({
        data: {
          reporterId: userId,
          targetUserId: userId,
          zoopId: zoop.id,
          category: safety.category,
          severity: safety.severity ?? "MEDIUM",
          status: "OPEN",
          details: `SYSTEM AUTO-FLAG: Matched terms (${safety.matchedTerms.join(", ")})`,
        },
      });
    } else if (aiCapture.riskScore >= 55 && aiCapture.categories[0]) {
      await prisma.violationReport.create({
        data: {
          reporterId: userId,
          targetUserId: userId,
          zoopId: zoop.id,
          category: aiCapture.categories[0],
          severity: aiCapture.riskScore >= 75 ? "HIGH" : "MEDIUM",
          status: "OPEN",
          details: `LOCAL AI CAPTURE: ${aiCapture.summary}`,
        },
      });
    }

    await recordSecurityEvent({
      userId,
      eventType: aiCapture.riskScore >= 40 ? "AI_RISK_CAPTURED" : "ZOOP_POSTED",
      meta,
      baseRisk: aiCapture.riskScore,
      aiSummary: aiCapture.summary,
      aiSignals: aiCapture.signals,
      metadata: `zoopId=${zoop.id}`,
    });

    return NextResponse.json(
      { ...zoop, mediaUrls: await mediaUrls(zoop.media) },
      { status: 201, headers: rl.headers }
    );
  } catch (error) {
    console.error("Create zoop error:", error);
    return NextResponse.json({ error: "Failed to create zoop" }, { status: 500 });
  } finally {
    release();
  }
}
