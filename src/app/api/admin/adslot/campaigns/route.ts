import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";
import { resolveCampaignSchedule, type DurationPreset } from "@/lib/ads/schedule";

const VALID_CARD_TYPES = new Set(["OPEN", "CLOSED", "CIRCLE"]);
const VALID_PRESETS = new Set(["ONE_WEEK", "TWO_WEEKS", "FOUR_WEEKS", "CUSTOM"]);

function generatePin(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function GET() {
  const { errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  try {
    const campaigns = await prisma.adCampaign.findMany({
      where: { kind: "ADSLOT" },
      orderBy: { createdAt: "desc" },
      include: {
        orders: {
          orderBy: { createdAt: "desc" },
          take: 3,
        },
      },
    });

    return NextResponse.json({ campaigns });
  } catch (error) {
    console.error("AdSLOT GET error:", error);
    return NextResponse.json({ error: "Failed to load AdSLOT campaigns" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const clientName = String(body.clientName || "").trim();
    const clientEmail = String(body.clientEmail || "").trim();
    const title = String(body.title || "").trim();
    const adBody = String(body.body || "").trim();
    const destinationUrl = String(body.destinationUrl || "").trim();
    const mediaUrl = body.mediaUrl ? String(body.mediaUrl).trim() : null;
    const ctaLabel = String(body.ctaLabel || "Learn more").trim() || "Learn more";
    const durationPreset = String(body.durationPreset || "ONE_WEEK") as DurationPreset;

    if (!clientName || !clientEmail || !title || !adBody || !destinationUrl) {
      return NextResponse.json(
        { error: "clientName, clientEmail, title, body, and destinationUrl are required" },
        { status: 400 }
      );
    }

    if (!VALID_PRESETS.has(durationPreset)) {
      return NextResponse.json({ error: "Invalid durationPreset" }, { status: 400 });
    }

    const rawCardTypes = Array.isArray(body.targetCardTypes)
      ? body.targetCardTypes
      : ["OPEN", "CLOSED", "CIRCLE"];
    const targetCardTypes = rawCardTypes.filter((t: string) => VALID_CARD_TYPES.has(t));
    if (targetCardTypes.length === 0) {
      return NextResponse.json(
        { error: "Select at least one target card type (OPEN, CLOSED, CIRCLE)" },
        { status: 400 }
      );
    }

    const targetCountries = Array.isArray(body.targetCountries)
      ? body.targetCountries.map((c: string) => String(c).trim().toUpperCase()).filter(Boolean)
      : [];

    const { startAt, endAt } = resolveCampaignSchedule({
      durationPreset,
      startAt: body.startAt || null,
      endAt: body.endAt || null,
    });

    const plainPin = generatePin();
    const reportPinHash = await bcrypt.hash(plainPin, 10);

    const campaign = await prisma.adCampaign.create({
      data: {
        kind: "ADSLOT",
        status: "DRAFT",
        clientName,
        clientEmail,
        title,
        body: adBody,
        mediaUrl,
        destinationUrl,
        ctaLabel,
        targetCardTypes,
        targetCountries,
        durationPreset,
        startAt,
        endAt,
        reportPinHash,
      },
    });

    await logAudit({
      actorId: admin.id,
      action: "ADSLOT_CAMPAIGN_CREATED",
      targetType: "AdCampaign",
      targetId: campaign.id,
      details: JSON.stringify({ title, clientEmail, durationPreset }),
    });

    return NextResponse.json(
      {
        campaign,
        pin: plainPin,
        reportPath: `/adslot/report/${campaign.reportToken}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("AdSLOT POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create campaign" },
      { status: 400 }
    );
  }
}
