import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { screenTextForViolations } from "@/lib/safety";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getHiddenUserRelations, isBlockedBetween } from "@/lib/safety-relations";

// GET /api/cards?zoopId=xxx — fetch card-rail for a zoop
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const zoopId = searchParams.get("zoopId");

    if (!zoopId) {
      return NextResponse.json({ error: "zoopId is required" }, { status: 400 });
    }

    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;

    const zoop = await prisma.zoop.findUnique({
      where: { id: zoopId },
      select: { id: true, cardType: true, authorId: true },
    });
    if (!zoop) {
      return NextResponse.json({ error: "Zoop not found" }, { status: 404 });
    }

    if (currentUserId && (await isBlockedBetween(currentUserId, zoop.authorId))) {
      return NextResponse.json({ cards: [] });
    }

    const { allHiddenIds } = await getHiddenUserRelations(currentUserId);
    const authorHiddenFilter =
      allHiddenIds.length > 0 ? { authorId: { notIn: allHiddenIds } } : {};

    // Server-side gating: never leak CIRCLE replies to non-followers
    if (zoop.cardType === "CIRCLE" && zoop.authorId !== currentUserId) {
      const follows = currentUserId
        ? await prisma.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: currentUserId,
                followingId: zoop.authorId,
              },
            },
            select: { id: true },
          })
        : null;
      if (!follows) {
        return NextResponse.json({ error: "Circle replies are for followers only." }, { status: 403 });
      }
    }

    const cards = await prisma.card.findMany({
      where: {
        zoopId,
        parentId: null,
        author: { status: "ACTIVE" },
        ...authorHiddenFilter,
      }, // top-level cards only
      orderBy: { createdAt: "asc" },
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
        replies: {
          where: { author: { status: "ACTIVE" }, ...authorHiddenFilter },
          orderBy: { createdAt: "asc" },
          take: 3,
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

    return NextResponse.json({ cards });
  } catch (error) {
    console.error("Cards error:", error);
    return NextResponse.json({ error: "Failed to fetch cards" }, { status: 500 });
  }
}

// POST /api/cards — post a card to a zoop's card-rail
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = checkRateLimit(`cards:${session.user.id}`, 30, 60_000);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterSec);
    }

    const { zoopId, content, parentId } = await req.json();

    if (!zoopId || !content?.trim()) {
      return NextResponse.json({ error: "zoopId and content are required" }, { status: 400 });
    }

    const safety = screenTextForViolations(content);
    if (safety.blocked) {
      return NextResponse.json(
        { error: safety.reason ?? "Reply violates platform safety policy." },
        { status: 422 }
      );
    }

    // Check the zoop exists and get its card type
    const zoop = await prisma.zoop.findUnique({
      where: { id: zoopId },
      select: { id: true, cardType: true, authorId: true },
    });

    if (!zoop) {
      return NextResponse.json({ error: "Zoop not found" }, { status: 404 });
    }

    if (await isBlockedBetween(session.user.id, zoop.authorId)) {
      return NextResponse.json(
        { error: "You cannot reply to this zoop." },
        { status: 403 }
      );
    }

    // Enforce card type rules
    if (zoop.cardType === "CLOSED" && zoop.authorId !== session.user.id) {
      const approval = await prisma.cardApproval.findUnique({
        where: {
          zoopId_userId: { zoopId, userId: session.user.id },
        },
      });

      if (!approval) {
        await prisma.cardApproval.create({
          data: {
            zoopId,
            userId: session.user.id,
            status: "PENDING",
            message: content.trim(),
          },
        });

        return NextResponse.json(
          {
            pendingApproval: true,
            message: "Request sent to the author for approval.",
          },
          { status: 202 }
        );
      }

      if (approval.status === "PENDING") {
        return NextResponse.json(
          {
            pendingApproval: true,
            message: "Your request is awaiting author approval.",
          },
          { status: 202 }
        );
      }

      if (approval.status === "DECLINED") {
        return NextResponse.json(
          { error: "The author declined card access on this closed thread." },
          { status: 403 }
        );
      }
    }

    if (zoop.cardType === "CIRCLE") {
      // Check if user follows the zoop author
      const isFollowing = await prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: session.user.id,
            followingId: zoop.authorId,
          },
        },
      });
      if (!isFollowing && zoop.authorId !== session.user.id) {
        return NextResponse.json(
          { error: "Only followers can reply to this zoop" },
          { status: 403 }
        );
      }
    }

    const card = await prisma.card.create({
      data: {
        content: content.trim(),
        zoopId,
        authorId: session.user.id,
        parentId: parentId || null,
        media: [],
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

    // Update card count on the zoop
    await prisma.zoop.update({
      where: { id: zoopId },
      data: { cardCount: { increment: 1 } },
    });

    if (zoop.authorId !== session.user.id) {
      await prisma.notification.create({
        data: {
          type: "CARD",
          recipientId: zoop.authorId,
          actorId: session.user.id,
          zoopId,
        },
      });
    }

    if (safety.flagged && safety.category) {
      await prisma.violationReport.create({
        data: {
          reporterId: session.user.id,
          targetUserId: session.user.id,
          zoopId,
          category: safety.category,
          severity: safety.severity ?? "MEDIUM",
          status: "OPEN",
          details: `SYSTEM AUTO-FLAG (Card-Rail): Matched terms (${safety.matchedTerms.join(", ")})`,
        },
      });
    }

    return NextResponse.json(card, { status: 201 });
  } catch (error) {
    console.error("Create card error:", error);
    return NextResponse.json({ error: "Failed to create card" }, { status: 500 });
  }
}
