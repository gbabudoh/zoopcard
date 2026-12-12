import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH /api/account — deactivate current user's account (reversible on next sign-in)
export async function PATCH(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (body?.action === "complete_onboarding") {
      await prisma.user.update({
        where: { id: userId },
        data: { onboardingCompletedAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }

    if (body?.action !== "deactivate") {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        status: "DEACTIVATED",
        sessionVersion: { increment: 1 },
      },
    });

    return NextResponse.json({ ok: true, status: "DEACTIVATED" });
  } catch (error) {
    console.error("Deactivate account error:", error);
    return NextResponse.json({ error: "Failed to deactivate account" }, { status: 500 });
  }
}

// DELETE /api/account — permanently delete current user's account and all data
export async function DELETE() {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.user.delete({ where: { id: userId } });

    return NextResponse.json({ ok: true, deleted: true });
  } catch (error) {
    console.error("Delete account error:", error);
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
