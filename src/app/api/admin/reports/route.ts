import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";
import { sendAdminUserEmail } from "@/lib/mailer";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdminApi("MODERATE_CONTENT");
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const reports = await prisma.violationReport.findMany({
      where:
        status === "OPEN" || status === "ACTIONED" || status === "DISMISSED"
          ? { status }
          : undefined,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        targetUser: {
          select: {
            id: true,
            username: true,
            displayName: true,
            email: true,
            status: true,
            strikeCount: true,
          },
        },
        zoop: { select: { id: true, content: true, cardType: true } },
      },
    });

    return NextResponse.json({ reports });
  } catch (error) {
    console.error("Admin reports GET error:", error);
    return NextResponse.json({ error: "Failed to load violation reports" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("MODERATE_CONTENT");
  if (errorResponse) return errorResponse;

  try {
    const { reportId, action, note } = await req.json();
    if (!reportId || typeof reportId !== "string") {
      return NextResponse.json({ error: "reportId is required" }, { status: 400 });
    }

    const report = await prisma.violationReport.findUnique({
      where: { id: reportId },
      include: {
        targetUser: {
          select: { id: true, username: true, displayName: true, email: true, role: true },
        },
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    if (action === "DISMISS") {
      const updated = await prisma.violationReport.update({
        where: { id: reportId },
        data: {
          status: "DISMISSED",
          resolution: note || "Dismissed after review",
          reviewedById: admin.id,
        },
      });
      await logAudit({
        actorId: admin.id,
        action: "VIOLATION_DISMISSED",
        targetType: "ViolationReport",
        targetId: reportId,
        details: `Dismissed ${report.category} report against @${report.targetUser.username}`,
      });
      return NextResponse.json({ report: updated });
    }

    if (action === "REMOVE_CONTENT") {
      if (report.zoopId) {
        await prisma.zoop.deleteMany({ where: { id: report.zoopId } });
      }
      const updated = await prisma.violationReport.update({
        where: { id: reportId },
        data: {
          status: "ACTIONED",
          resolution: "Content removed for policy violation",
          reviewedById: admin.id,
        },
      });
      await logAudit({
        actorId: admin.id,
        action: "VIOLATION_CONTENT_REMOVED",
        targetType: "ViolationReport",
        targetId: reportId,
        details: `Removed content for ${report.category} (@${report.targetUser.username})`,
      });
      return NextResponse.json({ report: updated });
    }

    if (action === "WARN_STRIKE") {
      if (report.zoopId) {
        await prisma.zoop.deleteMany({ where: { id: report.zoopId } });
      }
      await prisma.user.update({
        where: { id: report.targetUserId },
        data: { strikeCount: { increment: 1 } },
      });

      try {
        await sendAdminUserEmail({
          to: report.targetUser.email,
          displayName: report.targetUser.displayName,
          template: "WARNING",
          subject: `Policy Warning: ${report.category.replace(/_/g, " ")}`,
          message:
            note?.trim() ||
            `Your recent activity violated zoopcard's policy on ${report.category
              .replace(/_/g, " ")
              .toLowerCase()}. A formal strike has been added to your account.`,
        });
      } catch {
        // Don't fail enforcement if SMTP delivery fails.
      }

      const updated = await prisma.violationReport.update({
        where: { id: reportId },
        data: {
          status: "ACTIONED",
          resolution: "Warning strike issued & content removed",
          reviewedById: admin.id,
        },
      });
      await logAudit({
        actorId: admin.id,
        action: "VIOLATION_STRIKE_ISSUED",
        targetType: "User",
        targetId: report.targetUserId,
        details: `Issued strike (${report.category}) to @${report.targetUser.username}`,
      });
      return NextResponse.json({ report: updated });
    }

    if (action === "SUSPEND_USER") {
      if (report.targetUser.role !== "USER") {
        return NextResponse.json({ error: "Cannot suspend admin accounts here" }, { status: 403 });
      }
      if (report.zoopId) {
        await prisma.zoop.deleteMany({ where: { id: report.zoopId } });
      }
      await prisma.user.update({
        where: { id: report.targetUserId },
        data: { status: "SUSPENDED", strikeCount: { increment: 1 } },
      });

      const updated = await prisma.violationReport.update({
        where: { id: reportId },
        data: {
          status: "ACTIONED",
          resolution: "Account suspended for severe/repeated violation",
          reviewedById: admin.id,
        },
      });
      await logAudit({
        actorId: admin.id,
        action: "VIOLATION_USER_SUSPENDED",
        targetType: "User",
        targetId: report.targetUserId,
        details: `Suspended @${report.targetUser.username} for ${report.category}`,
      });
      return NextResponse.json({ report: updated });
    }

    return NextResponse.json({ error: "Invalid enforcement action" }, { status: 400 });
  } catch (error) {
    console.error("Admin reports PATCH error:", error);
    return NextResponse.json({ error: "Failed to process violation report" }, { status: 500 });
  }
}
