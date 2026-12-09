import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Sidebar from "@/components/layout/Sidebar";
import RightPanel from "@/components/layout/RightPanel";
import MobileNav from "@/components/layout/MobileNav";

async function MainGate({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!session?.user || !userId) {
    redirect("/welcome");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { displayName: true, username: true, email: true },
  });

  const user = {
    name: dbUser?.displayName ?? session.user.name ?? "User",
    username: dbUser?.username ?? null,
    email: dbUser?.email ?? session.user.email ?? "",
  };

  return (
    <div className="min-h-screen flex justify-center">
      <div className="flex w-full max-w-[1280px]">
        {/* Left sidebar — hidden on mobile */}
        <div className="hidden lg:block">
          <Sidebar user={user} />
        </div>

        {/* Main content */}
        <main className="flex-1 min-w-0 border-x border-border">
          {children}
        </main>

        {/* Right panel — hidden on smaller screens */}
        <RightPanel />
      </div>

      {/* Mobile bottom nav */}
      <MobileNav />
    </div>
  );
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <MainGate>{children}</MainGate>
    </Suspense>
  );
}
