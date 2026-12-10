import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH /api/zoops/[id] — archive or unarchive a zoop (creator only)
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    if (typeof body?.archived !== "boolean") {
      return NextResponse.json(
        { error: "archived boolean is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.zoop.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Zoop not found" }, { status: 404 });
    }

    if (existing.authorId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.zoop.update({
      where: { id },
      data: { archived: body.archived },
      select: { id: true, archived: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Archive zoop error:", error);
    return NextResponse.json(
      { error: "Failed to update zoop" },
      { status: 500 }
    );
  }
}

// DELETE /api/zoops/[id] — permanently delete a zoop (creator only)
export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.zoop.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Zoop not found" }, { status: 404 });
    }

    if (existing.authorId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.zoop.delete({ where: { id } });

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("Delete zoop error:", error);
    return NextResponse.json(
      { error: "Failed to delete zoop" },
      { status: 500 }
    );
  }
}
