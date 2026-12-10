import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";
import { ONLINE_WINDOW_MS, isUserOnline } from "@/lib/presence";

export async function GET(req: Request) {
  const { errorResponse } = await requireAdminApi("MANAGE_USERS");
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status");

    const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);

    const rows = await prisma.user.findMany({
      where: {
        role: "USER",
        ...(status === "ACTIVE" || status === "SUSPENDED" ? { status } : {}),
        ...(status === "ONLINE" ? { lastActiveAt: { gte: onlineSince } } : {}),
        ...(q
          ? {
              OR: [
                { username: { contains: q, mode: "insensitive" } },
                { displayName: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ lastActiveAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        bio: true,
        verified: true,
        emailVerified: true,
        role: true,
        status: true,
        lastActiveAt: true,
        lastLoginLocation: true,
        lastLoginIp: true,
        showOnlineStatus: true,
        createdAt: true,
        securityEvents: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            eventType: true,
            ipAddress: true,
            country: true,
            city: true,
            createdAt: true,
          },
        },
        _count: {
          select: { zoops: true, cards: true, followers: true },
        },
      },
    });

    const users = rows.map((u) => ({
      ...u,
      isOnline: isUserOnline(true, u.lastActiveAt),
    }));

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Admin users GET error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("MANAGE_USERS");
  if (errorResponse) return errorResponse;

  try {
    const { userId, verified, status } = await req.json();
    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, username: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role !== "USER") {
      return NextResponse.json(
        { error: "Admin accounts can only be managed in Admin Accounts" },
        { status: 403 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(typeof verified === "boolean" ? { verified } : {}),
        ...(status === "ACTIVE" || status === "SUSPENDED" ? { status } : {}),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        verified: true,
        role: true,
        status: true,
      },
    });

    await logAudit({
      actorId: admin.id,
      action: "USER_UPDATED",
      targetType: "User",
      targetId: userId,
      details: `@${target.username} (${typeof verified === "boolean" ? `verified=${verified} ` : ""}${status ? `status=${status}` : ""})`.trim(),
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Admin users PATCH error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("MANAGE_USERS");
  if (errorResponse) return errorResponse;

  try {
    const { userId } = await req.json();
    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, username: true, email: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role !== "USER") {
      return NextResponse.json(
        { error: "Admin accounts cannot be deleted from Accounts & Users" },
        { status: 403 }
      );
    }

    await prisma.user.delete({ where: { id: userId } });

    await logAudit({
      actorId: admin.id,
      action: "USER_DELETED",
      targetType: "User",
      targetId: userId,
      details: `Deleted @${target.username} (${target.email})`,
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Admin users DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
