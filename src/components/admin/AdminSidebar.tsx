"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Users,
  ShieldAlert,
  Sliders,
  ScrollText,
  KeyRound,
  LogOut,
  ArrowUpRight,
  Activity,
  Globe,
  Megaphone,
  Layers,
} from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import type { AdminPermission, AdminUserSession } from "@/lib/admin-permissions";

interface AdminNavItem {
  href: string;
  label: string;
  icon: typeof BarChart3;
  permission?: AdminPermission | "SUPER_ADMIN_ONLY";
}

const navItems: AdminNavItem[] = [
  { href: "/admin", label: "Overview & Analytics", icon: BarChart3, permission: "VIEW_ANALYTICS" },
  { href: "/admin/live", label: "Live Presence", icon: Globe, permission: "VIEW_ANALYTICS" },
  { href: "/admin/users", label: "Accounts & Users", icon: Users, permission: "MANAGE_USERS" },
  { href: "/admin/moderation", label: "Content Moderation", icon: ShieldAlert, permission: "MODERATE_CONTENT" },
  { href: "/admin/algorithms", label: "Feed Algorithms", icon: Sliders, permission: "CONFIGURE_ALGORITHMS" },
  { href: "/admin/adslot", label: "AdSLOT Engine", icon: Megaphone, permission: "VIEW_ANALYTICS" },
  { href: "/admin/adrail", label: "AdRAIL Monitor", icon: Layers, permission: "VIEW_ANALYTICS" },
  { href: "/admin/security", label: "Security & Live Intel", icon: Activity, permission: "MANAGE_SECURITY" },
  { href: "/admin/audit", label: "Audit Logs", icon: ScrollText, permission: "VIEW_AUDIT_LOGS" },
  { href: "/admin/admins", label: "Admin Accounts", icon: KeyRound, permission: "SUPER_ADMIN_ONLY" },
];

export default function AdminSidebar({ admin }: { admin: AdminUserSession }) {
  const pathname = usePathname();

  const visibleItems = navItems.filter((item) => {
    if (admin.role === "SUPER_ADMIN") return true;
    if (item.permission === "SUPER_ADMIN_ONLY") return false;
    if (!item.permission) return true;
    return admin.permissions.includes(item.permission);
  });

  return (
    <aside className="sticky top-0 z-30 w-full lg:w-64 lg:h-screen lg:overflow-y-auto shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-card/95 backdrop-blur-md lg:bg-card flex flex-col justify-between p-4">
      <div className="space-y-4 lg:space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-2">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center">
              <span className="text-white font-bold text-base leading-none">Z</span>
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-text-primary leading-none">
                zoopcard
              </p>
              <p className="text-[11px] font-medium text-muted mt-0.5">Enterprise Admin</p>
            </div>
          </Link>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              admin.role === "SUPER_ADMIN"
                ? "bg-accent-tint text-accent"
                : "bg-subtle border border-border text-text-primary"
            }`}
          >
            {admin.role === "SUPER_ADMIN" ? "Super" : "Admin"}
          </span>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Admin navigation"
          className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-1 lg:pb-0"
        >
          {visibleItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-accent-tint text-accent font-semibold"
                    : "text-muted hover:bg-subtle hover:text-text-primary"
                }`}
              >
                <item.icon className={`w-4 h-4 ${active ? "text-accent" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls */}
      <div className="hidden lg:block space-y-3 pt-4 border-t border-border">
        <ThemeToggle variant="segmented" />

        <Link
          href="/"
          className="flex items-center justify-between px-3 py-2 rounded-xl bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 transition-colors"
        >
          <span>Open Main Platform</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-muted" />
        </Link>

        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-text-primary truncate">
              {admin.name ?? "Administrator"}
            </p>
            <p className="text-[11px] text-muted truncate">{admin.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/admin/login" })}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-lg text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
