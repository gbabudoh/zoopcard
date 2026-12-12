import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/blocks — list users blocked by the current user
export async function GET() {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await prisma.userBlock.findMany({
      where: { blockerId: currentUserId },
      orderBy: { createdAt: "desc" },
      include: {
        blocked: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
            verified: true,
          },
        },
      },
    });

    const users = await Promise.all(
      rows.map(async (r) => ({
        ...r.blocked,
        avatar: await resolveAvatar(r.blocked.avatar),
        blockedAt: r.createdAt.toISOString(),
      }))
    );

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Get blocks error:", error);
    return NextResponse.json({ error: "Failed to load blocked users" }, { status: 500 });
  }
}

// POST /api/blocks — block or unblock a user (blocking also severs mutual follows)
export async function POST(req: Request) {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const targetUserId = typeof body?.targetUserId === "string" ? body.targetUserId.trim() : "";
    if (!targetUserId || targetUserId === currentUserId) {
      return NextResponse.json({ error: "Invalid target user" }, { status: 400 });
    }

    const existing = await prisma.userBlock.findUnique({
      where: { blockerId_blockedId: { blockerId: currentUserId, blockedId: targetUserId } },
      select: { id: true },
    });

    const desired = typeof body?.blocked === "boolean" ? body.blocked : !existing;

    if (desired) {
      await prisma.$transaction([
        ...(existing
          ? []
          : [
              prisma.userBlock.create({
                data: { blockerId: currentUserId, blockedId: targetUserId },
              }),
            ]),
        // Sever follow relationships in both directions when blocking.
        prisma.follow.deleteMany({
          where: {
            OR: [
              { followerId: currentUserId, followingId: targetUserId },
              { followerId: targetUserId, followingId: currentUserId },
            ],
          },
        }),
      ]);
    } else if (existing) {
      await prisma.userBlock.delete({ where: { id: existing.id } });
    }

    return NextResponse.json({ blocked: desired });
  } catch (error) {
    console.error("Toggle block error:", error);
    return NextResponse.json({ error: "Failed to update block" }, { status: 500 });
  }
}
