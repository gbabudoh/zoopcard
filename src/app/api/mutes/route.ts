import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mediaUrl } from "@/lib/imgproxy";

async function resolveAvatar(val: string | null): Promise<string | null> {
  if (!val) return null;
  if (val.startsWith("http") || val.startsWith("data:image/")) return val;
  return mediaUrl(val);
}

// GET /api/mutes — list users muted by the current user
export async function GET() {
  try {
    const session = await auth();
    const currentUserId = (session?.user as { id?: string } | undefined)?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await prisma.userMute.findMany({
      where: { muterId: currentUserId },
      orderBy: { createdAt: "desc" },
      include: {
        muted: {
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
        ...r.muted,
        avatar: await resolveAvatar(r.muted.avatar),
        mutedAt: r.createdAt.toISOString(),
      }))
    );

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Get mutes error:", error);
    return NextResponse.json({ error: "Failed to load muted users" }, { status: 500 });
  }
}

// POST /api/mutes — mute or unmute a user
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

    const existing = await prisma.userMute.findUnique({
      where: { muterId_mutedId: { muterId: currentUserId, mutedId: targetUserId } },
      select: { id: true },
    });

    const desired = typeof body?.muted === "boolean" ? body.muted : !existing;

    if (desired && !existing) {
      await prisma.userMute.create({
        data: { muterId: currentUserId, mutedId: targetUserId },
      });
    } else if (!desired && existing) {
      await prisma.userMute.delete({ where: { id: existing.id } });
    }

    return NextResponse.json({ muted: desired });
  } catch (error) {
    console.error("Toggle mute error:", error);
    return NextResponse.json({ error: "Failed to update mute" }, { status: 500 });
  }
}
