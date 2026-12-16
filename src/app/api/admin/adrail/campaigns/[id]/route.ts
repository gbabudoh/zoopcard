import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";

const ALLOWED_STATUSES = new Set([
  "ACTIVE",
  "PAUSED",
  "CANCELLED",
  "COMPLETED",
  "SCHEDULED",
]);

const ALLOWED_PAYOUT_STATUSES = new Set(["HELD", "READY", "PAID", "FAILED"]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    const body = await req.json();

    if (body.payoutId && body.payoutStatus) {
      const payoutStatus = String(body.payoutStatus);
      if (!ALLOWED_PAYOUT_STATUSES.has(payoutStatus)) {
        return NextResponse.json({ error: "Invalid payoutStatus" }, { status: 400 });
      }
      const payout = await prisma.creatorPayout.update({
        where: { id: String(body.payoutId) },
        data: {
          status: payoutStatus as "HELD" | "READY" | "PAID" | "FAILED",
          ...(payoutStatus === "PAID" ? { releasedAt: new Date() } : {}),
        },
      });
      await logAudit({
        actorId: admin.id,
        action: "ADRAIL_PAYOUT_UPDATED",
        targetType: "CreatorPayout",
        targetId: payout.id,
        details: JSON.stringify({ campaignId: id, payoutStatus }),
      });
      return NextResponse.json({ payout });
    }

    const status = String(body.status || "");
    if (!ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const campaign = await prisma.adCampaign.update({
      where: { id },
      data: {
        status: status as "ACTIVE" | "PAUSED" | "CANCELLED" | "COMPLETED" | "SCHEDULED",
      },
    });

    await logAudit({
      actorId: admin.id,
      action: "ADRAIL_CAMPAIGN_MODERATED",
      targetType: "AdCampaign",
      targetId: id,
      details: JSON.stringify({ status }),
    });

    return NextResponse.json({ campaign });
  } catch (error) {
    console.error("Admin AdRAIL PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update AdRAIL campaign" },
      { status: 400 }
    );
  }
}
