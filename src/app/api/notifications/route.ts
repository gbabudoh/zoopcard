import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get("countOnly") === "1") {
      const [unreadNotifs, pendingApprovals] = await Promise.all([
        prisma.notification.count({
          where: { recipientId: userId, read: false },
        }),
        prisma.cardApproval.count({
          where: { zoop: { authorId: userId }, status: "PENDING" },
        }),
      ]);
      return NextResponse.json({
        unreadCount: unreadNotifs + pendingApprovals,
        pendingApprovals,
      });
    }

    const [notifs, approvals, myFollows] = await Promise.all([
      prisma.notification.findMany({
        where: { recipientId: userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          actor: {
            select: { id: true, username: true, displayName: true, verified: true },
          },
        },
      }),
      prisma.cardApproval.findMany({
        where: { zoop: { authorId: userId } },
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          user: { select: { id: true, username: true, displayName: true } },
        },
      }),
      prisma.follow.findMany({
        where: { followerId: userId },
        select: { followingId: true },
      }),
    ]);

    const followingSet = new Set(myFollows.map((f) => f.followingId));

    const approvalItems = approvals.map((a) => ({
      id: `approval-${a.id}`,
      kind: "request" as const,
      actorId: a.user.id,
      actorName: a.user.displayName,
      actorHandle: a.user.username,
      message: "requested to add a card to your Closed Card rail",
      snippet: a.message ?? undefined,
      createdAt: a.createdAt.toISOString(),
      unread: a.status === "PENDING",
      approvalStatus: a.status,
    }));

    const seenFollowActors = new Set<string>();
    const dedupedNotifs = notifs.filter((n) => {
      if (n.type !== "FOLLOW") return true;
      if (seenFollowActors.has(n.actor.id)) return false;
      seenFollowActors.add(n.actor.id);
      return true;
    });

    const notifItems = dedupedNotifs.map((n) => {
      const kindMap: Record<string, "like" | "rezoop" | "follow" | "mention" | "reply"> = {
        LIKE: "like",
        REZOOP: "rezoop",
        FOLLOW: "follow",
        MENTION: "mention",
        CARD: "reply",
      };
      const messageMap: Record<string, string> = {
        LIKE: "liked your zoop",
        REZOOP: "re-zooped your post",
        FOLLOW: "started following you",
        MENTION: "mentioned you in a zoop",
        CARD: "added a card to your rail",
      };
      return {
        id: n.id,
        kind: kindMap[n.type] ?? "reply",
        actorId: n.actor.id,
        actorName: n.actor.displayName,
        actorHandle: n.actor.username,
        message: messageMap[n.type] ?? "interacted with your zoop",
        createdAt: n.createdAt.toISOString(),
        unread: !n.read,
        followingBack: followingSet.has(n.actor.id),
      };
    });

    const items = [...approvalItems, ...notifItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({ items });
  } catch (error) {
    console.error("Notifications GET error:", error);
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { notificationId, markAll } = await req.json().catch(() => ({}));

    if (markAll) {
      await prisma.notification.updateMany({
        where: { recipientId: userId, read: false },
        data: { read: true },
      });
    } else if (notificationId && typeof notificationId === "string" && !notificationId.startsWith("approval-")) {
      await prisma.notification.updateMany({
        where: { id: notificationId, recipientId: userId },
        data: { read: true },
      });
    }

    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error("Notifications PATCH error:", error);
    return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { notificationId, clearAll } = await req.json().catch(() => ({}));

    if (clearAll) {
      await prisma.notification.deleteMany({
        where: { recipientId: userId },
      });
    } else if (
      notificationId &&
      typeof notificationId === "string" &&
      !notificationId.startsWith("approval-")
    ) {
      await prisma.notification.deleteMany({
        where: { id: notificationId, recipientId: userId },
      });
    } else {
      return NextResponse.json(
        { error: "Valid notificationId or clearAll is required" },
        { status: 400 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Notifications DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete notifications" }, { status: 500 });
  }
}
