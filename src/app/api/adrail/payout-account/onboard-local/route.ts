import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRegionPayoutConfig } from "@/lib/payments/regions";

/**
 * POST /api/adrail/payout-account/onboard-local
 * Creates a Flutterwave subaccount from bank details (for NG, GH, KE, ZA, etc.)
 * or saves a Bachs connected account ID, tailored to the creator's country.
 */
export async function POST(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const provider = String(body.provider || "FLUTTERWAVE").toUpperCase();
    const countryCode = String(body.countryCode || "NG")
      .trim()
      .toUpperCase()
      .slice(0, 2);
    const region = getRegionPayoutConfig(countryCode);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });

    if (provider === "BACHS") {
      const bachsAccountId = String(body.bachsAccountId || "").trim();
      if (!bachsAccountId) {
        return NextResponse.json(
          { error: "Bachs Account ID (acct_...) is required" },
          { status: 400 }
        );
      }
      const account = await prisma.creatorPayoutAccount.upsert({
        where: { userId },
        update: {
          bachsAccountId,
          defaultCurrency: region.currency,
          onboardingComplete: true,
        },
        create: {
          userId,
          bachsAccountId,
          defaultCurrency: region.currency,
          onboardingComplete: true,
        },
      });
      return NextResponse.json({ account });
    }

    // Flutterwave subaccount creation from bank code + account number
    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        {
          error:
            "Flutterwave is not configured on the server yet (FLUTTERWAVE_SECRET_KEY missing).",
        },
        { status: 400 }
      );
    }

    const accountBank = String(body.bankCode || "").trim();
    const accountNumber = String(body.accountNumber || "").trim();
    const businessName =
      String(body.businessName || user?.displayName || "Zoopcard Creator").trim();

    if (!accountBank || !accountNumber) {
      return NextResponse.json(
        { error: "Bank code and account number are required" },
        { status: 400 }
      );
    }

    const flwRes = await fetch("https://api.flutterwave.com/v3/subaccounts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        account_bank: accountBank,
        account_number: accountNumber,
        business_name: businessName,
        business_email: user?.email || "creator@zoopcard.com",
        country: countryCode,
        split_type: "percentage",
        split_value: 0.35, // 35% Zoopcard commission
      }),
    });

    const flwData = await flwRes.json();
    const subaccountId = flwData?.data?.subaccount_id;
    if (!flwRes.ok || flwData?.status !== "success" || !subaccountId) {
      throw new Error(flwData?.message || "Failed to create Flutterwave subaccount");
    }

    const account = await prisma.creatorPayoutAccount.upsert({
      where: { userId },
      update: {
        flutterwaveSubaccountId: String(subaccountId),
        defaultCurrency: region.currency,
        onboardingComplete: true,
      },
      create: {
        userId,
        flutterwaveSubaccountId: String(subaccountId),
        defaultCurrency: region.currency,
        onboardingComplete: true,
      },
    });

    return NextResponse.json({ account, subaccountId });
  } catch (error) {
    console.error("Local payout onboarding error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Local payout setup failed" },
      { status: 400 }
    );
  }
}
