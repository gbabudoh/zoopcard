import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const plainPin = String(crypto.randomInt(100000, 1000000));
  const reportPinHash = await bcrypt.hash(plainPin, 10);

  const campaign = await prisma.adCampaign.update({
    where: { id },
    data: { reportPinHash },
    select: { id: true, reportToken: true },
  });

  await logAudit({
    actorId: admin.id,
    action: "ADSLOT_PIN_RESET",
    targetType: "AdCampaign",
    targetId: id,
  });

  return NextResponse.json({
    pin: plainPin,
    reportPath: `/adslot/report/${campaign.reportToken}`,
  });
}
