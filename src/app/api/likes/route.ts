import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// POST /api/likes — toggle like on a zoop
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const { zoopId } = await req.json();
    if (!zoopId || typeof zoopId !== "string") {
      return NextResponse.json({ error: "zoopId is required" }, { status: 400 });
    }

    const existing = await prisma.like.findUnique({
      where: { userId_zoopId: { userId, zoopId } },
    });

    if (existing) {
      const [, updated] = await prisma.$transaction([
        prisma.like.delete({ where: { id: existing.id } }),
        prisma.zoop.update({
          where: { id: zoopId },
          data: { likeCount: { decrement: 1 } },
          select: { likeCount: true },
        }),
      ]);
      return NextResponse.json({ liked: false, likeCount: Math.max(0, updated.likeCount) });
    }

    const [, updated] = await prisma.$transaction([
      prisma.like.create({ data: { userId, zoopId } }),
      prisma.zoop.update({
        where: { id: zoopId },
        data: { likeCount: { increment: 1 } },
        select: { likeCount: true, authorId: true },
      }),
    ]);

    if (updated.authorId !== userId) {
      await prisma.notification.create({
        data: {
          type: "LIKE",
          recipientId: updated.authorId,
          actorId: userId,
          zoopId,
        },
      });
    }

    return NextResponse.json({ liked: true, likeCount: updated.likeCount });
  } catch (error) {
    console.error("Like error:", error);
    return NextResponse.json({ error: "Failed to toggle like" }, { status: 500 });
  }
}
