import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";
import { createPaymentLink, normalizeProvider } from "@/lib/payments";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const provider = normalizeProvider(String(body.provider || ""));
    if (!provider) {
      return NextResponse.json(
        { error: "Provider must be STRIPE, BACHS, or FLUTTERWAVE" },
        { status: 400 }
      );
    }

    const grossAmount = Math.round(Number(body.amountCents));
    const currency = String(body.currency || "USD").toUpperCase();
    if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
      return NextResponse.json(
        { error: "amountCents must be a positive integer" },
        { status: 400 }
      );
    }

    const campaign = await prisma.adCampaign.findUnique({ where: { id } });
    if (!campaign || campaign.kind !== "ADSLOT") {
      return NextResponse.json({ error: "AdSLOT campaign not found" }, { status: 404 });
    }

    const order = await prisma.adOrder.create({
      data: {
        campaignId: campaign.id,
        provider,
        status: "PENDING",
        currency,
        grossAmount,
        platformFeeAmount: grossAmount,
        creatorNetAmount: 0,
      },
    });

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXTAUTH_URL ||
      new URL(req.url).origin;

    const checkout = await createPaymentLink(provider, {
      orderId: order.id,
      campaignId: campaign.id,
      kind: "ADSLOT",
      title: `Zoopcard AdSLOT: ${campaign.title}`,
      clientEmail: campaign.clientEmail,
      clientName: campaign.clientName,
      grossAmount,
      currency,
      platformFeeAmount: grossAmount,
      creatorNetAmount: 0,
      successUrl: `${origin}/adslot/report/${campaign.reportToken}?paid=1`,
      cancelUrl: `${origin}/adslot/report/${campaign.reportToken}?cancelled=1`,
    });

    const updatedOrder = await prisma.adOrder.update({
      where: { id: order.id },
      data: {
        providerSessionId: checkout.providerSessionId,
        paymentLinkUrl: checkout.paymentLinkUrl,
      },
    });

    if (campaign.status === "DRAFT") {
      await prisma.adCampaign.update({
        where: { id: campaign.id },
        data: { status: "PENDING_PAYMENT" },
      });
    }

    await logAudit({
      actorId: admin.id,
      action: "ADSLOT_PAYMENT_LINK_CREATED",
      targetType: "AdOrder",
      targetId: order.id,
      details: JSON.stringify({ campaignId: campaign.id, provider, grossAmount, currency }),
    });

    return NextResponse.json({
      order: updatedOrder,
      paymentLinkUrl: checkout.paymentLinkUrl,
    });
  } catch (error) {
    console.error("AdSLOT payment-link error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate payment link" },
      { status: 400 }
    );
  }
}
