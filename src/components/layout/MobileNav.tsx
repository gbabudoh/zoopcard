"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Bell, PenSquare, User, Users, Mail } from "lucide-react";

const mobileNavItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/compose", label: "New Zoop", icon: PenSquare, special: true },
  { href: "/network", label: "Network", icon: Users },
  { href: "/notifications", label: "Alerts", icon: Bell },
  { href: "/profile", label: "Profile", icon: User },
];

export default function MobileNav() {
  const pathname = usePathname();
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    function syncNotifCount() {
      fetch("/api/notifications?countOnly=1")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && typeof data?.unreadCount === "number") {
            setUnreadNotifCount(data.unreadCount);
          }
        })
        .catch(() => {});
    }

    syncNotifCount();
    const intervalId = setInterval(syncNotifCount, 30_000);
    window.addEventListener("zoopcard-notifications-change", syncNotifCount);
    window.addEventListener("focus", syncNotifCount);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener("zoopcard-notifications-change", syncNotifCount);
      window.removeEventListener("focus", syncNotifCount);
    };
  }, []);

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 bg-card/90 backdrop-blur-md border-t border-border lg:hidden z-50 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-around px-2 h-14">
        {mobileNavItems.map((item) => {
          const isActive = pathname === item.href;
          if (item.special) {
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className="w-10 h-10 rounded-full bg-accent hover:bg-accent-hover text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform"
              >
                <item.icon className="w-5 h-5" />
              </Link>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={`relative flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl transition-colors ${
                isActive ? "text-accent" : "text-muted hover:text-text-primary"
              }`}
            >
              <item.icon className="w-5 h-5" />
              {item.href === "/notifications" && unreadNotifCount > 0 && (
                <span
                  aria-label={`${unreadNotifCount} unread notifications`}
                  className="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-badge-closed-text text-white text-[9px] font-bold flex items-center justify-center leading-none"
                >
                  {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                </span>
              )}
              {isActive && (
                <span className="mt-0.5 w-1 h-1 rounded-full bg-accent" aria-hidden="true" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
