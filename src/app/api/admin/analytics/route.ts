import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

export async function GET() {
  const { errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  try {
    const [
      totalUsers,
      suspendedUsers,
      verifiedUsers,
      totalZoops,
      totalCards,
      pendingApprovals,
      cardTypeBreakdown,
      aggregates,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "SUSPENDED" } }),
      prisma.user.count({ where: { verified: true } }),
      prisma.zoop.count(),
      prisma.card.count(),
      prisma.cardApproval.count({ where: { status: "PENDING" } }),
      prisma.zoop.groupBy({
        by: ["cardType"],
        _count: { _all: true },
      }),
      prisma.zoop.aggregate({
        _sum: { likeCount: true, rezoopCount: true, viewCount: true },
      }),
    ]);

    return NextResponse.json({
      kpis: {
        totalUsers,
        suspendedUsers,
        verifiedUsers,
        totalZoops,
        totalCards,
        pendingApprovals,
        totalLikes: aggregates._sum.likeCount ?? 0,
        totalRezoops: aggregates._sum.rezoopCount ?? 0,
        totalViews: aggregates._sum.viewCount ?? 0,
      },
      cardTypeBreakdown: cardTypeBreakdown.map((row) => ({
        cardType: row.cardType,
        count: row._count._all,
      })),
    });
  } catch (error) {
    console.error("Admin analytics error:", error);
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
