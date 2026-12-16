import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  reportCookieName,
  signReportAccessToken,
} from "@/lib/ads/report-auth";

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  try {
    const body = await req.json();
    const pin = String(body.pin || "").trim();
    if (!pin) {
      return NextResponse.json({ error: "PIN is required" }, { status: 400 });
    }

    const campaign = await prisma.adCampaign.findUnique({
      where: { reportToken: token },
      select: { id: true, reportPinHash: true },
    });

    if (!campaign || !campaign.reportPinHash) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const valid = await bcrypt.compare(pin, campaign.reportPinHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    const res = NextResponse.json({ verified: true });
    res.cookies.set(reportCookieName(token), signReportAccessToken(token), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (error) {
    console.error("Report PIN verify error:", error);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
