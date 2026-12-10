import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export interface RequestMeta {
  ipAddress: string;
  country: string;
  city: string;
  device: string;
}

export function parseUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome/")) browser = "Safari";

  let os = "Unknown OS";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS")) os = "macOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  return `${browser} · ${os}`;
}

export function extractMetaFromHeaders(hdrs: Headers): RequestMeta {
  const forwarded = hdrs.get("x-forwarded-for");
  const realIp = hdrs.get("x-real-ip");
  const rawIp = forwarded ? forwarded.split(",")[0]?.trim() : realIp?.trim();
  const ipAddress = rawIp || "127.0.0.1";

  const isLocal =
    ipAddress === "127.0.0.1" ||
    ipAddress === "::1" ||
    ipAddress.startsWith("::ffff:127.") ||
    ipAddress.startsWith("192.168.") ||
    ipAddress.startsWith("10.");

  const country =
    hdrs.get("cf-ipcountry") ||
    hdrs.get("x-vercel-ip-country") ||
    (isLocal ? "Localhost" : "Unknown");

  const city =
    hdrs.get("x-vercel-ip-city") ||
    hdrs.get("cf-ipcity") ||
    (isLocal ? "Local Dev" : "Unknown");

  const device = parseUserAgent(hdrs.get("user-agent"));

  return { ipAddress, country, city, device };
}

export async function getCurrentRequestMeta(): Promise<RequestMeta> {
  try {
    const hdrs = await headers();
    return extractMetaFromHeaders(hdrs);
  } catch {
    return {
      ipAddress: "127.0.0.1",
      country: "Localhost",
      city: "Local Dev",
      device: "Unknown device",
    };
  }
}

export async function isIpBlocked(ipAddress: string): Promise<boolean> {
  try {
    const found = await prisma.blockedIp.findUnique({
      where: { ipAddress },
      select: { id: true },
    });
    return Boolean(found);
  } catch {
    return false;
  }
}

export async function recordSecurityEvent(params: {
  userId?: string | null;
  email?: string | null;
  eventType: string;
  meta?: RequestMeta;
  aiSummary?: string;
  aiSignals?: string[];
  baseRisk?: number;
  metadata?: string;
}) {
  try {
    const meta = params.meta ?? (await getCurrentRequestMeta());
    const signals = [...(params.aiSignals ?? [])];
    let riskScore = params.baseRisk ?? 0;

    if (params.userId) {
      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
      const [user, recentFailures, recentPosts] = await Promise.all([
        prisma.user.findUnique({
          where: { id: params.userId },
          select: { lastLoginIp: true, lastLoginLocation: true, strikeCount: true },
        }),
        prisma.securityEvent.count({
          where: {
            userId: params.userId,
            eventType: "LOGIN_FAILED",
            createdAt: { gte: fifteenMinAgo },
          },
        }),
        prisma.securityEvent.count({
          where: {
            userId: params.userId,
            eventType: { in: ["ZOOP_POSTED", "CARD_POSTED"] },
            createdAt: { gte: fifteenMinAgo },
          },
        }),
      ]);

      const locationLabel = `${meta.city}, ${meta.country}`;
      if (user?.lastLoginIp && user.lastLoginIp !== meta.ipAddress) {
        riskScore += 20;
        signals.push(`New IP detected (${user.lastLoginIp} -> ${meta.ipAddress})`);
      }
      if (user?.lastLoginLocation && user.lastLoginLocation !== locationLabel) {
        riskScore += 15;
        signals.push(`Location shift (${user.lastLoginLocation} -> ${locationLabel})`);
      }
      if (recentFailures >= 3) {
        riskScore += 30;
        signals.push(`${recentFailures} failed login attempts in 15m`);
      }
      if (recentPosts >= 10) {
        riskScore += 25;
        signals.push(`High posting velocity (${recentPosts} posts in 15m)`);
      }
      if ((user?.strikeCount ?? 0) > 0) {
        riskScore += Math.min(30, (user?.strikeCount ?? 0) * 15);
        signals.push(`Account has ${user?.strikeCount} policy strike(s)`);
      }

      const clampedRisk = Math.min(100, riskScore);
      await prisma.user.update({
        where: { id: params.userId },
        data: {
          lastActiveAt: new Date(),
          riskScore: clampedRisk,
          ...(params.eventType === "LOGIN_SUCCESS"
            ? {
                lastLoginIp: meta.ipAddress,
                lastLoginLocation: locationLabel,
              }
            : {}),
        },
      });
      riskScore = clampedRisk;
    }

    await prisma.securityEvent.create({
      data: {
        userId: params.userId ?? null,
        email: params.email ?? null,
        eventType: params.eventType,
        ipAddress: meta.ipAddress,
        country: meta.country,
        city: meta.city,
        device: meta.device,
        riskScore: Math.min(100, riskScore),
        aiSummary: params.aiSummary ?? (signals.length ? signals.join("; ") : null),
        aiSignals: signals,
        metadata: params.metadata ?? null,
      },
    });
  } catch (error) {
    console.error("Security event error:", error);
  }
}
