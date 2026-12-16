import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

export async function GET() {
  const { errorResponse } = await requireAdminApi("VIEW_ANALYTICS");
  if (errorResponse) return errorResponse;

  try {
    const campaigns = await prisma.adCampaign.findMany({
      where: { kind: "ADRAIL" },
      orderBy: { createdAt: "desc" },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            displayName: true,
            email: true,
          },
        },
        orders: {
          orderBy: { createdAt: "desc" },
          take: 3,
          include: { payout: true },
        },
      },
    });

    let paidGrossMinor = 0;
    let platformEarnedMinor = 0;
    let creatorNetMinor = 0;

    for (const c of campaigns) {
      for (const o of c.orders) {
        if (o.status === "PAID") {
          paidGrossMinor += o.grossAmount;
          platformEarnedMinor += o.platformFeeAmount;
          creatorNetMinor += o.creatorNetAmount;
        }
      }
    }

    return NextResponse.json({
      campaigns,
      summary: {
        totalCampaigns: campaigns.length,
        activeCampaigns: campaigns.filter((c) => c.status === "ACTIVE").length,
        paidGrossMinor,
        platformEarnedMinor,
        creatorNetMinor,
      },
    });
  } catch (error) {
    console.error("Admin AdRAIL GET error:", error);
    return NextResponse.json(
      { error: "Failed to load AdRAIL campaigns" },
      { status: 500 }
    );
  }
}
