import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";
import { countryCodeToFlag, countryCodeToName } from "@/lib/country-flag";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/profile-views — list who viewed the current user's profile
export async function GET() {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [totalViews, rows] = await Promise.all([
      prisma.profileView.count({ where: { profileUserId: userId } }),
      prisma.profileView.findMany({
        where: { profileUserId: userId },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          viewer: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatar: true,
              verified: true,
            },
          },
        },
      }),
    ]);

    const uniqueViewerIds = new Set(
      rows.map((r) => r.viewerId).filter((id): id is string => Boolean(id))
    );

    const views = await Promise.all(
      rows.map(async (r) => {
        const flag = countryCodeToFlag(r.countryCode);
        const country = countryCodeToName(r.countryCode, r.country);
        return {
          id: r.id,
          createdAt: r.createdAt.toISOString(),
          countryCode: r.countryCode,
          country,
          city: r.city,
          flag,
          viewer: r.viewer
            ? {
                id: r.viewer.id,
                username: r.viewer.username,
                displayName: r.viewer.displayName,
                avatar: await resolveAvatar(r.viewer.avatar),
                verified: r.viewer.verified,
              }
            : null,
        };
      })
    );

    return NextResponse.json({
      totalViews,
      uniqueViewers: uniqueViewerIds.size,
      views,
    });
  } catch (error) {
    console.error("Profile views GET error:", error);
    return NextResponse.json({ error: "Failed to load profile views" }, { status: 500 });
  }
}
