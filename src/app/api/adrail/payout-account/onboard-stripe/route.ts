import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRegionPayoutConfig } from "@/lib/payments/regions";

export async function POST(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json(
      { error: "Stripe is not configured on the server yet (STRIPE_SECRET_KEY missing)." },
      { status: 400 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, countryCode: true },
    });

    const country = String(body.countryCode || user?.countryCode || "US")
      .trim()
      .toUpperCase()
      .slice(0, 2);
    const region = getRegionPayoutConfig(country);

    let payoutAccount = await prisma.creatorPayoutAccount.findUnique({
      where: { userId },
    });

    let stripeConnectId = payoutAccount?.stripeConnectId || null;

    if (!stripeConnectId) {
      const acctParams = new URLSearchParams();
      acctParams.set("type", "express");
      acctParams.set("country", country);
      if (user?.email) acctParams.set("email", user.email);
      acctParams.set("capabilities[transfers][requested]", "true");

      const acctRes = await fetch("https://api.stripe.com/v1/accounts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: acctParams.toString(),
      });
      const acctData = await acctRes.json();
      if (!acctRes.ok || !acctData?.id) {
        throw new Error(acctData?.error?.message || "Failed to create Stripe Connect account");
      }
      stripeConnectId = String(acctData.id);

      payoutAccount = await prisma.creatorPayoutAccount.upsert({
        where: { userId },
        update: {
          stripeConnectId,
          defaultCurrency: region.currency,
          onboardingComplete: true,
        },
        create: {
          userId,
          stripeConnectId,
          defaultCurrency: region.currency,
          onboardingComplete: true,
        },
      });
    }

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXTAUTH_URL ||
      new URL(req.url).origin;

    const linkParams = new URLSearchParams();
    linkParams.set("account", stripeConnectId);
    linkParams.set("refresh_url", `${origin}/adrail?stripe_refresh=1`);
    linkParams.set("return_url", `${origin}/adrail?stripe_connected=1`);
    linkParams.set("type", "account_onboarding");

    const linkRes = await fetch("https://api.stripe.com/v1/account_links", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: linkParams.toString(),
    });
    const linkData = await linkRes.json();
    if (!linkRes.ok || !linkData?.url) {
      throw new Error(linkData?.error?.message || "Failed to generate Stripe onboarding link");
    }

    return NextResponse.json({
      url: linkData.url,
      stripeConnectId,
      account: payoutAccount,
    });
  } catch (error) {
    console.error("Stripe Express onboarding error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Stripe onboarding failed" },
      { status: 400 }
    );
  }
}
