import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_PERMISSIONS,
  hasPermission,
  isAdminRole,
  type AdminPermission,
  type AdminUserSession,
  type UserRole,
} from "@/lib/admin-permissions";

export {
  ADMIN_PERMISSIONS,
  hasPermission,
  isAdminRole,
  type AdminPermission,
  type AdminUserSession,
  type UserRole,
};

/**
 * Resolves the current authenticated admin from NextAuth session + fresh DB lookup
 * so revoked permissions or suspended admins take effect immediately.
 */
export async function getAdminSession(): Promise<AdminUserSession | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      status: true,
      permissions: true,
    },
  });

  if (!dbUser || dbUser.status === "SUSPENDED" || !isAdminRole(dbUser.role)) {
    return null;
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.displayName,
    role: dbUser.role,
    status: dbUser.status,
    permissions: dbUser.permissions,
  };
}

export async function requireAdminApi(
  permission?: AdminPermission | "SUPER_ADMIN_ONLY"
): Promise<
  | { admin: AdminUserSession; errorResponse?: never }
  | { admin?: never; errorResponse: NextResponse }
> {
  const admin = await getAdminSession();
  if (!admin) {
    return {
      errorResponse: NextResponse.json({ error: "Admin authentication required" }, { status: 401 }),
    };
  }
  if (!hasPermission(admin, permission)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Insufficient admin permissions" },
        { status: 403 }
      ),
    };
  }
  return { admin };
}

export async function logAudit(params: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        details: params.details ?? null,
      },
    });
  } catch (error) {
    console.error("Audit log error:", error);
  }
}
