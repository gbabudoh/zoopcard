import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveCampaignSchedule, type DurationPreset } from "@/lib/ads/schedule";

const VALID_CARD_TYPES = new Set(["OPEN", "CLOSED", "CIRCLE"]);
const VALID_PRESETS = new Set(["ONE_WEEK", "TWO_WEEKS", "FOUR_WEEKS", "CUSTOM"]);

export async function GET() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const campaigns = await prisma.adCampaign.findMany({
      where: { kind: "ADRAIL", creatorId: userId },
      orderBy: { createdAt: "desc" },
      include: {
        orders: {
          orderBy: { createdAt: "desc" },
          take: 3,
          include: { payout: true },
        },
      },
    });

    return NextResponse.json({ campaigns });
  } catch (error) {
    console.error("AdRAIL campaigns GET error:", error);
    return NextResponse.json(
      {
        error:
          "Database tables or Prisma client not synced yet. Stop dev server and run: npx prisma generate && npx prisma db push",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const clientName = String(body.clientName || "").trim();
    const clientEmail = String(body.clientEmail || "").trim();
    const title = String(body.title || "").trim();
    const adBody = String(body.body || "").trim();
    const destinationUrl = String(body.destinationUrl || "").trim();
    const mediaUrl = body.mediaUrl ? String(body.mediaUrl).trim() : null;
    const ctaLabel = String(body.ctaLabel || "Learn more").trim() || "Learn more";
    const zoopId = body.zoopId ? String(body.zoopId).trim() : null;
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

    if (zoopId) {
      const zoop = await prisma.zoop.findUnique({
        where: { id: zoopId },
        select: { authorId: true },
      });
      if (!zoop || zoop.authorId !== userId) {
        return NextResponse.json(
          { error: "Zoop not found or not owned by you" },
          { status: 403 }
        );
      }
    }

    const { startAt, endAt } = resolveCampaignSchedule({
      durationPreset,
      startAt: body.startAt || null,
      endAt: body.endAt || null,
    });

    const campaign = await prisma.adCampaign.create({
      data: {
        kind: "ADRAIL",
        status: "DRAFT",
        creatorId: userId,
        zoopId,
        clientName,
        clientEmail,
        title,
        body: adBody,
        mediaUrl,
        destinationUrl,
        ctaLabel,
        targetCardTypes,
        durationPreset,
        startAt,
        endAt,
      },
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    console.error("AdRAIL campaign POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create AdRAIL campaign" },
      { status: 400 }
    );
  }
}
