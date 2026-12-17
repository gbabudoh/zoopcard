import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRegionPayoutConfig } from "@/lib/payments/regions";

export async function GET(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [account, user] = await Promise.all([
      prisma.creatorPayoutAccount.findUnique({
        where: { userId },
        include: {
          payouts: {
            orderBy: { createdAt: "desc" },
            take: 20,
          },
        },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { countryCode: true },
      }),
    ]);

    const headerCountry =
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("cf-ipcountry") ||
      req.headers.get("x-country-code");
    const detectedCountry = user?.countryCode || headerCountry || "US";
    const recommendation = getRegionPayoutConfig(detectedCountry);

    return NextResponse.json({ account, recommendation });
  } catch (error) {
    console.error("AdRAIL payout-account GET error:", error);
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
    const stripeConnectId = body.stripeConnectId
      ? String(body.stripeConnectId).trim()
      : null;
    const bachsAccountId = body.bachsAccountId
      ? String(body.bachsAccountId).trim()
      : null;
    const flutterwaveSubaccountId = body.flutterwaveSubaccountId
      ? String(body.flutterwaveSubaccountId).trim()
      : null;
    const defaultCurrency = String(body.defaultCurrency || "USD").toUpperCase();

    const onboardingComplete = Boolean(
      stripeConnectId || bachsAccountId || flutterwaveSubaccountId
    );

    const account = await prisma.creatorPayoutAccount.upsert({
      where: { userId },
      update: {
        stripeConnectId,
        bachsAccountId,
        flutterwaveSubaccountId,
        defaultCurrency,
        onboardingComplete,
      },
      create: {
        userId,
        stripeConnectId,
        bachsAccountId,
        flutterwaveSubaccountId,
        defaultCurrency,
        onboardingComplete,
      },
    });

    return NextResponse.json({ account });
  } catch (error) {
    console.error("AdRAIL payout account error:", error);
    return NextResponse.json(
      { error: "Failed to save payout account" },
      { status: 400 }
    );
  }
}
