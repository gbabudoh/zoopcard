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
