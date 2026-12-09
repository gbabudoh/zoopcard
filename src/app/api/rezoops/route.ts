import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// POST /api/rezoops — increment/toggle re-zoop on a zoop
export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const { zoopId, active } = await req.json();
    if (!zoopId || typeof zoopId !== "string") {
      return NextResponse.json({ error: "zoopId is required" }, { status: 400 });
    }

    const delta = active === false ? -1 : 1;
    const updated = await prisma.zoop.update({
      where: { id: zoopId },
      data: { rezoopCount: delta > 0 ? { increment: 1 } : { decrement: 1 } },
      select: { rezoopCount: true, authorId: true },
    });

    if (delta > 0 && updated.authorId !== userId) {
      await prisma.notification.create({
        data: {
          type: "REZOOP",
          recipientId: updated.authorId,
          actorId: userId,
          zoopId,
        },
      });
    }

    return NextResponse.json({
      rezooped: delta > 0,
      rezoopCount: Math.max(0, updated.rezoopCount),
    });
  } catch (error) {
    console.error("Rezoop error:", error);
    return NextResponse.json({ error: "Failed to re-zoop" }, { status: 500 });
  }
}
