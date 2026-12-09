import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireAdminApi } from "@/lib/admin-auth";
import { sendAdminUserEmail, type AdminEmailTemplate } from "@/lib/mailer";

const VALID_TEMPLATES = new Set<AdminEmailTemplate>([
  "WELCOME",
  "INFORMATION",
  "WARNING",
  "GENERAL",
]);

export async function POST(req: Request) {
  const { admin, errorResponse } = await requireAdminApi("MANAGE_USERS");
  if (errorResponse) return errorResponse;

  try {
    const { userId, template, subject, message } = await req.json();

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    if (!subject?.trim() || !message?.trim()) {
      return NextResponse.json(
        { error: "Subject and message are required." },
        { status: 400 }
      );
    }

    const emailTemplate: AdminEmailTemplate = VALID_TEMPLATES.has(template)
      ? template
      : "GENERAL";

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, displayName: true, username: true, role: true },
    });

    if (!target || target.role !== "USER") {
      return NextResponse.json({ error: "User account not found" }, { status: 404 });
    }

    await sendAdminUserEmail({
      to: target.email,
      displayName: target.displayName,
      template: emailTemplate,
      subject: String(subject).trim(),
      message: String(message).trim(),
    });

    await logAudit({
      actorId: admin.id,
      action: "ADMIN_EMAIL_SENT",
      targetType: "User",
      targetId: target.id,
      details: `Sent ${emailTemplate} email to @${target.username} (${target.email}) — Subject: "${String(subject).trim()}"`,
    });

    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error("Admin send email error:", error);
    return NextResponse.json(
      { error: "Failed to send email. Check SMTP settings." },
      { status: 500 }
    );
  }
}
