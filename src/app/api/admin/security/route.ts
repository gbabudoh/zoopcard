import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";
import { analyzeTextWithLocalAi } from "@/lib/ai-capture";
import { getRateLimitTelemetry } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdminApi("MANAGE_SECURITY");
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const eventType = searchParams.get("eventType");

    const [events, riskUsers, blockedIps] = await Promise.all([
      prisma.securityEvent.findMany({
        where: eventType && eventType !== "ALL" ? { eventType } : undefined,
        orderBy: { createdAt: "desc" },
        take: 60,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              displayName: true,
              status: true,
              riskScore: true,
            },
          },
        },
      }),
      prisma.user.findMany({
        where: { role: "USER" },
        orderBy: [{ riskScore: "desc" }, { lastActiveAt: "desc" }],
        take: 30,
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          status: true,
          strikeCount: true,
          riskScore: true,
          lastLoginIp: true,
          lastLoginLocation: true,
          lastActiveAt: true,
          sessionVersion: true,
        },
      }),
      prisma.blockedIp.findMany({
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      events,
      riskUsers,
      blockedIps,
      rateLimitTelemetry: getRateLimitTelemetry(),
    });
  } catch (error) {
    console.error("Admin security GET error:", error);
    return NextResponse.json({ error: "Failed to load security telemetry" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("MANAGE_SECURITY");
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const { action } = body;

    if (action === "BLOCK_IP") {
      const ipAddress = String(body.ipAddress ?? "").trim();
      const reason = typeof body.reason === "string" ? body.reason.trim() : "Blocked by security admin";
      if (!ipAddress) {
        return NextResponse.json({ error: "ipAddress is required" }, { status: 400 });
      }
      const blocked = await prisma.blockedIp.upsert({
        where: { ipAddress },
        update: { reason, blockedById: admin.id },
        create: { ipAddress, reason, blockedById: admin.id },
      });
      await logAudit({
        actorId: admin.id,
        action: "IP_BLOCKED",
        targetType: "BlockedIp",
        targetId: blocked.id,
        details: `Blocked IP ${ipAddress} (${reason})`,
      });
      return NextResponse.json({ blocked });
    }

    if (action === "UNBLOCK_IP") {
      const ipAddress = String(body.ipAddress ?? "").trim();
      await prisma.blockedIp.deleteMany({ where: { ipAddress } });
      await logAudit({
        actorId: admin.id,
        action: "IP_UNBLOCKED",
        targetType: "BlockedIp",
        details: `Unblocked IP ${ipAddress}`,
      });
      return NextResponse.json({ unblocked: true });
    }

    if (action === "FORCE_SIGNOUT") {
      const userId = String(body.userId ?? "").trim();
      if (!userId) {
        return NextResponse.json({ error: "userId is required" }, { status: 400 });
      }
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { sessionVersion: { increment: 1 } },
        select: { id: true, username: true, sessionVersion: true },
      });
      await logAudit({
        actorId: admin.id,
        action: "SESSION_REVOKED",
        targetType: "User",
        targetId: userId,
        details: `Forced sign-out for @${updated.username} (session v${updated.sessionVersion})`,
      });
      return NextResponse.json({ revoked: true, sessionVersion: updated.sessionVersion });
    }

    if (action === "AI_SCAN_TEXT") {
      const text = String(body.text ?? "");
      if (!text.trim()) {
        return NextResponse.json({ error: "text is required" }, { status: 400 });
      }
      const result = analyzeTextWithLocalAi(text);
      return NextResponse.json({ result });
    }

    return NextResponse.json({ error: "Invalid security action" }, { status: 400 });
  } catch (error) {
    console.error("Admin security POST error:", error);
    return NextResponse.json({ error: "Security action failed" }, { status: 500 });
  }
}
