import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";
import { screenTextForViolations } from "@/lib/safety";
import { extractMetaFromHeaders, isIpBlocked } from "@/lib/security.server";
import { sendDirectMessageAlertEmail } from "@/lib/mailer";
import { isUserOnline } from "@/lib/presence";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { isBlockedBetween } from "@/lib/safety-relations";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/messages — list active conversations & message requests (or countOnly=1 for badge)
export async function GET(req: Request) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get("countOnly") === "1") {
      const rows = await prisma.conversationParticipant.findMany({
        where: {
          userId: currentUserId,
          conversation: { status: { in: ["ACTIVE", "REQUEST"] } },
        },
        select: {
          lastReadAt: true,
          conversation: {
            select: {
              status: true,
              initiatorId: true,
              participants: {
                where: { userId: { not: currentUserId } },
                select: { user: { select: { status: true } } },
              },
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { senderId: true, createdAt: true },
              },
            },
          },
        },
      });

      let unreadCount = 0;
      let requestCount = 0;
      for (const p of rows) {
        const other = p.conversation.participants[0];
        if (!other || other.user.status !== "ACTIVE") continue;
        if (p.conversation.status === "REQUEST" && p.conversation.initiatorId !== currentUserId) {
          requestCount += 1;
          continue;
        }
        const lastMsg = p.conversation.messages[0];
        if (
          p.conversation.status === "ACTIVE" &&
          lastMsg &&
          lastMsg.senderId !== currentUserId &&
          (!p.lastReadAt || lastMsg.createdAt > p.lastReadAt)
        ) {
          unreadCount += 1;
        }
      }

      return NextResponse.json({
        unreadCount,
        requestCount,
        totalUnreadCount: unreadCount + requestCount,
      });
    }

    const [currentUser, participations, myFollows, myFollowers] = await Promise.all([
      prisma.user.findUnique({
        where: { id: currentUserId },
        select: { dmPolicy: true },
      }),
      prisma.conversationParticipant.findMany({
        where: {
          userId: currentUserId,
          conversation: { status: { in: ["ACTIVE", "REQUEST"] } },
        },
        orderBy: { conversation: { lastMessageAt: "desc" } },
        include: {
          conversation: {
            include: {
              participants: {
                include: {
                  user: {
                    select: {
                      id: true,
                      username: true,
                      displayName: true,
                      avatar: true,
                      verified: true,
                      status: true,
                      showOnlineStatus: true,
                      lastActiveAt: true,
                    },
                  },
                },
              },
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { senderId: true, createdAt: true },
              },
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

    const conversations = await Promise.all(
      participations.map(async (p) => {
        const conv = p.conversation;
        const otherPart = conv.participants.find((part) => part.userId !== currentUserId);
        if (!otherPart || otherPart.user.status !== "ACTIVE") return null;

        const lastMsg = conv.messages[0];
        const isUnread =
          Boolean(lastMsg) &&
          lastMsg.senderId !== currentUserId &&
          (!p.lastReadAt || lastMsg.createdAt > p.lastReadAt);

        const youFollow = followingSet.has(otherPart.user.id);
        const followsYou = followerSet.has(otherPart.user.id);

        return {
          id: conv.id,
          status: conv.status,
          initiatorId: conv.initiatorId,
          requestDirection:
            conv.status === "REQUEST"
              ? conv.initiatorId === currentUserId
                ? "outgoing"
                : "incoming"
              : null,
          lastMessageAt: conv.lastMessageAt.toISOString(),
          lastMessagePreview: conv.lastMessagePreview ?? "",
          unread: isUnread,
          blockedByMe: p.isBlocked,
          blockedByOther: otherPart.isBlocked,
          otherUser: {
            id: otherPart.user.id,
            username: otherPart.user.username,
            displayName: otherPart.user.displayName,
            avatar: await resolveAvatar(otherPart.user.avatar),
            verified: otherPart.user.verified,
            isOnline: isUserOnline(otherPart.user.showOnlineStatus, otherPart.user.lastActiveAt),
            youFollow,
            followsYou,
            isMutual: youFollow && followsYou,
          },
        };
      })
    );

    const items = conversations.filter((c): c is NonNullable<typeof c> => c !== null);
    const unreadCount = items.filter((c) => c.status === "ACTIVE" && c.unread).length;
    const requestCount = items.filter(
      (c) => c.status === "REQUEST" && c.requestDirection === "incoming"
    ).length;

    return NextResponse.json({
      conversations: items,
      dmPolicy: currentUser?.dmPolicy ?? "MUTUALS",
      unreadCount,
      requestCount,
    });
  } catch (error) {
    console.error("Messages GET error:", error);
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

// POST /api/messages — start a conversation or send initial message
export async function POST(req: Request) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const meta = extractMetaFromHeaders(req.headers);
    if (await isIpBlocked(meta.ipAddress)) {
      return NextResponse.json({ error: "Your IP address is blocked." }, { status: 403 });
    }

    const rl = checkRateLimit(`dm-post:${currentUserId}`, 30, 60_000);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterSec);
    }

    const { targetUserId, content } = await req.json();
    if (!targetUserId || typeof targetUserId !== "string") {
      return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
    }
    if (targetUserId === currentUserId) {
      return NextResponse.json({ error: "Cannot message yourself" }, { status: 400 });
    }

    const cleanContent = typeof content === "string" ? content.trim() : "";
    if (cleanContent.length > 1000) {
      return NextResponse.json({ error: "Message exceeds 1000 characters" }, { status: 400 });
    }
    if (cleanContent) {
      const safety = screenTextForViolations(cleanContent);
      if (safety.blocked) {
        return NextResponse.json(
          { error: safety.reason ?? "Message violates platform safety policy." },
          { status: 422 }
        );
      }
    }

    const [targetUser, senderUser] = await Promise.all([
      prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, status: true, dmPolicy: true, email: true, displayName: true },
      }),
      prisma.user.findUnique({
        where: { id: currentUserId },
        select: { displayName: true, username: true },
      }),
    ]);
    if (!targetUser || targetUser.status !== "ACTIVE") {
      return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
    }
    if (await isBlockedBetween(currentUserId, targetUserId)) {
      return NextResponse.json(
        { error: "You cannot message this user." },
        { status: 403 }
      );
    }

    // Check existing 1-on-1 conversation
    const existing = await prisma.conversation.findFirst({
      where: {
        AND: [
          { participants: { some: { userId: currentUserId } } },
          { participants: { some: { userId: targetUserId } } },
        ],
      },
      include: {
        participants: true,
        _count: { select: { messages: true } },
      },
    });

    if (existing) {
      const myPart = existing.participants.find((p) => p.userId === currentUserId);
      const otherPart = existing.participants.find((p) => p.userId === targetUserId);
      if (myPart?.isBlocked || otherPart?.isBlocked || existing.status === "DECLINED") {
        return NextResponse.json(
          { error: "You cannot send messages in this conversation." },
          { status: 403 }
        );
      }

      if (cleanContent) {
        if (
          existing.status === "REQUEST" &&
          existing.initiatorId === currentUserId &&
          existing._count.messages >= 1
        ) {
          return NextResponse.json(
            { error: "Wait for this user to accept your message request before sending more." },
            { status: 403 }
          );
        }

        const now = new Date();
        const [message] = await prisma.$transaction([
          prisma.directMessage.create({
            data: {
              conversationId: existing.id,
              senderId: currentUserId,
              content: cleanContent,
            },
          }),
          prisma.conversation.update({
            where: { id: existing.id },
            data: {
              lastMessageAt: now,
              lastMessagePreview: cleanContent.slice(0, 120),
            },
          }),
          prisma.conversationParticipant.update({
            where: {
              conversationId_userId: { conversationId: existing.id, userId: currentUserId },
            },
            data: { lastReadAt: now },
          }),
        ]);

        if (targetUser.email && senderUser) {
          const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL || "http://localhost:3000";
          void sendDirectMessageAlertEmail({
            to: targetUser.email,
            recipientName: targetUser.displayName,
            senderName: senderUser.displayName,
            senderUsername: senderUser.username,
            preview: cleanContent,
            conversationUrl: `${origin}/messages?c=${existing.id}`,
            isRequest: existing.status === "REQUEST",
          }).catch(() => {});
        }

        return NextResponse.json({
          conversationId: existing.id,
          status: existing.status,
          message,
        });
      }

      return NextResponse.json({
        conversationId: existing.id,
        status: existing.status,
      });
    }

    // Determine initial conversation status based on recipient dmPolicy & follow relationship
    const [iFollowTarget, targetFollowsMe] = await Promise.all([
      prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: currentUserId, followingId: targetUserId } },
        select: { id: true },
      }),
      prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: targetUserId, followingId: currentUserId } },
        select: { id: true },
      }),
    ]);

    const isMutual = Boolean(iFollowTarget && targetFollowsMe);
    let initialStatus: "ACTIVE" | "REQUEST" = "REQUEST";
    if (targetUser.dmPolicy === "EVERYONE") {
      initialStatus = "ACTIVE";
    } else if (targetUser.dmPolicy === "FOLLOWING" && targetFollowsMe) {
      initialStatus = "ACTIVE";
    } else if (targetUser.dmPolicy === "MUTUALS" && isMutual) {
      initialStatus = "ACTIVE";
    }

    const now = new Date();
    const created = await prisma.conversation.create({
      data: {
        initiatorId: currentUserId,
        status: initialStatus,
        lastMessageAt: now,
        lastMessagePreview: cleanContent ? cleanContent.slice(0, 120) : "",
        participants: {
          create: [
            { userId: currentUserId, lastReadAt: now },
            { userId: targetUserId, lastReadAt: null },
          ],
        },
        ...(cleanContent
          ? {
              messages: {
                create: {
                  senderId: currentUserId,
                  content: cleanContent,
                },
              },
            }
          : {}),
      },
      include: { messages: true },
    });

    if (cleanContent && targetUser.email && senderUser) {
      const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL || "http://localhost:3000";
      void sendDirectMessageAlertEmail({
        to: targetUser.email,
        recipientName: targetUser.displayName,
        senderName: senderUser.displayName,
        senderUsername: senderUser.username,
        preview: cleanContent,
        conversationUrl: `${origin}/messages?c=${created.id}`,
        isRequest: initialStatus === "REQUEST",
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        conversationId: created.id,
        status: created.status,
        message: created.messages[0] ?? null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Messages POST error:", error);
    return NextResponse.json({ error: "Failed to start conversation" }, { status: 500 });
  }
}
