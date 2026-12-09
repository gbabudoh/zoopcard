import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";

export async function GET() {
  const { errorResponse } = await requireAdminApi("CONFIGURE_ALGORITHMS");
  if (errorResponse) return errorResponse;

  try {
    const config = await prisma.algorithmConfig.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });

    return NextResponse.json({ config });
  } catch (error) {
    console.error("Algorithm config GET error:", error);
    return NextResponse.json({ error: "Failed to load algorithm config" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("CONFIGURE_ALGORITHMS");
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const likeWeight = Number(body.likeWeight);
    const rezoopWeight = Number(body.rezoopWeight);
    const cardWeight = Number(body.cardWeight);
    const recencyHalfLifeHours = Math.round(Number(body.recencyHalfLifeHours));
    const verifiedBoost = Number(body.verifiedBoost);
    const allowRegistration = Boolean(body.allowRegistration);
    const maintenanceMode = Boolean(body.maintenanceMode);

    if (
      Number.isNaN(likeWeight) ||
      Number.isNaN(rezoopWeight) ||
      Number.isNaN(cardWeight) ||
      Number.isNaN(recencyHalfLifeHours) ||
      Number.isNaN(verifiedBoost)
    ) {
      return NextResponse.json({ error: "Invalid numeric weight values" }, { status: 400 });
    }

    const config = await prisma.algorithmConfig.upsert({
      where: { id: "default" },
      update: {
        likeWeight,
        rezoopWeight,
        cardWeight,
        recencyHalfLifeHours: Math.max(1, recencyHalfLifeHours),
        verifiedBoost: Math.max(1, verifiedBoost),
        allowRegistration,
        maintenanceMode,
        updatedById: admin.id,
      },
      create: {
        id: "default",
        likeWeight,
        rezoopWeight,
        cardWeight,
        recencyHalfLifeHours: Math.max(1, recencyHalfLifeHours),
        verifiedBoost: Math.max(1, verifiedBoost),
        allowRegistration,
        maintenanceMode,
        updatedById: admin.id,
      },
    });

    await logAudit({
      actorId: admin.id,
      action: "ALGORITHM_CONFIG_UPDATED",
      targetType: "AlgorithmConfig",
      targetId: "default",
      details: `likes=${likeWeight}, rezoops=${rezoopWeight}, cards=${cardWeight}, halfLife=${recencyHalfLifeHours}h, maintenance=${maintenanceMode}`,
    });

    return NextResponse.json({ config });
  } catch (error) {
    console.error("Algorithm config PUT error:", error);
    return NextResponse.json({ error: "Failed to save algorithm config" }, { status: 500 });
  }
}
