"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Bell, PenSquare, User } from "lucide-react";

const mobileNavItems = [
  { href: "/", icon: Home },
  { href: "/search", icon: Search },
  { href: "/compose", icon: PenSquare, special: true },
  { href: "/notifications", icon: Bell },
  { href: "/profile", icon: User },
];

export default function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border lg:hidden z-50">
      <div className="flex items-center justify-around py-2">
        {mobileNavItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`p-2.5 rounded-xl transition-colors ${
                item.special
                  ? "bg-accent hover:bg-accent-hover text-white"
                  : isActive
                  ? "text-accent"
                  : "text-muted hover:text-text-primary"
              }`}
            >
              <item.icon className="w-5 h-5" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
