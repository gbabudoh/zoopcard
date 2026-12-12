import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";
import Sidebar from "@/components/layout/Sidebar";
import RightPanel from "@/components/layout/RightPanel";
import MobileNav from "@/components/layout/MobileNav";
import PresenceHeartbeat from "@/components/layout/PresenceHeartbeat";
import OnboardingModal from "@/components/onboarding/OnboardingModal";

async function MainGate({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!session?.user || !userId) {
    redirect("/welcome");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      displayName: true,
      username: true,
      email: true,
      avatar: true,
      showOnlineStatus: true,
      onboardingCompletedAt: true,
      _count: { select: { followers: true, following: true, zoops: true } },
    },
  });

  const rawAvatar = dbUser?.avatar;
  const resolvedAvatar =
    rawAvatar &&
    !rawAvatar.startsWith("http") &&
    !rawAvatar.startsWith("data:image/")
      ? await mediaUrl(rawAvatar)
      : rawAvatar ?? null;

  const user = {
    id: dbUser?.id ?? userId,
    name: dbUser?.displayName ?? session.user.name ?? "User",
    username: dbUser?.username ?? null,
    email: dbUser?.email ?? session.user.email ?? "",
    avatar: resolvedAvatar,
    followingCount: dbUser?._count.following ?? 0,
    followersCount: dbUser?._count.followers ?? 0,
  };

  return (
    <div className="min-h-screen flex justify-center">
      <div className="flex w-full max-w-[1280px]">
        {/* Left sidebar — hidden on mobile */}
        <div className="hidden lg:block">
          <Sidebar user={user} />
        </div>

        {/* Main content */}
        <main className="flex-1 min-w-0 lg:border-x border-border pb-16 lg:pb-0">
          {children}
        </main>

        {/* Right panel — hidden on smaller screens */}
        <RightPanel />
      </div>

      {/* Mobile bottom nav */}
      <MobileNav />
      <PresenceHeartbeat />
      {dbUser && !dbUser.onboardingCompletedAt && dbUser._count.zoops === 0 && (
        <OnboardingModal userId={user.id} />
      )}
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
