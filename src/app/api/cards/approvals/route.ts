import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/cards/approvals — list pending closed-card approval requests for current user's zoops
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const approvals = await prisma.cardApproval.findMany({
      where: {
        zoop: { authorId: session.user.id },
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
            verified: true,
          },
        },
        zoop: {
          select: { id: true, content: true, cardType: true },
        },
      },
    });

    return NextResponse.json({ approvals });
  } catch (error) {
    console.error("Approvals fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch approvals" }, { status: 500 });
  }
}

// PATCH /api/cards/approvals — approve or decline a closed-card request
export async function PATCH(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { approvalId, status } = await req.json();
    if (!approvalId || (status !== "APPROVED" && status !== "DECLINED")) {
      return NextResponse.json(
        { error: "approvalId and valid status (APPROVED | DECLINED) are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.cardApproval.findUnique({
      where: { id: approvalId },
      include: { zoop: { select: { authorId: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Approval request not found" }, { status: 404 });
    }

    if (existing.zoop.authorId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.cardApproval.update({
      where: { id: approvalId },
      data: { status },
    });

    return NextResponse.json({ approval: updated });
  } catch (error) {
    console.error("Approval update error:", error);
    return NextResponse.json({ error: "Failed to update approval" }, { status: 500 });
  }
}
