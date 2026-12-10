import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import PublicProfileView from "@/components/profile/PublicProfileView";

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const cleanHandle = decodeURIComponent(username).replace(/^@+/, "").trim().toLowerCase();

  try {
    const user = await prisma.user.findUnique({
      where: { username: cleanHandle },
      select: {
        displayName: true,
        username: true,
        bio: true,
        avatar: true,
        role: true,
        status: true,
      },
    });

    if (!user || user.role !== "USER" || user.status !== "ACTIVE") {
      return {
        title: "Account not found",
        robots: { index: false, follow: false },
      };
    }

    const description =
      user.bio?.trim().slice(0, 155) ||
      `View ${user.displayName} (@${user.username}) on zoopcard — Social, Safer.`;

    return {
      title: `${user.displayName} (@${user.username})`,
      description,
      alternates: { canonical: `/u/${encodeURIComponent(user.username)}` },
      openGraph: {
        type: "profile",
        title: `${user.displayName} (@${user.username}) — zoopcard`,
        description,
        images: user.avatar ? [{ url: user.avatar }] : undefined,
      },
    };
  } catch {
    return {
      title: `@${cleanHandle}`,
      alternates: { canonical: `/u/${encodeURIComponent(cleanHandle)}` },
    };
  }
}

async function PublicProfileContent({ params }: Props) {
  const { username } = await params;
  return <PublicProfileView username={username} />;
}

export default function UserProfilePage({ params }: Props) {
  return (
    <Suspense fallback={<div className="p-12 text-sm text-muted">Loading profile...</div>}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
