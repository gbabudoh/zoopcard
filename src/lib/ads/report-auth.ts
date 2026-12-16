import crypto from "crypto";
import { cookies } from "next/headers";
import { safeTimingEqual } from "@/lib/payments/types";

function getReportSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "zoopcard-adslot-report-dev-secret"
  );
}

export function reportCookieName(token: string): string {
  return `zc_ad_rep_${token.slice(0, 16)}`;
}

export function signReportAccessToken(token: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = `${token}:${exp}`;
  const sig = crypto
    .createHmac("sha256", getReportSigningSecret())
    .update(payload)
    .digest("hex");
  return `${exp}.${sig}`;
}

export async function hasValidReportCookie(token: string): Promise<boolean> {
  const store = await cookies();
  const raw = store.get(reportCookieName(token))?.value;
  if (!raw) return false;

  const [expStr, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!exp || !sig || Date.now() > exp) return false;

  const expected = crypto
    .createHmac("sha256", getReportSigningSecret())
    .update(`${token}:${exp}`)
    .digest("hex");

  return safeTimingEqual(expected, sig);
}
