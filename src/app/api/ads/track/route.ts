import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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

function getBucketHourUtc(date: Date): Date {
  const d = new Date(date);
  d.setUTCMinutes(0, 0, 0);
  return d;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const campaignId = String(body.campaignId || "").trim();
    const type = String(body.type || "").toUpperCase();

    if (!campaignId || (type !== "IMPRESSION" && type !== "CLICK")) {
      return NextResponse.json(
        { error: "campaignId and type (IMPRESSION | CLICK) are required" },
        { status: 400 }
      );
    }

    const countryCode = getRequestCountry(req.headers);
    const bucketHour = getBucketHourUtc(new Date());
    const isClick = type === "CLICK";

    await prisma.$transaction([
      prisma.adCampaign.update({
        where: { id: campaignId },
        data: isClick
          ? { clickCount: { increment: 1 } }
          : { impressionCount: { increment: 1 } },
      }),
      prisma.adMetricHourly.upsert({
        where: {
          campaignId_bucketHour_countryCode: {
            campaignId,
            bucketHour,
            countryCode,
          },
        },
        update: isClick
          ? { clicks: { increment: 1 } }
          : { impressions: { increment: 1 } },
        create: {
          campaignId,
          bucketHour,
          countryCode,
          impressions: isClick ? 0 : 1,
          clicks: isClick ? 1 : 0,
        },
      }),
    ]);

    return NextResponse.json({ tracked: true, type, countryCode });
  } catch (error) {
    console.error("Ad track error:", error);
    return NextResponse.json({ error: "Failed to track ad event" }, { status: 400 });
  }
}
