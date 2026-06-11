import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, Section, P, List } from "@/components/legal-layout";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — Postbird" },
      { name: "description", content: "The terms that govern your use of Postbird." },
    ],
  }),
  component: TermsPage,
});

const CONTACT_EMAIL = "appdev.kodxsystem@gmail.com";

function TermsPage() {
  return (
    <LegalLayout title="Terms & Conditions" updated="June 11, 2026">
      <Section heading="1. Agreement">
        <P>
          These Terms &amp; Conditions (“Terms”) govern your access to and use of Postbird (the
          “Service”), an AI-powered tool for scheduling and publishing LinkedIn content. By creating
          an account or using the Service, you agree to these Terms. If you do not agree, do not use
          the Service.
        </P>
      </Section>

      <Section heading="2. Eligibility and accounts">
        <List
          items={[
            "You must be at least 16 years old and able to form a binding contract.",
            "You are responsible for the accuracy of your account information and for keeping your password secure.",
            "You are responsible for all activity that occurs under your account.",
            "You may sign up with email and password or with Google sign-in.",
          ]}
        />
      </Section>

      <Section heading="3. The Service">
        <P>
          Postbird lets you draft posts, generate content with AI, schedule posts, and publish them
          to connected social accounts. Features include an AI weekly planner, a content calendar,
          scheduling with automatic retries, and publishing logs. The Service is provided on an “as
          is” and “as available” basis and may evolve over time.
        </P>
      </Section>

      <Section heading="4. Plans, limits, and billing">
        <P>We currently offer the following plans:</P>
        <List
          items={[
            <>
              <strong>Free</strong> — $0. One LinkedIn account, up to 10 scheduled posts, image and
              document uploads, and scheduling up to 7 days ahead.
            </>,
            <>
              <strong>Pro Monthly</strong> — $19 per month. Unlimited scheduled posts, the AI weekly
              planner, AI hashtag and tone control, multiple content variations, and analytics.
            </>,
            <>
              <strong>Pro Yearly</strong> — $190 per year. Everything in Pro Monthly with priority
              processing.
            </>,
          ]}
        />
        <P>
          Paid plans and checkout are being rolled out and may not yet be available in your account.
          When live, payments are processed by Stripe, subscriptions renew automatically until
          cancelled, and prices may change with notice. Plan limits (such as the Free plan’s
          scheduled-post cap) are enforced by the Service.
        </P>
      </Section>

      <Section heading="5. AI-generated content">
        <P>
          The AI planner produces suggested content based on the inputs you provide. AI output may be
          inaccurate, generic, or unsuitable, and you are responsible for reviewing and editing it
          before publishing. You are solely responsible for everything you publish through the
          Service.
        </P>
      </Section>

      <Section heading="6. Connected accounts and third parties">
        <P>
          To publish, you connect third-party accounts such as LinkedIn and grant Postbird the
          access required to post on your behalf. Your use of those platforms remains subject to
          their own terms and policies. You must not use Postbird in any way that violates the rules
          of a connected platform. LinkedIn publishing may operate in a demo mode until live
          integration is enabled.
        </P>
      </Section>

      <Section heading="7. Acceptable use">
        <P>You agree not to use the Service to:</P>
        <List
          items={[
            "Publish unlawful, infringing, deceptive, hateful, or harassing content.",
            "Send spam or engage in inauthentic or automated behaviour that violates a platform’s rules.",
            "Infringe the intellectual property or privacy rights of others.",
            "Attempt to breach, probe, or disrupt the Service’s security or infrastructure.",
            "Access another user’s data or use the Service to build a competing product by scraping.",
          ]}
        />
      </Section>

      <Section heading="8. Your content">
        <P>
          You retain ownership of the content you create and publish. You grant Postbird a limited
          licence to store, process, and transmit your content solely to operate the Service — for
          example, to generate drafts, schedule posts, and publish them to your connected accounts.
        </P>
      </Section>

      <Section heading="9. Termination">
        <P>
          You may stop using the Service and delete your account at any time from the Profile page.
          We may suspend or terminate access if you breach these Terms or use the Service in a way
          that risks harm to others or to the Service. On termination, your right to use the Service
          ends and your data is handled as described in the Privacy Policy.
        </P>
      </Section>

      <Section heading="10. Disclaimers">
        <P>
          The Service is provided without warranties of any kind, whether express or implied. We do
          not guarantee that posts will publish without delay or error, that AI output will be
          accurate, or that the Service will be uninterrupted or error-free.
        </P>
      </Section>

      <Section heading="11. Limitation of liability">
        <P>
          To the maximum extent permitted by law, Postbird will not be liable for any indirect,
          incidental, special, or consequential damages, or for lost profits, data, or goodwill,
          arising from your use of the Service. Our total liability for any claim relating to the
          Service will not exceed the amount you paid us in the twelve months before the claim.
        </P>
      </Section>

      <Section heading="12. Changes to these Terms">
        <P>
          We may update these Terms from time to time. We will update the “Last updated” date above,
          and your continued use of the Service after changes take effect constitutes acceptance.
        </P>
      </Section>

      <Section heading="13. Contact">
        <P>
          Questions about these Terms? Email us at{" "}
          <a className="text-accent-indigo hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </P>
      </Section>
    </LegalLayout>
  );
}
