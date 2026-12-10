const AUTOMATED_UA_RE =
  /\b(curl|wget|python-requests|python-urllib|scrapy|httpie|postmanruntime|go-http-client|java\/|perl|ruby)\b/i;

export function detectAutomatedBot(
  req: Request,
  body?: Record<string, unknown> | null
): { blocked: boolean; reason?: string } {
  // 1. Honeypot trap: legitimate users never fill hidden `_hp` / `website` field
  if (body && typeof body._hp === "string" && body._hp.trim().length > 0) {
    return { blocked: true, reason: "Honeypot triggered" };
  }

  // 2. Automated script / CLI User-Agent check on auth endpoints
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua.trim() || AUTOMATED_UA_RE.test(ua)) {
    return { blocked: true, reason: "Automated client blocked" };
  }

  return { blocked: false };
}
