import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, Section, P, List } from "@/components/legal-layout";
import { canonical } from "../lib/seo";

export const Route = createFileRoute("/refund")({
  head: () => ({
    meta: [
      { title: "Refund Policy — Postbird" },
      { name: "description", content: "How refunds work for Postbird paid plans." },
    ],
    links: [canonical("/refund")],
  }),
  component: RefundPage,
});

const CONTACT_EMAIL = "appdev.kodxsystem@gmail.com";

function RefundPage() {
  return (
    <LegalLayout title="Refund Policy" updated="July 4, 2026">
      <Section heading="1. Overview">
        <P>
          This Refund Policy explains how refunds work for paid Postbird plans (Pro Monthly and Pro
          Yearly). It forms part of our Terms &amp; Conditions. Payments are processed by our
          Merchant of Record, Paddle, which handles billing, taxes, and refunds on our
          behalf.
        </P>
      </Section>

      <Section heading="2. Self-serve refunds">
        <P>
          You can request a refund at any time while your paid plan is active from the{" "}
          <strong>Billing</strong> page in your dashboard. Choose <strong>Request refund</strong> and
          confirm. When you do:
        </P>
        <List
          items={[
            "We refund your most recent payment for the current billing term.",
            "Your subscription is cancelled so it will not renew or charge you again.",
            "Your account is moved to the Free plan immediately.",
            "Pro-only features stop being available, and Free-plan limits (such as the 3-scheduled-post and 5-AI-generations-per-day caps) apply from that point on.",
          ]}
        />
        <P>
          Refunds are issued to your original payment method. Depending on your bank or card
          provider, it can take several business days for the amount to appear.
        </P>
      </Section>

      <Section heading="3. What is eligible">
        <List
          items={[
            "Only the most recent payment on an active paid plan is eligible for a self-serve refund.",
            "Earlier terms that have already been fully used are generally not refundable.",
            "The Free plan has no charges and therefore nothing to refund.",
          ]}
        />
      </Section>

      <Section heading="4. Downgrade without a refund">
        <P>
          If you simply no longer want Pro, you can let your plan lapse or switch back to Free — you
          keep Pro features until the end of the current paid term, and no further charges are made.
          Requesting a refund, by contrast, moves you to Free right away.
        </P>
      </Section>

      <Section heading="5. Chargebacks">
        <P>
          If you believe you were charged in error, please contact us first — we can usually resolve
          it faster than a bank dispute. Opening a chargeback may result in your account being
          suspended pending resolution.
        </P>
      </Section>

      <Section heading="6. Contact">
        <P>
          Questions about a payment or refund? Email us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent-indigo hover:underline">
            {CONTACT_EMAIL}
          </a>{" "}
          and we&apos;ll help.
        </P>
      </Section>
    </LegalLayout>
  );
}
