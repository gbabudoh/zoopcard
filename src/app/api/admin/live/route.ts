import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { ONLINE_WINDOW_MS } from "@/lib/presence";

export async function GET() {
  const { errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  try {
    const now = Date.now();
    const onlineSince = new Date(now - ONLINE_WINDOW_MS);
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);

    const [onlineRows, recentActiveCount, events] = await Promise.all([
      prisma.user.findMany({
        where: { role: "USER", lastActiveAt: { gte: onlineSince } },
        orderBy: { lastActiveAt: "desc" },
        take: 100,
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          verified: true,
          status: true,
          showOnlineStatus: true,
          lastLoginLocation: true,
          lastLoginIp: true,
          lastActiveAt: true,
          _count: { select: { zoops: true, followers: true } },
        },
      }),
      prisma.user.count({
        where: { role: "USER", lastActiveAt: { gte: dayAgo } },
      }),
      prisma.securityEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          user: { select: { id: true, username: true, displayName: true } },
        },
      }),
    ]);

    const countryCounts = new Map<string, number>();
    for (const u of onlineRows) {
      const loc = u.lastLoginLocation?.trim() || "Local / Unknown";
      countryCounts.set(loc, (countryCounts.get(loc) ?? 0) + 1);
    }

    const onlineByCountry = Array.from(countryCounts.entries())
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      serverTime: new Date(now).toISOString(),
      onlineCount: onlineRows.length,
      recentActiveCount,
      onlineByCountry,
      onlineUsers: onlineRows.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        verified: u.verified,
        status: u.status,
        showOnlineStatus: u.showOnlineStatus,
        location: u.lastLoginLocation?.trim() || "Local / Unknown",
        ipAddress: u.lastLoginIp || "unknown",
        lastActiveAt: u.lastActiveAt?.toISOString() ?? null,
        zoopsCount: u._count.zoops,
        followersCount: u._count.followers,
      })),
      recentActivity: events.map((ev) => ({
        id: ev.id,
        eventType: ev.eventType,
        location:
          ev.city && ev.country
            ? `${ev.city}, ${ev.country}`
            : ev.country || "Local / Unknown",
        ipAddress: ev.ipAddress,
        device: ev.device || "Web",
        createdAt: ev.createdAt.toISOString(),
        username: ev.user?.username ?? null,
        displayName: ev.user?.displayName ?? ev.email ?? "Guest",
      })),
    });
  } catch (error) {
    console.error("Admin live presence error:", error);
    return NextResponse.json({ error: "Failed to load live presence" }, { status: 500 });
  }
}
