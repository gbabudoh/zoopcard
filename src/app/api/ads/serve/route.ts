import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const VALID_CARD_TYPES = new Set(["OPEN", "CLOSED", "CIRCLE"]);

function getRequestCountry(headers: Headers): string {
  return (
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    "XX"
  )
    .trim()
    .toUpperCase()
    .slice(0, 2);
}

/**
 * GET /api/ads/serve?kind=ADSLOT|ADRAIL&cardType=OPEN|CLOSED|CIRCLE&creatorId=...&zoopId=...&limit=1
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const kind = url.searchParams.get("kind")?.toUpperCase();
    const cardType = url.searchParams.get("cardType")?.toUpperCase();
    const creatorId = url.searchParams.get("creatorId") || undefined;
    const zoopId = url.searchParams.get("zoopId") || undefined;
    const limit = Math.min(5, Math.max(1, Number(url.searchParams.get("limit") || "1")));
    const country = getRequestCountry(req.headers);
    const now = new Date();

    // Auto-promote scheduled campaigns that reached startAt & complete expired ones
    await prisma.adCampaign.updateMany({
      where: { status: "SCHEDULED", startAt: { lte: now }, endAt: { gt: now } },
      data: { status: "ACTIVE" },
    });
    await prisma.adCampaign.updateMany({
      where: { status: "ACTIVE", endAt: { lte: now } },
      data: { status: "COMPLETED" },
    });

    const where: Record<string, unknown> = {
      status: "ACTIVE",
      startAt: { lte: now },
      endAt: { gt: now },
    };

    if (kind === "ADSLOT" || kind === "ADRAIL") {
      where.kind = kind;
    }
    if (cardType && VALID_CARD_TYPES.has(cardType)) {
      where.targetCardTypes = { has: cardType };
    }
    if (creatorId) {
      where.creatorId = creatorId;
    }
    if (zoopId) {
      where.OR = [{ zoopId }, { zoopId: null }];
    }

    const candidates = await prisma.adCampaign.findMany({
      where,
      orderBy: [{ impressionCount: "asc" }, { createdAt: "desc" }],
      take: 20,
      select: {
        id: true,
        kind: true,
        title: true,
        body: true,
        mediaUrl: true,
        destinationUrl: true,
        ctaLabel: true,
        targetCardTypes: true,
        targetCountries: true,
        creatorId: true,
        zoopId: true,
      },
    });

    const eligible = candidates.filter(
      (c) => c.targetCountries.length === 0 || c.targetCountries.includes(country)
    );

    return NextResponse.json({
      ads: eligible.slice(0, limit),
      country,
    });
  } catch (error) {
    console.error("Ad serve error:", error);
    return NextResponse.json({ error: "Failed to serve ads" }, { status: 500 });
  }
}
