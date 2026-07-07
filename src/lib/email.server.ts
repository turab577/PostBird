import process from "node:process";
import nodemailer from "nodemailer";

// Server-only SMTP sender. Reads credentials at call time (never at module scope)
// so they resolve per-request in serverless environments. Configure via .env:
//
//   SMTP_HOST=smtp.yourprovider.com
//   SMTP_PORT=587                 # 465 for implicit TLS, 587 for STARTTLS
//   SMTP_USER=postmaster@yourdomain.com
//   SMTP_PASS=••••••••
//   SMTP_FROM="Postbird <no-reply@yourdomain.com>"   # optional, defaults to SMTP_USER
//   SUPPORT_TO_EMAIL=support@yourdomain.com          # where support/refund mail lands

export function getSmtpConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user || "";
  const to = process.env.SUPPORT_TO_EMAIL || user || "";
  return { host, port, user, pass, from, to };
}

/** True when enough SMTP config is present to actually send. */
export function isEmailConfigured() {
  const { host, user, pass, to } = getSmtpConfig();
  return Boolean(host && user && pass && to);
}

export type MailAttachment = {
  filename: string;
  /** Base64-encoded file contents (no data: URI prefix). */
  contentBase64: string;
  contentType: string;
};

export type SendArgs = {
  subject: string;
  /** Plain-text body (always sent). */
  text: string;
  /** Optional HTML body. */
  html?: string;
  /** Reply-To — set this to the requester's email so replies go to them. */
  replyTo?: string;
  /** Override the destination (defaults to SUPPORT_TO_EMAIL). */
  to?: string;
  /** File attachments (e.g. refund proof screenshots). */
  attachments?: MailAttachment[];
};

/**
 * Send a message through the configured SMTP server. Throws a friendly error if
 * SMTP isn't configured yet, so callers can surface a clear message.
 */
export async function sendMail(args: SendArgs): Promise<void> {
  const cfg = getSmtpConfig();
  if (!cfg.host || !cfg.user || !cfg.pass) {
    throw new Error(
      "Email is not configured on the server yet. Set SMTP_HOST, SMTP_USER, and SMTP_PASS.",
    );
  }
  const destination = args.to || cfg.to;
  if (!destination) {
    throw new Error("No destination inbox configured. Set SUPPORT_TO_EMAIL.");
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465, // implicit TLS on 465, STARTTLS otherwise
    auth: { user: cfg.user, pass: cfg.pass },
  });

  await transporter.sendMail({
    from: cfg.from || cfg.user,
    to: destination,
    subject: args.subject,
    text: args.text,
    html: args.html,
    replyTo: args.replyTo,
    attachments: args.attachments?.map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.contentBase64, "base64"),
      contentType: a.contentType,
    })),
  });
}

/** Minimal HTML-escaping for user-supplied strings embedded in email HTML. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
