import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeProvider, verifyProviderWebhook } from "@/lib/payments";
import { createBachsTransfer } from "@/lib/payments/bachs";
import { resolveCampaignSchedule } from "@/lib/ads/schedule";

export async function POST(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params;
  const provider = normalizeProvider(rawProvider);
  if (!provider) {
    return NextResponse.json({ error: "Unsupported payment provider" }, { status: 400 });
  }

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: "Unable to read request body" }, { status: 400 });
  }

  let event;
  try {
    event = verifyProviderWebhook(provider, rawBody, req.headers);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid webhook signature";
    return NextResponse.json({ error: message }, { status: 401 });
  }

  if (!event.paid) {
    return NextResponse.json({ received: true, ignored: event.eventType });
  }

  const order = await prisma.adOrder.findFirst({
    where: event.orderId
      ? { id: event.orderId }
      : { providerSessionId: event.providerSessionId ?? "__none__" },
    include: { campaign: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Idempotent guard: already processed
  if (order.status === "PAID") {
    return NextResponse.json({ received: true, alreadyPaid: true });
  }

  const now = new Date();
  const { startAt, endAt } = resolveCampaignSchedule({
    durationPreset: order.campaign.durationPreset,
    startAt: order.campaign.startAt ?? now,
    endAt: order.campaign.endAt,
  });

  const nextCampaignStatus = startAt > now ? "SCHEDULED" : "ACTIVE";

  await prisma.$transaction(async (tx) => {
    await tx.adOrder.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        providerPaymentId: event.providerPaymentId ?? order.providerPaymentId,
        paidAt: now,
      },
    });

    await tx.adCampaign.update({
      where: { id: order.campaignId },
      data: {
        status: nextCampaignStatus,
        startAt,
        endAt,
      },
    });

    if (order.campaign.kind === "ADRAIL" && order.campaign.creatorId && order.creatorNetAmount > 0) {
      const payoutAccount = await tx.creatorPayoutAccount.findUnique({
        where: { userId: order.campaign.creatorId },
      });
      if (payoutAccount) {
        await tx.creatorPayout.upsert({
          where: { orderId: order.id },
          update: {},
          create: {
            orderId: order.id,
            payoutAccountId: payoutAccount.id,
            amount: order.creatorNetAmount,
            currency: order.currency,
            provider: order.provider,
            status: "HELD",
          },
        });
      }
    }
  });

  // For Bachs AdRAIL orders, execute creator transfer (65% minus fee) via POST /v1/transfers
  if (
    order.provider === "BACHS" &&
    order.campaign.kind === "ADRAIL" &&
    order.campaign.creatorId &&
    order.creatorNetAmount > 0
  ) {
    const payoutAccount = await prisma.creatorPayoutAccount.findUnique({
      where: { userId: order.campaign.creatorId },
    });
    if (payoutAccount?.bachsAccountId) {
      try {
        const transfer = await createBachsTransfer({
          destination: payoutAccount.bachsAccountId,
          amountMinor: order.creatorNetAmount,
          currency: order.currency,
          transferGroup: order.campaignId,
          idempotencyKey: `adrail_transfer_${order.id}`,
        });
        await prisma.creatorPayout.updateMany({
          where: { orderId: order.id },
          data: {
            status: "PAID",
            providerTransferId: transfer.transferId,
            releasedAt: new Date(),
          },
        });
      } catch (transferErr) {
        console.error("Bachs AdRAIL transfer error:", transferErr);
        await prisma.creatorPayout.updateMany({
          where: { orderId: order.id },
          data: { status: "FAILED" },
        });
      }
    }
  }

  return NextResponse.json({
    received: true,
    orderId: order.id,
    campaignStatus: nextCampaignStatus,
  });
}
