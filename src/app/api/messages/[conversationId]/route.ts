import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";
import { screenTextForViolations } from "@/lib/safety";
import { extractMetaFromHeaders, isIpBlocked } from "@/lib/security";
import { sendDirectMessageAlertEmail } from "@/lib/mailer";
import { isUserOnline } from "@/lib/presence";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/messages/[conversationId] — load messages & mark active thread read
export async function GET(
  _req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId } = await context.params;
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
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
                showOnlineStatus: true,
                lastActiveAt: true,
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
          take: 100,
        },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const myPart = conversation.participants.find((p) => p.userId === currentUserId);
    const otherPart = conversation.participants.find((p) => p.userId !== currentUserId);
    if (!myPart || !otherPart) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Only send read receipts once a conversation is ACTIVE (privacy protection for requests)
    if (conversation.status === "ACTIVE") {
      await prisma.conversationParticipant.update({
        where: { id: myPart.id },
        data: { lastReadAt: new Date() },
      });
    }

    const [youFollow, followsYou] = await Promise.all([
      prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: currentUserId,
            followingId: otherPart.userId,
          },
        },
        select: { id: true },
      }),
      prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: otherPart.userId,
            followingId: currentUserId,
          },
        },
        select: { id: true },
      }),
    ]);

    if (otherPart.user.email) {
      const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL || "http://localhost:3000";
      void sendDirectMessageAlertEmail({
        to: otherPart.user.email,
        recipientName: otherPart.user.displayName,
        senderName: myPart.user.displayName,
        senderUsername: myPart.user.username,
        preview: cleanContent,
        conversationUrl: `${origin}/messages?c=${conversationId}`,
        isRequest: false,
      }).catch(() => {});
    }

    return NextResponse.json({
      conversation: {
        id: conversation.id,
        status: conversation.status,
        initiatorId: conversation.initiatorId,
        requestDirection:
          conversation.status === "REQUEST"
            ? conversation.initiatorId === currentUserId
              ? "outgoing"
              : "incoming"
            : null,
        blockedByMe: myPart.isBlocked,
        blockedByOther: otherPart.isBlocked,
        otherUser: {
          id: otherPart.user.id,
          username: otherPart.user.username,
          displayName: otherPart.user.displayName,
          avatar: await resolveAvatar(otherPart.user.avatar),
          verified: otherPart.user.verified,
          isOnline: isUserOnline(otherPart.user.showOnlineStatus, otherPart.user.lastActiveAt),
          youFollow: Boolean(youFollow),
          followsYou: Boolean(followsYou),
          isMutual: Boolean(youFollow && followsYou),
        },
      },
      messages: conversation.messages.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
        isMine: m.senderId === currentUserId,
      })),
    });
  } catch (error) {
    console.error("Conversation GET error:", error);
    return NextResponse.json({ error: "Failed to load conversation" }, { status: 500 });
  }
}

// POST /api/messages/[conversationId] — send a message in this conversation
export async function POST(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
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

    const rl = checkRateLimit(`dm-reply:${currentUserId}`, 40, 60_000);
    if (!rl.allowed) {
      return rateLimitResponse(rl.retryAfterSec);
    }

    const { conversationId } = await context.params;
    const { content } = await req.json();
    const cleanContent = typeof content === "string" ? content.trim() : "";

    if (!cleanContent) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }
    if (cleanContent.length > 1000) {
      return NextResponse.json({ error: "Message exceeds 1000 characters" }, { status: 400 });
    }

    const safety = screenTextForViolations(cleanContent);
    if (safety.blocked) {
      return NextResponse.json(
        { error: safety.reason ?? "Message violates platform safety policy." },
        { status: 422 }
      );
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: {
          include: {
            user: {
              select: { id: true, email: true, displayName: true, username: true },
            },
          },
        },
        _count: { select: { messages: true } },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const myPart = conversation.participants.find((p) => p.userId === currentUserId);
    const otherPart = conversation.participants.find((p) => p.userId !== currentUserId);
    if (!myPart || !otherPart) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (myPart.isBlocked || otherPart.isBlocked || conversation.status === "DECLINED") {
      return NextResponse.json(
        { error: "Messaging is disabled for this conversation." },
        { status: 403 }
      );
    }

    // Anti-spam gate: initiator can only send 1 intro message until recipient accepts
    if (
      conversation.status === "REQUEST" &&
      conversation.initiatorId === currentUserId &&
      conversation._count.messages >= 1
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
          conversationId,
          senderId: currentUserId,
          content: cleanContent,
        },
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: {
          // If the recipient replies directly to a request, auto-activate it
          ...(conversation.status === "REQUEST" && conversation.initiatorId !== currentUserId
            ? { status: "ACTIVE" }
            : {}),
          lastMessageAt: now,
          lastMessagePreview: cleanContent.slice(0, 120),
        },
      }),
      prisma.conversationParticipant.update({
        where: { id: myPart.id },
        data: { lastReadAt: now },
      }),
    ]);

    if (otherPart.user.email) {
      const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL || "http://localhost:3000";
      void sendDirectMessageAlertEmail({
        to: otherPart.user.email,
        recipientName: otherPart.user.displayName,
        senderName: myPart.user.displayName,
        senderUsername: myPart.user.username,
        preview: cleanContent,
        conversationUrl: `${origin}/messages?c=${conversationId}`,
        isRequest: false,
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        message: {
          id: message.id,
          senderId: message.senderId,
          content: message.content,
          createdAt: message.createdAt.toISOString(),
          isMine: true,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Message send error:", error);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}

// PATCH /api/messages/[conversationId] — accept, decline, block, or unblock
export async function PATCH(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId } = await context.params;
    const { action } = await req.json();

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true },
    });
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const myPart = conversation.participants.find((p) => p.userId === currentUserId);
    if (!myPart) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (action === "accept" || action === "decline") {
      if (conversation.initiatorId === currentUserId) {
        return NextResponse.json(
          { error: "Only the recipient can accept or decline a request." },
          { status: 403 }
        );
      }
      const nextStatus = action === "accept" ? "ACTIVE" : "DECLINED";
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { status: nextStatus },
      });
      if (action === "accept") {
        await prisma.conversationParticipant.update({
          where: { id: myPart.id },
          data: { lastReadAt: new Date() },
        });
      }
      return NextResponse.json({ status: nextStatus });
    }

    if (action === "block" || action === "unblock") {
      const blocked = action === "block";
      await prisma.conversationParticipant.update({
        where: { id: myPart.id },
        data: { isBlocked: blocked },
      });
      return NextResponse.json({ blockedByMe: blocked });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Conversation PATCH error:", error);
    return NextResponse.json({ error: "Failed to update conversation" }, { status: 500 });
  }
}
