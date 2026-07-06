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
import {
  Sparkles,
  CalendarClock,
  BarChart3,
  Zap,
  Users,
  ImageIcon,
  RefreshCw,
  ShieldCheck,
  Clock,
  Wand2,
  Layers,
  Bell,
  Check,
  ArrowRight,
} from "lucide-react";

const faqs = [
  {
    q: "Does Postbird post to LinkedIn automatically?",
    a: "Yes. Once a post is scheduled, Postbird publishes it at the exact minute you choose — even while you're offline. If a publish fails, we retry automatically and log the outcome so nothing slips silently.",
  },
  {
    q: "How many LinkedIn accounts can I connect?",
    a: "The Free plan connects one LinkedIn account. Pro lets you connect up to three, so agencies and multi-brand creators can manage several profiles from a single Postbird workspace and pick which account each post publishes from.",
  },
  {
    q: "Will the AI sound like me?",
    a: "You steer the tone — thought leadership, friendly, corporate, or educational — and Postbird generates multiple variations per topic. You always review and approve before anything is queued, so the final voice is yours.",
  },
  {
    q: "Can I schedule images and documents?",
    a: "Absolutely. Attach images and PDF documents to any post. They're uploaded securely and published natively to LinkedIn alongside your copy.",
  },
  {
    q: "What happens if I cancel?",
    a: "You keep Pro features until the end of your current billing term, then move to Free — no data is deleted. You can also request a self-serve refund from the Billing page while your plan is active.",
  },
];

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "Features — Postbird | AI LinkedIn Scheduling & Automation" },
      {
        name: "description",
        content:
          "Explore every Postbird feature: AI weekly content planner, reliable scheduling, tone control, multi-account support (up to 3 on Pro), analytics, and media publishing.",
      },
      {
        property: "og:title",
        content: "Postbird Features — Everything you need to grow on LinkedIn",
      },
      {
        property: "og:description",
        content:
          "AI content planning, hands-off scheduling, tone control, multi-account management, and analytics — built for consistent LinkedIn growth.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/features` },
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
    links: [canonical("/features")],
  }),
  component: FeaturesPage,
});

function FeaturesPage() {
  return (
    <MarketingLayout>
      <PageHero
        eyebrow={
          <>
            <Sparkles className="size-3 text-accent-indigo" />
            The complete LinkedIn growth toolkit
          </>
        }
        title={
          <>
            Everything you need to{" "}
            <span className="bg-gradient-to-r from-accent-indigo via-accent-indigo to-accent-emerald bg-clip-text text-transparent">
              own LinkedIn
            </span>
          </>
        }
        subtitle="From the first spark of an idea to a published post at 9:00 AM sharp — Postbird handles the writing, the scheduling, and the follow-through so you can stay consistent without living in the composer."
      >
        <Button asChild size="lg" className="pb-shimmer shadow-lg shadow-accent-indigo/30">
          <Link to="/auth" search={{ mode: "signup" }}>
            Start free
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/" hash="pricing">
            See pricing
          </Link>
        </Button>
      </PageHero>

      <StatStrip />
      <Spotlights />
      <FeatureGrid />
      <MultiAccountBand />
      <Faq />
      <CtaBand />
    </MarketingLayout>
  );
}

const stats = [
  { value: "5×", label: "faster than writing posts by hand" },
  { value: "9:00 AM", label: "published on time, every time" },
  { value: "3", label: "LinkedIn accounts on Pro" },
  { value: "100%", label: "hands-off after you approve" },
];

function StatStrip() {
  return (
    <section className="border-y border-border-subtle bg-surface/30 py-10">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 md:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 80} className="text-center">
            <p className="bg-gradient-to-r from-accent-indigo to-accent-emerald bg-clip-text text-3xl font-bold tracking-tight text-transparent md:text-4xl">
              {s.value}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground md:text-sm">{s.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

type Spotlight = {
  icon: typeof Sparkles;
  eyebrow: string;
  title: string;
  body: string;
  points: string[];
  visual: React.ReactNode;
};

const spotlights: Spotlight[] = [
  {
    icon: Sparkles,
    eyebrow: "AI Weekly Planner",
    title: "A week of content from a handful of ideas",
    body: "Drop in topics for Monday through Friday — one line each is plenty. Postbird writes the hook, the body, and the hashtags, then lines everything up in your queue ready for review.",
    points: [
      "Hooks, body copy, and hashtags generated for you",
      "Three variations per topic to choose from",
      "Approve, tweak, or regenerate in one click",
    ],
    visual: <PlannerVisual />,
  },
  {
    icon: CalendarClock,
    eyebrow: "Reliable Scheduling",
    title: "Publishes on time, even while you sleep",
    body: "Pick the exact minute and Postbird ships it — no reminders, no manual posting. Failed publishes retry automatically and every attempt is logged, so you always know what went out.",
    points: [
      "Minute-precise scheduling in your timezone",
      "Automatic retries on transient failures",
      "Full publishing log for every post",
    ],
    visual: <ScheduleVisual />,
  },
  {
    icon: BarChart3,
    eyebrow: "Clarity & Analytics",
    title: "Always know what's shipping next",
    body: "A visual calendar, live queue status, and publishing history keep your whole presence in view. No more wondering whether today's post actually went out.",
    points: [
      "Visual calendar and queue at a glance",
      "Status for every draft, queued, and published post",
      "Consistency you can actually see",
    ],
    visual: <AnalyticsVisual />,
  },
  {
    icon: Users,
    eyebrow: "Multi-Account · Pro",
    title: "Run up to three profiles from one place",
    body: "Manage several LinkedIn identities — your personal brand, your company page persona, a client — from a single workspace. Choose which account each post publishes from, right in the composer.",
    points: [
      "Connect up to 3 LinkedIn accounts on Pro",
      "Per-post account selection in the composer",
      "Perfect for agencies and multi-brand creators",
    ],
    visual: <AccountsVisual />,
  },
];

function Spotlights() {
  return (
    <section className="py-24">
      <div className="mx-auto max-w-6xl space-y-24 px-6">
        {spotlights.map((s, i) => {
          const flip = i % 2 === 1;
          return (
            <Reveal key={s.title}>
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
                <div className={flip ? "lg:order-2" : ""}>
                  <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent-indigo">
                    <s.icon className="size-3.5" />
                    {s.eyebrow}
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{s.title}</h2>
                  <p className="mt-4 text-pretty text-muted-foreground">{s.body}</p>
                  <ul className="mt-6 space-y-3">
                    {s.points.map((p) => (
                      <li key={p} className="flex items-start gap-3 text-sm">
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-accent-emerald/10 text-accent-emerald ring-1 ring-inset ring-accent-emerald/20">
                          <Check className="size-3.5" />
                        </span>
                        <span className="text-foreground/90">{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={flip ? "lg:order-1" : ""}>{s.visual}</div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Spotlight visuals (pure CSS mockups, no external assets) ---------- */

function VisualFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 -z-0 size-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-indigo/20 blur-[130px]"
      />
      <div className="relative rounded-2xl border border-border-subtle bg-surface/80 p-5 shadow-2xl backdrop-blur-xl">
        {children}
      </div>
    </div>
  );
}

function PlannerVisual() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return (
    <VisualFrame>
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <Wand2 className="size-4 text-accent-indigo" />
        AI drafted your week
      </div>
      <div className="space-y-2.5">
        {days.map((d, i) => (
          <div
            key={d}
            className="flex items-center gap-3 rounded-xl border border-border-subtle bg-canvas/50 p-3"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-[10px] font-semibold uppercase text-muted-foreground">
              {d}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div
                className="h-2 rounded-full bg-foreground/15"
                style={{ width: `${80 - i * 8}%` }}
              />
              <div
                className="h-2 rounded-full bg-foreground/10"
                style={{ width: `${60 - i * 6}%` }}
              />
            </div>
            <span className="rounded-full bg-accent-indigo/15 px-2 py-0.5 text-[10px] font-medium text-accent-indigo">
              Ready
            </span>
          </div>
        ))}
      </div>
    </VisualFrame>
  );
}

function ScheduleVisual() {
  const slots = [
    { t: "9:00 AM", s: "published" },
    { t: "9:00 AM", s: "published" },
    { t: "9:00 AM", s: "queued" },
    { t: "1:30 PM", s: "queued" },
  ];
  return (
    <VisualFrame>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Clock className="size-4 text-accent-indigo" />
          Publishing queue
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-emerald/15 px-2 py-0.5 text-[10px] font-medium text-accent-emerald">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-emerald/60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-accent-emerald" />
          </span>
          Live
        </span>
      </div>
      <div className="space-y-2.5">
        {slots.map((slot, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-xl border border-border-subtle bg-canvas/50 p-3"
          >
            <span className="w-16 shrink-0 font-mono text-[11px] text-muted-foreground">
              {slot.t}
            </span>
            <div className="h-2 flex-1 rounded-full bg-foreground/10" />
            <span
              className={
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize " +
                (slot.s === "published"
                  ? "bg-accent-emerald/15 text-accent-emerald"
                  : "bg-accent-indigo/15 text-accent-indigo")
              }
            >
              {slot.s}
            </span>
          </div>
        ))}
      </div>
    </VisualFrame>
  );
}

function AnalyticsVisual() {
  const bars = [40, 65, 52, 80, 72, 95, 88];
  return (
    <VisualFrame>
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <BarChart3 className="size-4 text-accent-indigo" />
        This month at a glance
      </div>
      <div className="flex h-40 items-end gap-2">
        {bars.map((h, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <div
              className="w-full rounded-t-md bg-gradient-to-t from-accent-indigo/40 to-accent-indigo"
              style={{ height: `${h}%` }}
            />
            <span className="text-[9px] text-muted-foreground">
              {["M", "T", "W", "T", "F", "S", "S"][i]}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border-subtle bg-canvas/50 p-3">
          <p className="text-lg font-bold">28</p>
          <p className="text-[10px] text-muted-foreground">Posts published</p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-canvas/50 p-3">
          <p className="text-lg font-bold text-accent-emerald">100%</p>
          <p className="text-[10px] text-muted-foreground">On-time rate</p>
        </div>
      </div>
    </VisualFrame>
  );
}

function AccountsVisual() {
  const accounts = [
    { name: "Alex Rivers", handle: "Personal brand", active: true },
    { name: "Acme Inc.", handle: "Company voice", active: false },
    { name: "Nova Studio", handle: "Client · Agency", active: false },
  ];
  return (
    <VisualFrame>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Layers className="size-4 text-accent-indigo" />
          Publish from
        </div>
        <span className="rounded-full bg-accent-indigo/15 px-2 py-0.5 text-[10px] font-medium text-accent-indigo">
          3 / 3 connected
        </span>
      </div>
      <div className="space-y-2.5">
        {accounts.map((a) => (
          <div
            key={a.name}
            className={
              "flex items-center gap-3 rounded-xl border p-3 transition-colors " +
              (a.active
                ? "border-accent-indigo/50 bg-accent-indigo/[0.06]"
                : "border-border-subtle bg-canvas/50")
            }
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-xs font-semibold text-muted-foreground">
              {a.name.slice(0, 2)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{a.name}</p>
              <p className="text-[10px] text-muted-foreground">{a.handle}</p>
            </div>
            <span
              className={
                "flex size-4 items-center justify-center rounded-full border " +
                (a.active
                  ? "border-accent-indigo bg-accent-indigo text-white"
                  : "border-border-subtle")
              }
            >
              {a.active && <Check className="size-3" />}
            </span>
          </div>
        ))}
      </div>
    </VisualFrame>
  );
}

const gridFeatures = [
  {
    icon: Zap,
    title: "Tone control",
    body: "Switch between thought leadership, friendly, corporate, or educational in a click.",
  },
  {
    icon: ImageIcon,
    title: "Media & documents",
    body: "Attach images and PDF documents, published natively to LinkedIn.",
  },
  {
    icon: RefreshCw,
    title: "Content loops",
    body: "Set recurring themes that keep generating fresh posts on a cadence you choose.",
  },
  {
    icon: Bell,
    title: "Failure alerts",
    body: "If a publish ever fails, it's retried and logged — you're never left guessing.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by design",
    body: "OAuth tokens are encrypted and scoped. We never post without your approval.",
  },
  {
    icon: Wand2,
    title: "Variations on demand",
    body: "Generate three takes per idea and pick the one that lands best.",
  },
];

function FeatureGrid() {
  return (
    <section className="border-t border-border-subtle bg-surface/30 py-24">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mb-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            And a lot more
          </p>
          <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">
            The details that keep you consistent
          </h2>
        </Reveal>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {gridFeatures.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 100}>
              <div className="pb-border-glow group relative h-full overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:bg-surface-elevated">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-accent-indigo/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100"
                />
                <div className="relative mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20 transition-transform duration-300 group-hover:scale-110">
                  <f.icon className="size-5" />
                </div>
                <h3 className="relative text-lg font-semibold">{f.title}</h3>
                <p className="relative mt-2 text-sm text-muted-foreground">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function MultiAccountBand() {
  return (
    <section className="px-6 py-24">
      <Reveal className="relative mx-auto block max-w-5xl overflow-hidden rounded-3xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/[0.12] via-surface to-surface px-8 py-14">
        <div
          aria-hidden
          className="pb-aurora-a pointer-events-none absolute -right-16 -top-16 size-[360px] rounded-full bg-accent-indigo/20 blur-[120px]"
        />
        <div className="relative grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent-indigo/30 bg-accent-indigo/[0.08] px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent-indigo">
              <Users className="size-3.5" />
              New on Pro
            </div>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
              Three LinkedIn accounts. One calm workspace.
            </h2>
            <p className="mt-4 max-w-lg text-muted-foreground">
              Upgrade to Pro and connect up to three profiles. Manage your personal brand, your
              company voice, and a client — and choose exactly which account every post ships from.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="pb-shimmer shadow-lg shadow-accent-indigo/30">
                <Link to="/" hash="pricing">
                  Upgrade to Pro
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/contact">Talk to us</Link>
              </Button>
            </div>
          </div>
          <div className="hidden md:block">
            <AccountsVisual />
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Faq() {
  return (
    <section className="border-t border-border-subtle bg-surface/30 py-24">
      <div className="mx-auto max-w-3xl px-6">
        <Reveal className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">FAQ</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
            Questions, answered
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
          Still curious?{" "}
          <Link to="/contact" className="text-accent-indigo hover:underline">
            Get in touch
          </Link>{" "}
          or visit our{" "}
          <Link to="/support" className="text-accent-indigo hover:underline">
            support center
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
          See it work on your own LinkedIn
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-pretty text-muted-foreground">
          Start free — no credit card required. Plan a week of content in minutes and let Postbird
          ship it for you.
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
