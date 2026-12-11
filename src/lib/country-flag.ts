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

const ISO_COUNTRY_CODES = [
  "AF","AL","DZ","AD","AO","AG","AR","AM","AU","AT","AZ","BS","BH","BD","BB","BY","BE","BZ","BJ","BT",
  "BO","BA","BW","BR","BN","BG","BF","BI","KH","CM","CA","CV","CF","TD","CL","CN","CO","KM","CG","CD",
  "CR","CI","HR","CU","CY","CZ","DK","DJ","DM","DO","EC","EG","SV","GQ","ER","EE","SZ","ET","FJ","FI",
  "FR","GA","GM","GE","DE","GH","GR","GD","GT","GN","GW","GY","HT","HN","HK","HU","IS","IN","ID","IR",
  "IQ","IE","IL","IT","JM","JP","JO","KZ","KE","KI","KW","KG","LA","LV","LB","LS","LR","LY","LI","LT",
  "LU","MO","MG","MW","MY","MV","ML","MT","MR","MU","MX","MD","MC","MN","ME","MA","MZ","MM","NA","NP",
  "NL","NZ","NI","NE","NG","MK","NO","OM","PK","PA","PG","PY","PE","PH","PL","PT","QA","RO","RU","RW",
  "SA","SN","RS","SL","SG","SK","SI","SO","ZA","KR","SS","ES","LK","SD","SR","SE","CH","SY","TW","TJ",
  "TZ","TH","TG","TT","TN","TR","UG","UA","AE","GB","US","UY","UZ","VE","VN","YE","ZM","ZW",
];

export function getCountryOptions(): { code: string; name: string; flag: string }[] {
  return ISO_COUNTRY_CODES.map((code) => ({
    code,
    name: countryCodeToName(code, code),
    flag: countryCodeToFlag(code),
  })).sort((a, b) => a.name.localeCompare(b.name));
}
