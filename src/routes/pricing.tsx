import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical, SITE_URL } from "../lib/seo";
import { Reveal } from "@/components/marketing/reveal";
import { MarketingLayout, PageHero } from "@/components/marketing/layout";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Sparkles, Check, ArrowRight, ShieldCheck } from "lucide-react";

const plans = [
  {
    name: "Free",
    price: "$0",
    cadence: "forever",
    features: [
      "1 LinkedIn account",
      "3 scheduled posts",
      "5 AI post generations / day",
      "AI hashtag & tone control",
      "Image, video & document uploads",
    ],
    cta: "Start free",
  },
  {
    name: "Pro Monthly",
    price: "$19",
    cadence: "per month",
    highlight: true,
    features: [
      "Up to 3 LinkedIn accounts",
      "Unlimited scheduled posts",
      "Unlimited AI post generation",
      "AI image generation",
      "Auto Loop — hands-free automation",
      "Analytics dashboard",
      "Priority AI processing",
    ],
    cta: "Go Pro",
  },
  {
    name: "Pro Yearly",
    price: "$190",
    cadence: "per year",
    features: ["Everything in Pro Monthly", "Save 2 months (2 months free)", "Priority processing"],
    cta: "Save with yearly",
  },
];

const faqs = [
  {
    q: "Can I try Postbird before paying?",
    a: "Yes. The Free plan is free forever — no credit card required. Connect one LinkedIn account, schedule up to three posts, and generate content with AI so you can see exactly how Postbird fits your workflow before upgrading.",
  },
  {
    q: "What's the difference between Pro Monthly and Pro Yearly?",
    a: "The features are identical. Pro Yearly simply bills once a year at $190 — the equivalent of two months free versus paying monthly — and includes priority processing for AI generation and publishing.",
  },
  {
    q: "Can I change or cancel my plan anytime?",
    a: "Absolutely. Upgrade, downgrade, or cancel whenever you like from the Billing page. If you cancel, you keep Pro features until the end of your current billing term, then move to Free — no data is deleted.",
  },
  {
    q: "Is there a money-back guarantee?",
    a: "Yes. Every paid plan is covered by a 3-day money-back guarantee. If Postbird isn't for you, request a refund from the Billing page within 3 days of your purchase and we'll return your payment.",
  },
  {
    q: "Which payment methods do you accept?",
    a: "Payments are processed securely through our payment provider and support all major credit and debit cards. Your card details never touch Postbird's servers.",
  },
];

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Postbird | Simple plans for LinkedIn scheduling" },
      {
        name: "description",
        content:
          "Postbird pricing: start free forever, or go Pro from $19/month for unlimited scheduling, the AI weekly planner, tone control, and analytics. 3-day money-back guarantee.",
      },
      { property: "og:title", content: "Postbird Pricing — Simple plans that grow with you" },
      {
        property: "og:description",
        content:
          "Free plan forever, Pro from $19/month. Unlimited AI-scheduled LinkedIn posts, weekly content planner, and analytics. 3-day money-back guarantee.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/pricing` },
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
    links: [canonical("/pricing")],
  }),
  component: PricingPage,
});

function PricingPage() {
  return (
    <MarketingLayout>
      <PageHero
        eyebrow={
          <>
            <Sparkles className="size-3 text-accent-indigo" />
            Simple, transparent pricing
          </>
        }
        title={
          <>
            Plans that{" "}
            <span className="bg-gradient-to-r from-accent-indigo via-accent-indigo to-accent-emerald bg-clip-text text-transparent">
              grow with you
            </span>
          </>
        }
        subtitle="Start free forever and upgrade the moment you're ready to post on autopilot. No contracts, no surprises — every paid plan is backed by a 3-day money-back guarantee."
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-emerald/20 bg-accent-emerald/[0.06] px-3 py-1.5 text-xs font-medium text-accent-emerald">
          <ShieldCheck className="size-3.5" />
          3-day money-back guarantee on all paid plans
        </span>
      </PageHero>

      <PlansSection />
      <Faq />
      <CtaBand />
    </MarketingLayout>
  );
}

function PlansSection() {
  return (
    <section className="pb-8 pt-4">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {plans.map((plan, i) => (
            <Reveal key={plan.name} delay={i * 100} className="h-full">
              <div
                className={`pb-border-glow group relative flex h-full flex-col rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl ${
                  plan.highlight
                    ? "border-accent-indigo bg-surface shadow-lg shadow-accent-indigo/20 hover:shadow-accent-indigo/30"
                    : "border-border-subtle bg-surface hover:border-accent-indigo/50"
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 right-6 rounded-full bg-accent-indigo px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-white">
                    Popular
                  </span>
                )}
                <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
                  {plan.name}
                </h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-bold tracking-tight">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.cadence}</span>
                </div>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-accent-emerald" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  className={`mt-8 w-full ${plan.highlight ? "pb-shimmer" : ""}`}
                  variant={plan.highlight ? "default" : "outline"}
                >
                  <Link to="/auth" search={{ mode: "signup" }}>
                    {plan.cta}
                  </Link>
                </Button>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Looking for the full breakdown?{" "}
          <Link to="/features" className="text-accent-indigo hover:underline">
            Explore every feature
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="border-t border-border-subtle bg-surface/30 py-24">
      <div className="mx-auto max-w-3xl px-6">
        <Reveal className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            Pricing FAQ
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
            Questions about plans
          </h2>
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
                <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Still deciding?{" "}
          <Link to="/contact" className="text-accent-indigo hover:underline">
            Talk to us
          </Link>{" "}
          or read our{" "}
          <Link to="/refund" className="text-accent-indigo hover:underline">
            refund policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

function CtaBand() {
  return (
    <section className="px-6 pb-24 pt-6">
      <Reveal className="relative mx-auto block max-w-5xl overflow-hidden rounded-3xl border border-border-subtle bg-surface px-8 py-16 text-center">
        <div aria-hidden className="pb-grid pointer-events-none absolute inset-0" />
        <div
          aria-hidden
          className="pb-aurora-a pointer-events-none absolute left-1/2 top-0 size-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-indigo/20 blur-[120px]"
        />
        <h2 className="relative text-balance text-3xl font-bold tracking-tight md:text-4xl">
          Start free — upgrade when you're ready
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-pretty text-muted-foreground">
          No credit card required to begin. Plan a week of content in minutes and let Postbird ship
          it for you.
        </p>
        <div className="relative mt-8 flex justify-center">
          <Button asChild size="lg" className="pb-shimmer shadow-lg shadow-accent-indigo/30">
            <Link to="/auth" search={{ mode: "signup" }}>
              Start posting smarter
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
