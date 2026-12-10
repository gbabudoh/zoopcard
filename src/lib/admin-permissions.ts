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
