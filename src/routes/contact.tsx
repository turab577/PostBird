import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { canonical, SITE_URL } from "../lib/seo";
import { Reveal } from "@/components/marketing/reveal";
import { MarketingLayout, PageHero } from "@/components/marketing/layout";
import { SupportForm } from "@/components/marketing/support-form";
import { Mail, MessageSquare, LifeBuoy, Clock, BookOpen, CreditCard } from "lucide-react";

const CONTACT_EMAIL = "appdev.kodxsystem@gmail.com";

// Lets other pages deep-link into the form with a topic preselected,
// e.g. the Billing page's "Request refund" → /contact?topic=refund.
const search = z.object({
  topic: z.enum(["general", "billing", "refund", "technical", "partnership", "other"]).optional(),
});

export const Route = createFileRoute("/contact")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Contact — Postbird | Talk to the team" },
      {
        name: "description",
        content:
          "Questions about Postbird, pricing, partnerships, or your account? Send us a message and we'll get back to you within one business day.",
      },
      { property: "og:title", content: "Contact Postbird" },
      {
        property: "og:description",
        content: "Send the Postbird team a message — we reply within one business day.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/contact` },
    ],
    links: [canonical("/contact")],
  }),
  component: ContactPage,
});

const channels = [
  {
    icon: Mail,
    title: "Email us",
    body: "Prefer email? Reach us directly and we'll route your message to the right person.",
    action: { label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
  },
  {
    icon: LifeBuoy,
    title: "Support center",
    body: "Account issues, billing, or refunds — our support hub has dedicated help and forms.",
    action: { label: "Visit support", to: "/support" as const },
  },
  {
    icon: BookOpen,
    title: "Read the blog",
    body: "Guides and playbooks on growing a consistent LinkedIn presence with Postbird.",
    action: { label: "Browse articles", to: "/blog" as const },
  },
];

function ContactPage() {
  const { topic } = Route.useSearch();
  return (
    <MarketingLayout>
      <PageHero
        eyebrow={
          <>
            <MessageSquare className="size-3 text-accent-indigo" />
            We'd love to hear from you
          </>
        }
        title={
          <>
            Let's{" "}
            <span className="bg-gradient-to-r from-accent-indigo to-accent-emerald bg-clip-text text-transparent">
              talk
            </span>
          </>
        }
        subtitle="Whether it's a question about a feature, a partnership idea, or help with your account — drop us a line. A real person reads every message."
      />

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
          {/* Left: channels + reassurance */}
          <div className="space-y-5">
            {channels.map((c, i) => (
              <Reveal key={c.title} delay={i * 90}>
                <div className="pb-border-glow group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6 transition-colors hover:bg-surface-elevated">
                  <div className="flex items-start gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20 transition-transform group-hover:scale-105">
                      <c.icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">{c.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{c.body}</p>
                      {c.action.href ? (
                        <a
                          href={c.action.href}
                          className="mt-3 inline-block text-sm font-medium text-accent-indigo hover:underline"
                        >
                          {c.action.label}
                        </a>
                      ) : (
                        c.action.to && (
                          <Link
                            to={c.action.to}
                            className="mt-3 inline-block text-sm font-medium text-accent-indigo hover:underline"
                          >
                            {c.action.label}
                          </Link>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}

            <Reveal delay={270}>
              <div className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface/60 p-5 text-sm text-muted-foreground">
                <Clock className="size-5 shrink-0 text-accent-emerald" />
                <span>
                  <span className="font-medium text-foreground">Fast response.</span> We typically
                  reply within one business day, Monday to Friday.
                </span>
              </div>
            </Reveal>

            <Reveal delay={330}>
              <Link
                to="/support"
                className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface/60 p-5 text-sm text-muted-foreground transition-colors hover:bg-surface"
              >
                <CreditCard className="size-5 shrink-0 text-accent-indigo" />
                <span>
                  <span className="font-medium text-foreground">Refund or billing?</span> Use the
                  support center for the fastest handling.
                </span>
              </Link>
            </Reveal>
          </div>

          {/* Right: form */}
          <Reveal delay={120}>
            <SupportForm source="contact" defaultTopic={topic} />
          </Reveal>
        </div>
      </section>
    </MarketingLayout>
  );
}
