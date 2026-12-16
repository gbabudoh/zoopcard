import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildSimplePdf, formatMoney } from "@/lib/ads/pdf-report";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const campaign = await prisma.adCampaign.findUnique({
    where: { id },
    include: {
      creator: { select: { username: true, displayName: true } },
      orders: { orderBy: { createdAt: "desc" }, take: 1 },
      metricsHourly: { orderBy: { bucketHour: "asc" } },
    },
  });

  if (!campaign || campaign.kind !== "ADRAIL" || campaign.creatorId !== userId) {
    return NextResponse.json({ error: "AdRAIL campaign not found" }, { status: 404 });
  }

  const ctr =
    campaign.impressionCount > 0
      ? ((campaign.clickCount / campaign.impressionCount) * 100).toFixed(2)
      : "0.00";

  const latestOrder = campaign.orders[0];

  const byCountry = new Map<string, { impressions: number; clicks: number }>();
  for (const row of campaign.metricsHourly) {
    const entry = byCountry.get(row.countryCode) || { impressions: 0, clicks: 0 };
    entry.impressions += row.impressions;
    entry.clicks += row.clicks;
    byCountry.set(row.countryCode, entry);
  }

  const lines: { text: string; bold?: boolean; size?: number }[] = [
    { text: "ZOOPCARD AdRAIL - Campaign Analytics Report", bold: true, size: 16 },
    { text: `Generated: ${new Date().toISOString()}`, size: 9 },
    { text: " ", size: 8 },
    { text: "Campaign & Client Details", bold: true, size: 12 },
    { text: `Campaign: ${campaign.title}` },
    {
      text: `Creator: ${campaign.creator?.displayName || "Creator"} (@${
        campaign.creator?.username || "user"
      })`,
    },
    { text: `Advertiser: ${campaign.clientName} (${campaign.clientEmail})` },
    { text: `Status: ${campaign.status} | Duration: ${campaign.durationPreset}` },
    { text: `Placements: ${campaign.targetCardTypes.join(", ")}` },
    {
      text: `Schedule: ${
        campaign.startAt ? campaign.startAt.toISOString() : "TBD"
      } -> ${campaign.endAt ? campaign.endAt.toISOString() : "TBD"}`,
    },
    { text: " ", size: 8 },
    { text: "Rates & Payment Summary", bold: true, size: 12 },
    latestOrder
      ? {
          text: `Rate Paid: ${formatMoney(
            latestOrder.grossAmount,
            latestOrder.currency
          )} via ${latestOrder.provider} (${latestOrder.status})`,
        }
      : { text: "Rate Paid: No order generated yet" },
    ...(latestOrder
      ? [
          {
            text: `Zoopcard Fee (35% + gateway): ${formatMoney(
              latestOrder.platformFeeAmount,
              latestOrder.currency
            )} | Creator Net: ${formatMoney(
              latestOrder.creatorNetAmount,
              latestOrder.currency
            )}`,
          },
        ]
      : []),
    { text: " ", size: 8 },
    { text: "Overall Performance", bold: true, size: 12 },
    {
      text: `Total Impressions: ${campaign.impressionCount.toLocaleString()} | Total Clicks: ${campaign.clickCount.toLocaleString()} | CTR: ${ctr}%`,
    },
    { text: " ", size: 8 },
    { text: "Breakdown by Country Location", bold: true, size: 12 },
    ...(byCountry.size === 0
      ? [{ text: "No country metrics recorded yet." }]
      : Array.from(byCountry.entries()).map(([code, s]) => {
          const cCtr =
            s.impressions > 0 ? ((s.clicks / s.impressions) * 100).toFixed(2) : "0.00";
          return {
            text: `${code}: ${s.impressions.toLocaleString()} impressions | ${s.clicks.toLocaleString()} clicks | CTR ${cCtr}%`,
          };
        })),
    { text: " ", size: 8 },
    { text: "Breakdown by Day & Time (UTC)", bold: true, size: 12 },
    ...(campaign.metricsHourly.length === 0
      ? [{ text: "No hourly activity recorded yet." }]
      : campaign.metricsHourly.map((row) => ({
          text: `${row.bucketHour.toISOString().slice(0, 16).replace("T", " ")} UTC [${
            row.countryCode
          }]: ${row.impressions} impr | ${row.clicks} clicks`,
        }))),
  ];

  const pdfBuffer = buildSimplePdf(lines);

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="adrail-report-${campaign.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
