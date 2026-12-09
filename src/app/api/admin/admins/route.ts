import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ADMIN_PERMISSIONS, logAudit, requireAdminApi } from "@/lib/admin-auth";

const VALID_PERMISSIONS = new Set<string>(ADMIN_PERMISSIONS.map((p) => p.key));

function sanitizePermissions(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(input.filter((p): p is string => typeof p === "string" && VALID_PERMISSIONS.has(p)))
  );
}

// GET /api/admin/admins — Super Admin only: list all ADMIN and SUPER_ADMIN accounts
export async function GET() {
  const { errorResponse } = await requireAdminApi("SUPER_ADMIN_ONLY");
  if (errorResponse) return errorResponse;

  try {
    const admins = await prisma.user.findMany({
      where: {
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
      },
      orderBy: [{ role: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        role: true,
        status: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ admins });
  } catch (error) {
    console.error("SuperAdmin admins GET error:", error);
    return NextResponse.json({ error: "Failed to fetch admin accounts" }, { status: 500 });
  }
}

// POST /api/admin/admins — Super Admin only: create a basic ADMIN account with permission grants
export async function POST(req: Request) {
  const { admin: superAdmin, errorResponse } = await requireAdminApi("SUPER_ADMIN_ONLY");
  if (errorResponse) return errorResponse;

  try {
    const { displayName, username, email, password, permissions } = await req.json();

    if (!displayName?.trim() || !username?.trim() || !email?.trim() || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const cleanUsername = String(username)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");

    const cleanEmail = String(email).trim().toLowerCase();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: cleanEmail }, { username: cleanUsername }] },
    });

    if (existing) {
      return NextResponse.json(
        { error: existing.email === cleanEmail ? "Email already in use" : "Username already taken" },
        { status: 409 }
      );
    }

    const grantedPermissions = sanitizePermissions(permissions);
    const passwordHash = await bcrypt.hash(String(password), 12);

    const created = await prisma.user.create({
      data: {
        displayName: String(displayName).trim(),
        username: cleanUsername,
        email: cleanEmail,
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE",
        verified: true,
        permissions: grantedPermissions,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        role: true,
        status: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await logAudit({
      actorId: superAdmin.id,
      action: "ADMIN_CREATED",
      targetType: "User",
      targetId: created.id,
      details: `Created basic admin @${created.username} with permissions: ${
        grantedPermissions.length ? grantedPermissions.join(", ") : "none"
      }`,
    });

    return NextResponse.json({ admin: created }, { status: 201 });
  } catch (error) {
    console.error("SuperAdmin create admin error:", error);
    return NextResponse.json({ error: "Failed to create admin account" }, { status: 500 });
  }
}

// PATCH /api/admin/admins — Super Admin only: update permissions or status of a basic ADMIN
export async function PATCH(req: Request) {
  const { admin: superAdmin, errorResponse } = await requireAdminApi("SUPER_ADMIN_ONLY");
  if (errorResponse) return errorResponse;

  try {
    const { adminId, permissions, status } = await req.json();
    if (!adminId || typeof adminId !== "string") {
      return NextResponse.json({ error: "adminId is required" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id: adminId },
      select: { id: true, role: true, username: true },
    });

    if (!target || (target.role !== "ADMIN" && target.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Admin account not found" }, { status: 404 });
    }

    if (target.id === superAdmin.id) {
      return NextResponse.json(
        { error: "Cannot alter your own Super Admin account here" },
        { status: 400 }
      );
    }

    const nextPermissions = permissions !== undefined ? sanitizePermissions(permissions) : undefined;

    const updated = await prisma.user.update({
      where: { id: adminId },
      data: {
        ...(nextPermissions !== undefined ? { permissions: nextPermissions } : {}),
        ...(status === "ACTIVE" || status === "SUSPENDED" ? { status } : {}),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        role: true,
        status: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await logAudit({
      actorId: superAdmin.id,
      action: "ADMIN_PERMISSIONS_UPDATED",
      targetType: "User",
      targetId: adminId,
      details: `@${target.username} ${
        nextPermissions !== undefined ? `permissions=[${nextPermissions.join(", ")}] ` : ""
      }${status ? `status=${status}` : ""}`.trim(),
    });

    return NextResponse.json({ admin: updated });
  } catch (error) {
    console.error("SuperAdmin update admin error:", error);
    return NextResponse.json({ error: "Failed to update admin account" }, { status: 500 });
  }
}
