import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, Section, P, List } from "@/components/legal-layout";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Postbird" },
      { name: "description", content: "How Postbird collects, uses, and protects your data." },
    ],
  }),
  component: PrivacyPage,
});

const CONTACT_EMAIL = "appdev.kodxsystem@gmail.com";

function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="June 11, 2026">
      <Section heading="1. Overview">
        <P>
          Postbird (“Postbird”, “we”, “us”) is an AI-powered scheduling tool that helps you draft,
          schedule, and publish posts to LinkedIn. This Privacy Policy explains what information we
          collect, how we use it, and the choices you have. It applies to the Postbird web
          application and related services (the “Service”).
        </P>
        <P>
          By creating an account or using the Service, you agree to the practices described here. If
          you do not agree, please do not use the Service.
        </P>
      </Section>

      <Section heading="2. Information we collect">
        <P>We collect only what we need to run the Service:</P>
        <List
          items={[
            <>
              <strong>Account information.</strong> Your email address and a securely hashed
              password when you sign up with email, or — if you sign in with Google — your name,
              email address, and profile picture as provided by Google.
            </>,
            <>
              <strong>Profile information.</strong> Your display name, headline, avatar image, and
              timezone. Avatar images you upload are stored in our cloud storage and served via a
              public URL.
            </>,
            <>
              <strong>Connected social accounts.</strong> When you connect LinkedIn, we store the
              account identifier, display name, access and refresh tokens, granted scopes, and token
              expiry needed to publish on your behalf. (LinkedIn publishing currently runs in a demo
              mode; see Section 5.)
            </>,
            <>
              <strong>Content you create.</strong> Post drafts, text content, hashtags, uploaded
              media (images and documents), scheduling times, and publishing status and logs.
            </>,
            <>
              <strong>AI generation data.</strong> The topics, tone, audience, and length you submit
              to the AI planner, along with the generated content and the model used.
            </>,
            <>
              <strong>Billing information.</strong> If and when paid plans launch, subscription
              status and billing identifiers are processed by our payment provider (Stripe). We do
              not store your full card details.
            </>,
          ]}
        />
      </Section>

      <Section heading="3. How we use your information">
        <List
          items={[
            "Provide, operate, and maintain the Service — authentication, scheduling, and publishing.",
            "Generate post content through our AI features at your request.",
            "Publish posts to your connected accounts at the times you choose.",
            "Enforce plan limits (for example, the Free plan’s scheduled-post cap) and manage subscriptions.",
            "Communicate with you about your account, security, and service changes.",
            "Detect, prevent, and address abuse, fraud, and technical issues.",
          ]}
        />
        <P>
          We do not sell your personal information, and we do not use the content of your posts to
          train our own models.
        </P>
      </Section>

      <Section heading="4. AI processing">
        <P>
          When you use the AI planner, the topic and preferences you provide are sent to our AI
          provider (the Lovable AI Gateway, which routes requests to large language models such as
          Google Gemini) to generate post content. We send only the inputs needed to fulfil your
          request. Generated content is stored in your account so you can review and reuse it.
        </P>
      </Section>

      <Section heading="5. LinkedIn publishing">
        <P>
          Postbird is designed to publish on your behalf to LinkedIn using the access you grant when
          connecting your account. At this time LinkedIn publishing operates in a demo (stub) mode
          and does not post to the live LinkedIn API; connected-account records may therefore be
          marked as demo. When live publishing is enabled, we will use your stored tokens solely to
          publish the content you schedule and to record the result in your publishing logs.
        </P>
      </Section>

      <Section heading="6. Service providers">
        <P>We share data with a small number of processors strictly to operate the Service:</P>
        <List
          items={[
            <>
              <strong>Supabase / Lovable Cloud</strong> — hosting, authentication, database, and
              file storage.
            </>,
            <>
              <strong>Google</strong> — optional Google sign-in (OAuth) and, via our AI gateway, AI
              content generation.
            </>,
            <>
              <strong>LinkedIn</strong> — publishing posts to your connected account (when live
              publishing is enabled).
            </>,
            <>
              <strong>Stripe</strong> — payment and subscription processing for paid plans (when
              available).
            </>,
          ]}
        />
        <P>
          These providers process data on our behalf under their own security and privacy terms. We
          do not authorize them to use your data for their own purposes.
        </P>
      </Section>

      <Section heading="7. Data retention">
        <P>
          We retain your account and content for as long as your account is active. You can delete
          your posts and disconnect social accounts at any time. When you delete your account, your
          profile, posts, AI generations, publishing logs, connected accounts, and subscription
          records are permanently removed from our active systems, subject to short-lived backups
          and any retention required by law.
        </P>
      </Section>

      <Section heading="8. Your rights and choices">
        <List
          items={[
            "Access and update your profile from the Profile page.",
            "Disconnect LinkedIn at any time from Settings.",
            "Change your password or delete your account from the Profile page.",
            "Request a copy or deletion of your personal data by contacting us.",
          ]}
        />
      </Section>

      <Section heading="9. Security">
        <P>
          Passwords are stored hashed, access is restricted by row-level security so each user can
          only reach their own data, and sensitive credentials and operations run on the server
          side. No method of transmission or storage is completely secure, but we take reasonable
          measures to protect your information.
        </P>
      </Section>

      <Section heading="10. Children">
        <P>
          Postbird is not directed to children under 16, and we do not knowingly collect personal
          information from them.
        </P>
      </Section>

      <Section heading="11. Changes to this policy">
        <P>
          We may update this Privacy Policy from time to time. Material changes will be reflected by
          updating the “Last updated” date above and, where appropriate, by notifying you.
        </P>
      </Section>

      <Section heading="12. Contact">
        <P>
          Questions about this policy or your data? Email us at{" "}
          <a className="text-accent-indigo hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </P>
      </Section>
    </LegalLayout>
  );
}
