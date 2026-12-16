import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateAdRailSplit,
  createPaymentLink,
  normalizeProvider,
} from "@/lib/payments";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
    const gatewayFeeAmount = Math.round(Number(body.gatewayFeeCents || 0));
    const currency = String(body.currency || "USD").toUpperCase();

    if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
      return NextResponse.json(
        { error: "amountCents must be a positive integer" },
        { status: 400 }
      );
    }

    const campaign = await prisma.adCampaign.findUnique({ where: { id } });
    if (!campaign || campaign.kind !== "ADRAIL" || campaign.creatorId !== userId) {
      return NextResponse.json({ error: "AdRAIL campaign not found" }, { status: 404 });
    }

    const payoutAccount = await prisma.creatorPayoutAccount.findUnique({
      where: { userId },
    });

    const creatorSplitAccountId =
      provider === "STRIPE"
        ? payoutAccount?.stripeConnectId
        : provider === "BACHS"
          ? payoutAccount?.bachsAccountId
          : payoutAccount?.flutterwaveSubaccountId;

    const split = calculateAdRailSplit(grossAmount, gatewayFeeAmount);

    const order = await prisma.adOrder.create({
      data: {
        campaignId: campaign.id,
        provider,
        status: "PENDING",
        currency,
        grossAmount: split.grossAmount,
        gatewayFeeAmount: split.gatewayFeeAmount,
        platformFeeAmount: split.platformFeeAmount,
        creatorNetAmount: split.creatorNetAmount,
      },
    });

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXTAUTH_URL ||
      new URL(req.url).origin;

    const checkout = await createPaymentLink(provider, {
      orderId: order.id,
      campaignId: campaign.id,
      kind: "ADRAIL",
      title: `Zoopcard AdRAIL: ${campaign.title}`,
      clientEmail: campaign.clientEmail,
      clientName: campaign.clientName,
      grossAmount: split.grossAmount,
      currency,
      platformFeeAmount: split.platformFeeAmount,
      creatorNetAmount: split.creatorNetAmount,
      creatorSplitAccountId,
      successUrl: `${origin}/adrail?paid=1`,
      cancelUrl: `${origin}/adrail?cancelled=1`,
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

    return NextResponse.json({
      order: updatedOrder,
      paymentLinkUrl: checkout.paymentLinkUrl,
      split,
    });
  } catch (error) {
    console.error("AdRAIL payment-link error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate payment link" },
      { status: 400 }
    );
  }
}
