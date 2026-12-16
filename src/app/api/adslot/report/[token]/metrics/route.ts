import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasValidReportCookie } from "@/lib/ads/report-auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const authorized = await hasValidReportCookie(token);
  if (!authorized) {
    return NextResponse.json({ error: "PIN verification required" }, { status: 401 });
  }

  const campaign = await prisma.adCampaign.findUnique({
    where: { reportToken: token },
    select: {
      id: true,
      title: true,
      clientName: true,
      status: true,
      durationPreset: true,
      targetCardTypes: true,
      startAt: true,
      endAt: true,
      impressionCount: true,
      clickCount: true,
      metricsHourly: {
        orderBy: { bucketHour: "asc" },
      },
    },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  const byCountryMap = new Map<string, { impressions: number; clicks: number }>();
  const byDayMap = new Map<string, { impressions: number; clicks: number }>();

  for (const row of campaign.metricsHourly) {
    const c = byCountryMap.get(row.countryCode) || { impressions: 0, clicks: 0 };
    c.impressions += row.impressions;
    c.clicks += row.clicks;
    byCountryMap.set(row.countryCode, c);

    const dayKey = row.bucketHour.toISOString().slice(0, 10);
    const d = byDayMap.get(dayKey) || { impressions: 0, clicks: 0 };
    d.impressions += row.impressions;
    d.clicks += row.clicks;
    byDayMap.set(dayKey, d);
  }

  return NextResponse.json({
    campaign: {
      id: campaign.id,
      title: campaign.title,
      clientName: campaign.clientName,
      status: campaign.status,
      durationPreset: campaign.durationPreset,
      targetCardTypes: campaign.targetCardTypes,
      startAt: campaign.startAt,
      endAt: campaign.endAt,
      impressionCount: campaign.impressionCount,
      clickCount: campaign.clickCount,
      ctr:
        campaign.impressionCount > 0
          ? Number(((campaign.clickCount / campaign.impressionCount) * 100).toFixed(2))
          : 0,
    },
    byCountry: Array.from(byCountryMap.entries()).map(([countryCode, stats]) => ({
      countryCode,
      ...stats,
    })),
    byDay: Array.from(byDayMap.entries()).map(([date, stats]) => ({
      date,
      ...stats,
    })),
  });
}
