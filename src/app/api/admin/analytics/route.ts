import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { ONLINE_WINDOW_MS } from "@/lib/presence";

export async function GET() {
  const { errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  try {
    const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);

    const [
      totalUsers,
      suspendedUsers,
      verifiedUsers,
      onlineUsers,
      onlineRecords,
      recentActivity,
      totalZoops,
      totalCards,
      pendingApprovals,
      cardTypeBreakdown,
      aggregates,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "SUSPENDED" } }),
      prisma.user.count({ where: { verified: true } }),
      prisma.user.count({
        where: { role: "USER", lastActiveAt: { gte: onlineSince } },
      }),
      prisma.user.findMany({
        where: { role: "USER", lastActiveAt: { gte: onlineSince } },
        select: {
          id: true,
          username: true,
          displayName: true,
          lastLoginLocation: true,
          lastActiveAt: true,
        },
        orderBy: { lastActiveAt: "desc" },
        take: 50,
      }),
      prisma.securityEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: { select: { username: true, displayName: true } },
        },
      }),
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

    const countryCounts = new Map<string, number>();
    for (const u of onlineRecords) {
      const loc = u.lastLoginLocation?.trim() || "Local / Unknown";
      countryCounts.set(loc, (countryCounts.get(loc) ?? 0) + 1);
    }

    const onlineByCountry = Array.from(countryCounts.entries())
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      kpis: {
        totalUsers,
        suspendedUsers,
        verifiedUsers,
        onlineUsers,
        totalZoops,
        totalCards,
        pendingApprovals,
        totalLikes: aggregates._sum.likeCount ?? 0,
        totalRezoops: aggregates._sum.rezoopCount ?? 0,
        totalViews: aggregates._sum.viewCount ?? 0,
      },
      onlineByCountry,
      onlineUsersList: onlineRecords.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        location: u.lastLoginLocation || "Local / Unknown",
        lastActiveAt: u.lastActiveAt?.toISOString() ?? null,
      })),
      recentActivity: recentActivity.map((ev) => ({
        id: ev.id,
        eventType: ev.eventType,
        location: ev.city && ev.country ? `${ev.city}, ${ev.country}` : ev.country || "Local / Unknown",
        ipAddress: ev.ipAddress,
        createdAt: ev.createdAt.toISOString(),
        username: ev.user?.username ?? null,
        displayName: ev.user?.displayName ?? ev.email ?? "Guest",
      })),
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
