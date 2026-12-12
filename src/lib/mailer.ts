import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";

const LOGO_CID = "zoopcard-logo";

/** Brand lockup (icon + wordmark) is preferred; falls back to the square mark. */
function getLogoAttachment() {
  const candidates = ["zoopcard-logo-lockup.png", "zoopcard-logo.png"];
  for (const filename of candidates) {
    const logoPath = path.join(process.cwd(), "public", filename);
    if (fs.existsSync(logoPath)) {
      return [{ filename, path: logoPath, cid: LOGO_CID }];
    }
  }
  return [];
}

function renderActionButton(href: string, label: string, marginBottom = "22px") {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${marginBottom} 0;">
      <tr>
        <td align="center" style="padding:0;">
          <!--[if mso]>
          <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeHref}" style="height:52px;v-text-anchor:middle;width:300px;" arcsize="50%" stroke="f" fillcolor="#E05A3A">
            <w:anchorlock/>
            <center style="color:#FFFFFF;font-family:'Segoe UI',Arial,sans-serif;font-size:16px;font-weight:bold;letter-spacing:0.2px;">${safeLabel}</center>
          </v:roundrect>
          <![endif]-->
          <!--[if !mso]><!-- -->
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;border-radius:9999px;box-shadow:0 6px 18px rgba(224,90,58,0.32);">
            <tr>
              <td align="center" bgcolor="#E05A3A" style="background-color:#E05A3A;background-image:linear-gradient(135deg,#F0714F 0%,#E05A3A 55%,#C9452A 100%);border-radius:9999px;">
                <a href="${safeHref}" target="_blank" rel="noopener noreferrer"
                   style="display:block;min-width:220px;padding:16px 40px;font-family:'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;font-size:16px;font-weight:700;line-height:20px;letter-spacing:0.2px;color:#FFFFFF;text-decoration:none;text-align:center;border-radius:9999px;mso-hide:all;">${safeLabel}</a>
              </td>
            </tr>
          </table>
          <!--<![endif]-->
        </td>
      </tr>
    </table>
  `;
}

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
<img src="cid:${LOGO_CID}" width="150" height="55" alt="zoopcard" style="display:block;width:150px;height:55px;max-width:150px;border:0;outline:none;text-decoration:none;" />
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
    ${renderActionButton(params.verifyUrl, "Verify Email Address", "24px")}
    <p style="margin:0;font-size:12px;line-height:1.5;color:#6B655E;">
      Or copy and paste this link into your browser:<br />
      <a href="${safeUrl}" style="color:#E05A3A;word-break:break-all;">${safeUrl}</a>
    </p>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: "Confirm your zoopcard account",
    attachments: getLogoAttachment(),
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
    attachments: getLogoAttachment(),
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
    attachments: getLogoAttachment(),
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
    ${renderActionButton(params.conversationUrl, "Open in Messages", "0")}
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: `${params.senderName} sent you a ${params.isRequest ? "message request" : "direct message"} on zoopcard`,
    attachments: getLogoAttachment(),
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

export async function sendPasswordResetEmail(params: {
  to: string;
  displayName: string;
  resetUrl: string;
}) {
  const transporter = getTransporter();
  const safeUrl = escapeHtml(params.resetUrl);
  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Hi ${escapeHtml(params.displayName)},
    </p>
    <p style="margin:0 0 26px 0;font-size:15px;line-height:1.65;color:#44403C;">
      We received a request to reset the password for your zoopcard account. Choose a new password using the button below &mdash; it only takes a moment.
    </p>

    ${renderActionButton(params.resetUrl, "Reset my password", "22px")}

    <p style="margin:0 0 26px 0;font-size:13px;line-height:1.5;color:#9C958C;text-align:center;">
      This link expires in <strong style="color:#6B655E;">30 minutes</strong> and can be used once.
    </p>

    <!-- Divider -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
      <tr><td height="1" bgcolor="#EFEAE3" style="height:1px;line-height:1px;font-size:0;background-color:#EFEAE3;">&nbsp;</td></tr>
    </table>

    <p style="margin:0 0 8px 0;font-size:12px;font-weight:600;line-height:1.5;color:#6B655E;">
      Button not working? Paste this link into your browser:
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
      <tr>
        <td bgcolor="#FAF8F5" style="padding:12px 14px;background-color:#FAF8F5;border:1px solid #EFEAE3;border-radius:10px;">
          <a href="${safeUrl}" style="font-family:Consolas,Menlo,Monaco,'Courier New',monospace;font-size:12px;line-height:1.6;color:#C9452A;text-decoration:none;word-break:break-all;">${safeUrl}</a>
        </td>
      </tr>
    </table>

    <!-- Security note -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td bgcolor="#FDF7F4" style="padding:14px 16px;background-color:#FDF7F4;border-left:3px solid #E05A3A;border-radius:0 10px 10px 0;">
          <p style="margin:0;font-size:12.5px;line-height:1.6;color:#6B655E;">
            <strong style="color:#1C1917;">Didn&#39;t request this?</strong> You can safely ignore this email &mdash; your password stays unchanged and no one can access your account with this message alone.
          </p>
        </td>
      </tr>
    </table>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: "Reset your zoopcard password",
    attachments: getLogoAttachment(),
    text: `Hi ${params.displayName},\n\nWe received a request to reset your zoopcard password.\n\nReset it here (expires in 30 minutes, single use):\n${params.resetUrl}\n\nIf you didn't request this, you can safely ignore this email.\n\n- The zoopcard Team`,
    html: renderEmailShell({
      preheader: "Reset your zoopcard password - this link expires in 30 minutes.",
      badgeText: "Security",
      badgeBg: "#FDF0EC",
      badgeColor: "#E05A3A",
      heading: "Reset your password",
      bodyHtml,
      footerNote: "For your security, resetting your password signs out all active sessions.",
    }),
  });
}

export async function sendWelcomeEmail(params: {
  to: string;
  displayName: string;
  appUrl: string;
}) {
  const transporter = getTransporter();
  const base = params.appUrl.replace(/\/+$/, "");
  const composeUrl = `${base}/compose`;
  const p = "margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#44403C;";
  const li = "margin:0 0 8px 0;font-size:15px;line-height:1.6;color:#44403C;";
  const bodyHtml = `
    <p style="${p}">Hi ${escapeHtml(params.displayName)},</p>
    <p style="${p}">Thank you for joining zoopcard! &#127881;</p>
    <p style="${p}">
      We built this platform because we believe you should be able to share thoughtfully online without worrying that your conversation will spiral out of control.
    </p>
    <p style="margin:0 0 10px 0;font-size:15px;line-height:1.6;color:#44403C;">Here&#39;s a quick reminder of how it works:</p>
    <ul style="margin:0 0 16px 0;padding:0 0 0 20px;">
      <li style="${li}"><strong style="color:#1C1917;">Open</strong> &mdash; Anyone can publicly join your conversation</li>
      <li style="${li}"><strong style="color:#1C1917;">Closed</strong> &mdash; Every reply must be approved by you before it appears</li>
      <li style="${li}"><strong style="color:#1C1917;">Circle</strong> &mdash; Only your followers can respond</li>
    </ul>
    <p style="${p}">
      All replies live in clean card rails instead of messy nested threads. No outrage-driven algorithms. Just calmer, more intentional socialising.
    </p>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#44403C;">
      Your first zoop is waiting for you. What&#39;s something you&#39;ve been wanting to share?
    </p>
    ${renderActionButton(composeUrl, "Make your first zoop", "24px")}
    <p style="margin:0;font-size:15px;line-height:1.6;color:#44403C;">
      Happy posting,<br />The zoopcard Team<br />
      <a href="mailto:support@zoopcard.com" style="color:#E05A3A;">support@zoopcard.com</a>
    </p>
  `;

  await transporter.sendMail({
    from: `"zoopcard" <${getFromAddress()}>`,
    to: params.to,
    subject: "Welcome to zoopcard — conversations on your terms",
    attachments: getLogoAttachment(),
    text: `Hi ${params.displayName},\n\nThank you for joining zoopcard!\n\nWe built this platform because we believe you should be able to share thoughtfully online without worrying that your conversation will spiral out of control.\n\nHere's a quick reminder of how it works:\n- Open — Anyone can publicly join your conversation\n- Closed — Every reply must be approved by you before it appears\n- Circle — Only your followers can respond\n\nAll replies live in clean card rails instead of messy nested threads. No outrage-driven algorithms. Just calmer, more intentional socialising.\n\nYour first zoop is waiting for you. What's something you've been wanting to share?\n${composeUrl}\n\nHappy posting,\nThe zoopcard Team\nsupport@zoopcard.com\n`,
    html: renderEmailShell({
      preheader: "Conversations on your terms. Here's how zoopcard works.",
      heading: "Welcome to zoopcard",
      bodyHtml,
      footerNote: "Free to join. Conversations on your terms. No outrage algorithms.",
    }),
  });
}
