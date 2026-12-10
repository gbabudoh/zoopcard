import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractMetaFromHeaders } from "@/lib/security";

// POST /api/presence — update current user's lastActiveAt and location/IP
export async function POST(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    const meta = extractMetaFromHeaders(req.headers);
    const hasGeo = meta.location && meta.location !== "Local / Unknown";

    await prisma.user.update({
      where: { id: userId },
      data: {
        lastActiveAt: new Date(),
        ...(meta.ipAddress && meta.ipAddress !== "unknown" ? { lastLoginIp: meta.ipAddress } : {}),
        ...(hasGeo ? { lastLoginLocation: meta.location } : {}),
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
