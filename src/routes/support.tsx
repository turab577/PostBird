import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical, SITE_URL } from "../lib/seo";
import { Reveal } from "@/components/marketing/reveal";
import { MarketingLayout, PageHero } from "@/components/marketing/layout";
import { SupportForm } from "@/components/marketing/support-form";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  LifeBuoy,
  Rocket,
  CreditCard,
  Send,
  ShieldCheck,
  Linkedin,
  RefreshCw,
  ArrowRight,
} from "lucide-react";

const faqs = [
  {
    q: "How do I request a refund?",
    a: "Every paid plan has a 3-day money-back guarantee. Open the Billing page in your dashboard within 3 days of your payment and choose “Request refund” — that takes you to our contact form with “Refund request” preselected. Submit it and our team processes the refund to your original payment method and moves you to Free. You can also reach the same form directly from this page.",
  },
  {
    q: "How long do refunds take to appear?",
    a: "Once our team processes your request, the refund is issued to your original payment method through Paddle, our Merchant of Record. Depending on your bank or card provider it can take a few business days to show up on your statement.",
  },
  {
    q: "My scheduled post didn't publish — what happened?",
    a: "Postbird retries failed publishes automatically and records the reason in your publishing log. The most common cause is an expired LinkedIn connection — reconnect the account in Settings → Integrations and re-queue the post. If it keeps failing, send us the post details via the form below.",
  },
  {
    q: "How do I connect more LinkedIn accounts?",
    a: "Free connects one account. On Pro you can connect up to three from Settings → Integrations — click “Connect LinkedIn” for each. Once connected, choose which account a post publishes from in the composer.",
  },
  {
    q: "How do I cancel my subscription?",
    a: "You can let your plan lapse from the Billing page — you keep Pro features until the end of the current term and are never charged again. Within 3 days of a payment you can request a refund instead, which moves you to Free once our team processes it.",
  },
  {
    q: "Is my data and LinkedIn access secure?",
    a: "Yes. OAuth tokens are encrypted and scoped to publishing only, and we never post anything without your approval. You can disconnect any account or delete your data at any time from Settings.",
  },
];

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — Postbird | Help, billing & refunds" },
      {
        name: "description",
        content:
          "Get help with Postbird: publishing issues, account and security, billing, and refund requests. Browse common answers or send our team a message.",
      },
      { property: "og:title", content: "Postbird Support Center" },
      {
        property: "og:description",
        content:
          "Help with publishing, billing, and refund requests — answers and a direct line to the team.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/support` },
      {
        "script:ld+json": {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      },
    ],
    links: [canonical("/support")],
  }),
  component: SupportPage,
});

const categories = [
  {
    icon: Rocket,
    title: "Getting started",
    body: "Connect LinkedIn, write your first post, and schedule your week.",
    to: "/features" as const,
    linkLabel: "Explore features",
  },
  {
    icon: CreditCard,
    title: "Billing & refunds",
    body: "Manage your plan and invoices, and request a refund within 3 days from Billing.",
    to: "/refund" as const,
    linkLabel: "Refund policy",
  },
  {
    icon: Send,
    title: "Publishing & scheduling",
    body: "Fix failed publishes, reconnect accounts, and manage your queue.",
    hash: "faq",
    linkLabel: "Common answers",
  },
  {
    icon: ShieldCheck,
    title: "Account & security",
    body: "Passwords, connected accounts, data, and deleting your account.",
    to: "/privacy" as const,
    linkLabel: "Privacy & data",
  },
];

function SupportPage() {
  return (
    <MarketingLayout>
      <PageHero
        eyebrow={
          <>
            <LifeBuoy className="size-3 text-accent-indigo" />
            Support Center
          </>
        }
        title={
          <>
            How can we{" "}
            <span className="bg-gradient-to-r from-accent-indigo to-accent-emerald bg-clip-text text-transparent">
              help
            </span>
            ?
          </>
        }
        subtitle="Find quick answers below, or send us a message — including refund and billing requests. A real person handles every one."
      >
        <Button asChild size="lg" className="pb-shimmer shadow-lg shadow-accent-indigo/30">
          <a href="#contact">
            Contact support
            <ArrowRight className="size-4" />
          </a>
        </Button>
        <Button asChild size="lg" variant="outline">
          <a href="#faq">Browse FAQ</a>
        </Button>
      </PageHero>

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-6 pb-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c, i) => {
            const inner = (
              <>
                <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20 transition-transform duration-300 group-hover:scale-110">
                  <c.icon className="size-5" />
                </div>
                <h3 className="text-base font-semibold">{c.title}</h3>
                <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{c.body}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent-indigo">
                  {c.linkLabel}
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </>
            );
            const cls =
              "pb-border-glow group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:bg-surface-elevated";
            return (
              <Reveal key={c.title} delay={(i % 4) * 80}>
                {c.to ? (
                  <Link to={c.to} className={cls}>
                    {inner}
                  </Link>
                ) : (
                  <a href={`#${c.hash}`} className={cls}>
                    {inner}
                  </a>
                )}
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Refund highlight */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-border-subtle bg-gradient-to-br from-surface-elevated via-surface to-surface p-7 sm:p-9">
            <div
              aria-hidden
              className="pb-aurora-b pointer-events-none absolute -right-16 -top-16 size-72 rounded-full bg-accent-emerald/10 blur-[110px]"
            />
            <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-emerald/10 text-accent-emerald ring-1 ring-inset ring-accent-emerald/20">
                  <RefreshCw className="size-6" />
                </span>
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    Need a refund? You have 3 days.
                  </h2>
                  <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
                    Within 3 days of your payment, open Billing in your dashboard and choose
                    “Request refund” — it takes you to our contact form with “Refund request” ready
                    to send. Our team processes it and moves you to Free. You can also use the form
                    below directly.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-3">
                <Button asChild variant="outline">
                  <Link to="/refund">Refund policy</Link>
                </Button>
                <Button asChild className="pb-shimmer">
                  <Link to="/dashboard">Go to Billing</Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Contact form */}
      <section
        id="contact"
        className="scroll-mt-20 border-t border-border-subtle bg-surface/30 py-20"
      >
        <div className="mx-auto max-w-3xl px-6">
          <Reveal className="mb-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
              Contact support
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Send us a message</h2>
            <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
              Pick a topic — general help, billing, technical, or a refund request — and we'll take
              it from there.
            </p>
          </Reveal>
          <Reveal>
            <SupportForm source="support" />
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-3xl px-6">
          <Reveal className="mb-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
              FAQ
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">Common questions</h2>
          </Reveal>
          <Reveal>
            <Accordion type="single" collapsible className="w-full space-y-3">
              {faqs.map((f, i) => (
                <AccordionItem
                  key={i}
                  value={`item-${i}`}
                  className="overflow-hidden rounded-xl border border-border-subtle bg-surface px-5"
                >
                  <AccordionTrigger className="text-left text-sm font-medium hover:no-underline">
                    {f.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">
                    {f.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
          <p className="mt-8 flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <Linkedin className="size-4 text-accent-indigo" />
            Still stuck?{" "}
            <a href="#contact" className="text-accent-indigo hover:underline">
              Message our team
            </a>
            .
          </p>
        </div>
      </section>
    </MarketingLayout>
  );
}
