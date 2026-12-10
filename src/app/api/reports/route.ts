import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VIOLATION_RULES, type ViolationCategoryKey } from "@/lib/safety";

const RULE_MAP = new Map(VIOLATION_RULES.map((r) => [r.category, r]));

export async function POST(req: Request) {
  try {
    const session = await auth();
    const reporterId = (session?.user as { id?: string } | undefined)?.id;
    if (!reporterId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { zoopId, targetUserId, category, details } = await req.json();

    if (!targetUserId || typeof targetUserId !== "string") {
      return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
    }

    const rule = RULE_MAP.get(category as ViolationCategoryKey);
    if (!rule) {
      return NextResponse.json({ error: "Valid violation category is required" }, { status: 400 });
    }

    const report = await prisma.violationReport.create({
      data: {
        reporterId,
        targetUserId,
        zoopId: typeof zoopId === "string" ? zoopId : null,
        category: rule.category,
        severity: rule.defaultSeverity,
        status: "OPEN",
        details: typeof details === "string" && details.trim() ? details.trim().slice(0, 500) : null,
      },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    console.error("Create report error:", error);
    return NextResponse.json({ error: "Failed to submit report" }, { status: 500 });
  }
}
