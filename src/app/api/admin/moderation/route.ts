import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdminApi("MODERATE_CONTENT");
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const cardType = searchParams.get("cardType");

    const zoops = await prisma.zoop.findMany({
      where:
        cardType === "OPEN" ||
        cardType === "CLOSED" ||
        cardType === "CIRCLE" ||
        cardType === "DIRECT"
          ? { cardType }
          : undefined,
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            verified: true,
          },
        },
      },
    });

    return NextResponse.json({ zoops });
  } catch (error) {
    console.error("Admin moderation GET error:", error);
    return NextResponse.json({ error: "Failed to load content queue" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("MODERATE_CONTENT");
  if (errorResponse) return errorResponse;

  try {
    const { zoopId, reason } = await req.json();
    if (!zoopId || typeof zoopId !== "string") {
      return NextResponse.json({ error: "zoopId is required" }, { status: 400 });
    }

    const existing = await prisma.zoop.findUnique({
      where: { id: zoopId },
      select: { id: true, content: true, author: { select: { username: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Zoop not found" }, { status: 404 });
    }

    await prisma.zoop.delete({ where: { id: zoopId } });

    await logAudit({
      actorId: admin.id,
      action: "ZOOP_REMOVED",
      targetType: "Zoop",
      targetId: zoopId,
      details: `Removed @${existing.author.username}'s zoop${reason ? ` — Reason: ${reason}` : ""}`,
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Admin moderation DELETE error:", error);
    return NextResponse.json({ error: "Failed to remove zoop" }, { status: 500 });
  }
}
