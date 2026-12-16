import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";

const ALLOWED_STATUSES = new Set([
  "DRAFT",
  "PENDING_PAYMENT",
  "SCHEDULED",
  "ACTIVE",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (body.status) {
      const status = String(body.status);
      if (!ALLOWED_STATUSES.has(status)) {
        return NextResponse.json({ error: "Invalid campaign status" }, { status: 400 });
      }
      data.status = status;
    }
    if (body.title) data.title = String(body.title).trim();
    if (body.body) data.body = String(body.body).trim();
    if (body.destinationUrl) data.destinationUrl = String(body.destinationUrl).trim();
    if (body.ctaLabel) data.ctaLabel = String(body.ctaLabel).trim();

    const campaign = await prisma.adCampaign.update({
      where: { id },
      data,
    });

    await logAudit({
      actorId: admin.id,
      action: "ADSLOT_CAMPAIGN_UPDATED",
      targetType: "AdCampaign",
      targetId: id,
      details: JSON.stringify(data),
    });

    return NextResponse.json({ campaign });
  } catch (error) {
    console.error("AdSLOT PATCH error:", error);
    return NextResponse.json({ error: "Failed to update campaign" }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    await prisma.adCampaign.delete({ where: { id } });
    await logAudit({
      actorId: admin.id,
      action: "ADSLOT_CAMPAIGN_DELETED",
      targetType: "AdCampaign",
      targetId: id,
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("AdSLOT DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete campaign" }, { status: 400 });
  }
}
