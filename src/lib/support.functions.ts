import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public (unauthenticated) endpoints behind the Contact and Support pages. Both
// deliver a formatted email to SUPPORT_TO_EMAIL via SMTP (see email.server.ts).
// A hidden honeypot field ("company") blocks the most common bots; leaving it
// filled silently succeeds so scrapers get no signal.

const TOPICS = ["general", "billing", "refund", "technical", "partnership", "other"] as const;

// Attachment limits are tuned to stay well under Vercel's ~4.5 MB request body
// cap (base64 inflates raw bytes ~33%). Screenshots are far smaller than this.
const MAX_ATTACHMENTS = 1;
const MAX_TOTAL_BASE64 = 4_000_000; // ~3 MB of raw image data across all files

const AttachmentInput = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z
    .string()
    .regex(/^image\/(png|jpe?g|webp|gif)$/, "Only PNG, JPG, WebP, or GIF images are allowed"),
  contentBase64: z.string().min(1).max(MAX_TOTAL_BASE64, "That image is too large (max ~3 MB)."),
});

const SupportInput = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email").max(200),
  topic: z.enum(TOPICS).default("general"),
  subject: z.string().trim().min(1, "Please add a subject").max(160),
  message: z.string().trim().min(5, "Please add a few more details").max(5000),
  // Optional context for refund/billing requests.
  orderId: z.string().trim().max(200).optional().or(z.literal("")),
  // Proof screenshots (required for refund requests — see handler).
  attachments: z.array(AttachmentInput).max(MAX_ATTACHMENTS).optional().default([]),
  // Where the request originated ("contact" | "support"), for the subject line.
  source: z.string().trim().max(40).optional(),
  // Honeypot — must stay empty.
  company: z.string().max(0).optional().or(z.literal("")),
});

const TOPIC_LABELS: Record<(typeof TOPICS)[number], string> = {
  general: "General enquiry",
  billing: "Billing question",
  refund: "Refund request",
  technical: "Technical issue",
  partnership: "Partnership",
  other: "Other",
};

export const submitSupportRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SupportInput.parse(data))
  .handler(async ({ data }) => {
    // Honeypot tripped → pretend success, send nothing.
    if (data.company) return { ok: true as const };

    const attachments = data.attachments ?? [];

    // Refund requests must include proof of the subscription/payment.
    if (data.topic === "refund" && attachments.length === 0) {
      throw new Error(
        "Please attach a screenshot of your subscription or payment as proof for the refund.",
      );
    }

    // Guard the combined payload size (defence in depth beyond per-file limits).
    const totalBase64 = attachments.reduce((n, a) => n + a.contentBase64.length, 0);
    if (totalBase64 > MAX_TOTAL_BASE64) {
      throw new Error("Attachments are too large. Please keep the total under ~3 MB.");
    }

    const { sendMail, escapeHtml } = await import("@/lib/email.server");

    const topicLabel = TOPIC_LABELS[data.topic];
    const origin = data.source === "support" ? "Support" : "Contact";
    const subject = `[${origin} · ${topicLabel}] ${data.subject}`;

    const lines = [
      `New ${origin.toLowerCase()} message via Postbird`,
      "",
      `Name:    ${data.name}`,
      `Email:   ${data.email}`,
      `Topic:   ${topicLabel}`,
      data.orderId ? `Order/Ref: ${data.orderId}` : null,
      `Subject: ${data.subject}`,
      attachments.length ? `Attachments: ${attachments.length} (see email)` : null,
      "",
      "Message:",
      data.message,
    ].filter(Boolean);

    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#18181b;max-width:560px">
        <h2 style="margin:0 0 4px">New ${escapeHtml(origin.toLowerCase())} message</h2>
        <p style="margin:0 0 16px;color:#71717a">Received through the Postbird ${escapeHtml(origin.toLowerCase())} form.</p>
        <table style="border-collapse:collapse;width:100%;font-size:14px">
          <tr><td style="padding:6px 0;color:#71717a;width:110px">Name</td><td style="padding:6px 0">${escapeHtml(data.name)}</td></tr>
          <tr><td style="padding:6px 0;color:#71717a">Email</td><td style="padding:6px 0"><a href="mailto:${escapeHtml(data.email)}">${escapeHtml(data.email)}</a></td></tr>
          <tr><td style="padding:6px 0;color:#71717a">Topic</td><td style="padding:6px 0">${escapeHtml(topicLabel)}</td></tr>
          ${data.orderId ? `<tr><td style="padding:6px 0;color:#71717a">Order/Ref</td><td style="padding:6px 0">${escapeHtml(data.orderId)}</td></tr>` : ""}
          <tr><td style="padding:6px 0;color:#71717a">Subject</td><td style="padding:6px 0">${escapeHtml(data.subject)}</td></tr>
        </table>
        <div style="margin-top:16px;padding:16px;background:#f4f4f5;border-radius:12px;white-space:pre-wrap;font-size:14px;line-height:1.6">${escapeHtml(
          data.message,
        )}</div>
        ${
          attachments.length
            ? `<p style="margin:16px 0 0;color:#71717a;font-size:13px">📎 ${attachments.length} attachment${
                attachments.length > 1 ? "s" : ""
              } included (proof of subscription).</p>`
            : ""
        }
      </div>`;

    await sendMail({
      subject,
      text: lines.join("\n"),
      html,
      replyTo: data.email,
      attachments: attachments.map((a) => ({
        filename: a.filename,
        contentBase64: a.contentBase64,
        contentType: a.contentType,
      })),
    });

    return { ok: true as const };
  });
