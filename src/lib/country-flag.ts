export function countryCodeToFlag(code: string | null | undefined): string {
  if (!code) return "🌐";
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return "🌐";
  const A = 0x1f1e6;
  return String.fromCodePoint(
    A + clean.charCodeAt(0) - 65,
    A + clean.charCodeAt(1) - 65
  );
}

const regionFormatter =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

export function countryCodeToName(
  code: string | null | undefined,
  fallback?: string | null
): string {
  if (!code) return fallback || "Local / Unknown";
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return fallback || code;
  try {
    return regionFormatter?.of(clean) || fallback || clean;
  } catch {
    return fallback || clean;
  }
}
