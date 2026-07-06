import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public (unauthenticated) endpoints behind the Contact and Support pages. Both
// deliver a formatted email to SUPPORT_TO_EMAIL via SMTP (see email.server.ts).
// A hidden honeypot field ("company") blocks the most common bots; leaving it
// filled silently succeeds so scrapers get no signal.

const TOPICS = ["general", "billing", "refund", "technical", "partnership", "other"] as const;

const SupportInput = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email").max(200),
  topic: z.enum(TOPICS).default("general"),
  subject: z.string().trim().min(1, "Please add a subject").max(160),
  message: z.string().trim().min(10, "Please add a few more details").max(5000),
  // Optional context for refund/billing requests.
  orderId: z.string().trim().max(200).optional().or(z.literal("")),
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
      </div>`;

    await sendMail({
      subject,
      text: lines.join("\n"),
      html,
      replyTo: data.email,
    });

    return { ok: true as const };
  });
