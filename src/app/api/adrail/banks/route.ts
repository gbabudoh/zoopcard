import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

interface BankItem {
  code: string;
  name: string;
}

const FALLBACK_BANKS: Record<string, BankItem[]> = {
  NG: [
    { code: "044", name: "Access Bank" },
    { code: "058", name: "Guaranty Trust Bank (GTBank)" },
    { code: "057", name: "Zenith Bank" },
    { code: "011", name: "First Bank of Nigeria" },
    { code: "033", name: "United Bank for Africa (UBA)" },
    { code: "070", name: "Fidelity Bank" },
    { code: "214", name: "First City Monument Bank (FCMB)" },
    { code: "221", name: "Stanbic IBTC Bank" },
    { code: "232", name: "Sterling Bank" },
    { code: "032", name: "Union Bank" },
    { code: "035", name: "Wema Bank" },
    { code: "50211", name: "Kuda Bank" },
    { code: "999992", name: "OPay" },
    { code: "999991", name: "PalmPay" },
    { code: "50515", name: "Moniepoint MFB" },
  ],
  GH: [
    { code: "GH030100", name: "GCB Bank" },
    { code: "GH130100", name: "Ecobank Ghana" },
    { code: "GH190100", name: "Stanbic Bank Ghana" },
    { code: "GH240100", name: "Fidelity Bank Ghana" },
    { code: "MTN", name: "MTN Mobile Money" },
  ],
  KE: [
    { code: "01", name: "Kenya Commercial Bank (KCB)" },
    { code: "68", name: "Equity Bank" },
    { code: "11", name: "Co-operative Bank" },
    { code: "03", name: "Absa Bank Kenya" },
    { code: "MPS", name: "M-Pesa" },
  ],
  ZA: [
    { code: "632005", name: "Absa Bank" },
    { code: "470010", name: "Capitec Bank" },
    { code: "250655", name: "First National Bank (FNB)" },
    { code: "198765", name: "Nedbank" },
    { code: "051001", name: "Standard Bank" },
  ],
};

export async function GET(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const country = (url.searchParams.get("country") || "NG")
    .trim()
    .toUpperCase()
    .slice(0, 2);

  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
  if (secretKey) {
    try {
      const res = await fetch(`https://api.flutterwave.com/v3/banks/${country}`, {
        headers: { Authorization: `Bearer ${secretKey}` },
      });
      const data = await res.json();
      if (res.ok && data?.status === "success" && Array.isArray(data?.data)) {
        const banks: BankItem[] = data.data
          .map((b: { code?: string; name?: string }) => ({
            code: String(b.code || ""),
            name: String(b.name || ""),
          }))
          .filter((b: BankItem) => b.code && b.name)
          .sort((a: BankItem, b: BankItem) => a.name.localeCompare(b.name));
        return NextResponse.json({ banks, source: "live" });
      }
    } catch {
      // fall back to static list
    }
  }

  return NextResponse.json({
    banks: FALLBACK_BANKS[country] || [],
    source: "fallback",
  });
}
