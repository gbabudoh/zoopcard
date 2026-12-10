import nodemailer from "nodemailer";

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error("SMTP configuration is incomplete (SMTP_HOST, SMTP_USER, SMTP_PASS required).");
  }

  const rejectUnauthorized = process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== "false";

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    tls: { rejectUnauthorized },
  });
}

function getFromAddress() {
  return process.env.SMTP_FROM || "noreply@zoopcard.com";
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderEmailShell(params: {
  preheader: string;
  badgeText?: string;
  badgeBg?: string;
  badgeColor?: string;
  heading: string;
  bodyHtml: string;
  footerNote?: string;
}) {
  const badgeHtml = params.badgeText
    ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background-color:${params.badgeBg || "#FDF0EC"};color:${params.badgeColor || "#E05A3A"};">${escapeHtml(params.badgeText)}</span>`
    : `<span style="font-size:12px;color:#6B655E;">Social, Safer</span>`;

  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <!--[if mso]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#1C1917;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FAF8F5" style="background-color:#FAF8F5;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#FFFFFF;border:1px solid #E6E1DA;border-radius:16px;">
          <!-- Header with Zoopcard Logo -->
          <tr>
            <td style="padding:24px 28px 18px 28px;border-bottom:1px solid #E6E1DA;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="38" height="38" align="center" valign="middle">
                          <!--[if mso]>
                          <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" style="height:36px;v-text-anchor:middle;width:36px;" arcsize="26%" stroke="f" fillcolor="#E05A3A">
                            <w:anchorlock/>
                            <center style="color:#FFFFFF;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:18px;font-weight:bold;">Z</center>
                          </v:roundrect>
                          <![endif]-->
                          <!--[if !mso]><!-->
                          <div style="width:36px;height:36px;line-height:36px;text-align:center;background-color:#E05A3A;border-radius:10px;color:#FFFFFF;font-size:18px;font-weight:700;">
                            Z
                          </div>
                          <!--<![endif]-->
                        </td>
                        <td valign="middle" style="padding-left:10px;font-size:19px;font-weight:700;color:#1C1917;letter-spacing:-0.3px;">
                          zoopcard
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    ${badgeHtml}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:21px;font-weight:700;line-height:1.3;color:#1C1917;">
                ${escapeHtml(params.heading)}
              </h1>
              ${params.bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px 24px 28px;border-top:1px solid #E6E1DA;background-color:#FAF8F5;">
              <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#6B655E;">
                ${params.footerNote ? escapeHtml(params.footerNote) : "Sent by zoopcard — Calm, human-first conversations."}
              </p>
              <p style="margin:0;font-size:11px;color:#9C958C;">
                © 2026 zoopcard · Social, Safer
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationEmail(params: {
  to: string;
  displayName: string;
  verifyUrl: string;
}) {
  const transporter = getTransporter();
  const safeUrl = escapeHtml(params.verifyUrl);
  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Hi ${escapeHtml(params.displayName)},
    </p>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Welcome to zoopcard. Tap the button below to confirm your email address and activate your account.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
      <tr>
        <td>
          <!--[if mso]>
          <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeUrl}" style="height:44px;v-text-anchor:middle;width:210px;" arcsize="50%" stroke="f" fillcolor="#E05A3A">
            <w:anchorlock/>
            <center style="color:#FFFFFF;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:bold;">Verify Email Address</center>
          </v:roundrect>
          <![endif]-->
          <!--[if !mso]><!-->
          <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:12px 28px;background-color:#E05A3A;border-radius:999px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">
            Verify Email Address
          </a>
          <!--<![endif]-->
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#6B655E;">
      Or copy and paste this link into your browser:<br />
      <a href="${safeUrl}" style="color:#E05A3A;word-break:break-all;">${safeUrl}</a>
    </p>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: "Confirm your zoopcard account",
    text: `Hi ${params.displayName},\n\nConfirm your email address to complete your zoopcard registration:\n${params.verifyUrl}\n\nThis link expires in 24 hours.\n`,
    html: renderEmailShell({
      preheader: "Confirm your email address to activate your zoopcard account.",
      heading: "Confirm your email",
      bodyHtml,
      footerNote: "This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.",
    }),
  });
}

export async function sendLoginOtpEmail(params: {
  to: string;
  displayName: string;
  code: string;
}) {
  const transporter = getTransporter();
  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Hi ${escapeHtml(params.displayName)},
    </p>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Enter this 6-digit code to finish signing in to your zoopcard account:
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
      <tr>
        <td align="center" bgcolor="#FAF8F5" style="padding:18px 20px;background-color:#FAF8F5;border:1px solid #E6E1DA;border-radius:12px;font-size:30px;font-weight:700;letter-spacing:10px;color:#1C1917;">
          ${escapeHtml(params.code)}
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13px;line-height:1.5;color:#6B655E;">
      This code expires in 10 minutes. Never share it with anyone.
    </p>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: `${params.code} is your zoopcard sign-in code`,
    text: `Hi ${params.displayName},\n\nYour 6-digit zoopcard sign-in code is: ${params.code}\n\nIt expires in 10 minutes.\n`,
    html: renderEmailShell({
      preheader: `${params.code} is your 6-digit zoopcard sign-in code.`,
      badgeText: "Security Code",
      badgeBg: "#F3EFEA",
      badgeColor: "#1C1917",
      heading: "Your sign-in code",
      bodyHtml,
      footerNote: "If you didn't request this code, we recommend updating your password.",
    }),
  });
}

export type AdminEmailTemplate = "WELCOME" | "INFORMATION" | "WARNING" | "GENERAL";

export async function sendAdminUserEmail(params: {
  to: string;
  displayName: string;
  template: AdminEmailTemplate;
  subject: string;
  message: string;
}) {
  const transporter = getTransporter();
  const badgeMap: Record<AdminEmailTemplate, { label: string; bg: string; color: string }> = {
    WELCOME: { label: "Welcome", bg: "#EDF5F0", color: "#276749" },
    INFORMATION: { label: "Information", bg: "#FDF0EC", color: "#E05A3A" },
    WARNING: { label: "Policy Warning", bg: "#FDF0EF", color: "#B83227" },
    GENERAL: { label: "Official Notice", bg: "#F3EFEA", color: "#1C1917" },
  };
  const badge = badgeMap[params.template] ?? badgeMap.GENERAL;
  const safeBody = escapeHtml(params.message).replace(/\n/g, "<br />");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Hi ${escapeHtml(params.displayName)},
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;">
      <tr>
        <td bgcolor="#FAF8F5" style="padding:18px 20px;background-color:#FAF8F5;border:1px solid #E6E1DA;border-radius:12px;font-size:14px;line-height:1.65;color:#1C1917;">
          ${safeBody}
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13px;color:#6B655E;">
      — The zoopcard Team
    </p>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: params.subject,
    text: `Hi ${params.displayName},\n\n${params.message}\n\n— The zoopcard Team`,
    html: renderEmailShell({
      preheader: params.subject,
      badgeText: badge.label,
      badgeBg: badge.bg,
      badgeColor: badge.color,
      heading: params.subject,
      bodyHtml,
    }),
  });
}

export async function sendDirectMessageAlertEmail(params: {
  to: string;
  recipientName: string;
  senderName: string;
  senderUsername: string;
  preview: string;
  conversationUrl: string;
  isRequest?: boolean;
}) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return;
  const transporter = getTransporter();
  const label = params.isRequest ? "Message Request" : "Direct Message";
  const safeSnippet = escapeHtml(params.preview.slice(0, 160));

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Hi ${escapeHtml(params.recipientName)},
    </p>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#44403C;">
      <strong>${escapeHtml(params.senderName)}</strong> (@${escapeHtml(params.senderUsername)}) sent you a ${params.isRequest ? "message request" : "direct message"} on zoopcard:
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
      <tr>
        <td bgcolor="#FAF8F5" style="padding:14px 18px;background-color:#FAF8F5;border:1px solid #E6E1DA;border-radius:12px;font-size:14px;line-height:1.55;color:#1C1917;">
          &ldquo;${safeSnippet}&rdquo;
        </td>
      </tr>
    </table>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td align="center" bgcolor="#E05A3A" style="border-radius:9999px;">
          <a href="${escapeHtml(params.conversationUrl)}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:9999px;">
            Open in Messages
          </a>
        </td>
      </tr>
    </table>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: `${params.senderName} sent you a ${params.isRequest ? "message request" : "direct message"} on zoopcard`,
    text: `Hi ${params.recipientName},\n\n${params.senderName} (@${params.senderUsername}) sent you a message on zoopcard:\n"${params.preview}"\n\nReply here: ${params.conversationUrl}\n`,
    html: renderEmailShell({
      preheader: `${params.senderName}: ${params.preview.slice(0, 80)}`,
      badgeText: label,
      badgeBg: "#FDF0EC",
      badgeColor: "#E05A3A",
      heading: params.isRequest ? "New message request" : "New direct message",
      bodyHtml,
      footerNote: "You can control who can message you anytime in Settings → Privacy & Cards.",
    }),
  });
}
