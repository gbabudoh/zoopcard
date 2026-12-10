import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const ADMIN_PERMISSIONS = [
  {
    key: "VIEW_ANALYTICS",
    label: "View Analytics",
    description: "Access platform KPIs, growth stats, and engagement metrics.",
  },
  {
    key: "MANAGE_USERS",
    label: "Manage Users",
    description: "Search accounts, grant verification, and suspend/restore users.",
  },
  {
    key: "MODERATE_CONTENT",
    label: "Moderate Content",
    description: "Review and remove policy-violating zoops and card-rails.",
  },
  {
    key: "CONFIGURE_ALGORITHMS",
    label: "Configure Algorithms",
    description: "Adjust For You / Trending ranking weights and platform toggles.",
  },
  {
    key: "VIEW_AUDIT_LOGS",
    label: "View Audit Logs",
    description: "Inspect immutable history of all administrative actions.",
  },
  {
    key: "MANAGE_SECURITY",
    label: "Security & Live Intel",
    description: "Monitor live activity, IP/locations, risk scores, and block IPs.",
  },
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]["key"];
export type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export interface AdminUserSession {
  id: string;
  email: string | null;
  name: string | null;
  role: UserRole;
  status: string;
  permissions: string[];
}

export function isAdminRole(role?: string | null): role is "ADMIN" | "SUPER_ADMIN" {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function hasPermission(
  user: Pick<AdminUserSession, "role" | "permissions">,
  permission?: AdminPermission | "SUPER_ADMIN_ONLY"
): boolean {
  if (user.role === "SUPER_ADMIN") return true;
  if (user.role !== "ADMIN") return false;
  if (!permission) return true;
  if (permission === "SUPER_ADMIN_ONLY") return false;
  return user.permissions.includes(permission);
}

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
