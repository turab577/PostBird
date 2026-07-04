import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "../lib/seo";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  CalendarClock,
  BarChart3,
  Zap,
  Check,
  PlayCircle,
  ArrowRight,
  PenLine,
  Send,
} from "lucide-react";

function useIsAuthed() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuthed(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);
  return authed;
}

/** Fades + slides its children in when scrolled into view. */
function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`pb-reveal ${shown ? "pb-reveal-in" : ""} ${className ?? ""}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Postbird — Schedule. Automate. Grow." },
      {
        name: "description",
        content:
          "AI-powered LinkedIn scheduling for founders, recruiters, and marketers. Plan a week of content in minutes and publish on autopilot.",
      },
      { property: "og:title", content: "Postbird — AI LinkedIn Scheduling" },
      {
        property: "og:description",
        content:
          "Schedule LinkedIn posts and let AI write your weekly content. Never miss a posting day again.",
      },
    ],
    links: [canonical("/")],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen overflow-x-clip bg-canvas text-foreground">
      <Header />
      <Hero />
      <TrustStrip />
      <Features />
      <HowItWorks />
      <Pricing />
      <CtaBand />
      <Footer />
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo.png" alt="Postbird" className="h-8 w-auto" />
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#features" className="transition-colors hover:text-foreground">
            Features
          </a>
          <a href="#how" className="transition-colors hover:text-foreground">
            How it works
          </a>
          <a href="#pricing" className="transition-colors hover:text-foreground">
            Pricing
          </a>
        </nav>
        <HeaderAuth />
      </div>
    </header>
  );
}

function HeaderAuth() {
  const authed = useIsAuthed();
  if (authed) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild size="sm">
          <Link to="/dashboard">Dashboard</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="ghost" size="sm">
        <Link to="/auth">Sign in</Link>
      </Button>
      <Button asChild size="sm" className="shadow-lg shadow-accent-indigo/30">
        <Link to="/auth" search={{ mode: "signup" }}>
          Start free
        </Link>
      </Button>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* dotted grid texture */}
      <div aria-hidden className="pb-grid pointer-events-none absolute inset-0 -z-10" />
      {/* drifting aurora glows */}
      <div
        aria-hidden
        className="pb-aurora-a pointer-events-none absolute -left-40 top-0 -z-0 size-[600px] rounded-full bg-accent-indigo/20 blur-[150px]"
      />
      <div
        aria-hidden
        className="pb-aurora-b pointer-events-none absolute -right-32 top-40 -z-0 size-[520px] rounded-full bg-accent-emerald/10 blur-[150px]"
      />
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 pb-24 pt-20 lg:grid-cols-2 lg:gap-8 lg:pt-28">
        {/* left: copy */}
        <div className="text-center lg:text-left">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <Sparkles className="size-3 text-accent-indigo" />
            AI-powered content for LinkedIn
          </div>
          <h1 className="text-balance text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            Schedule. Automate.
            <br />
            <span className="bg-gradient-to-r from-accent-indigo via-accent-indigo to-accent-emerald bg-clip-text text-transparent">
              Grow on LinkedIn.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-pretty text-base text-muted-foreground md:text-lg lg:mx-0">
            Postbird is the operating system for your LinkedIn presence. Give us a topic, get a
            polished post. Set it once, ship it every weekday.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Button asChild size="lg" className="pb-shimmer shadow-lg shadow-accent-indigo/30">
              <Link to="/auth" search={{ mode: "signup" }}>
                Start posting smarter
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#how">
                <PlayCircle className="size-4" />
                See how it works
              </a>
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Free plan available · No credit card required
          </p>
        </div>

        {/* right: product mockup */}
        <div className="relative lg:pl-6">
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 -z-0 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-indigo/25 blur-[150px]"
          />
          <div className="relative pb-float">
            <HeroMockup />
          </div>
        </div>
      </div>
    </section>
  );
}

const queue = [
  { day: "Mon", title: "Why most founders post the wrong way", time: "9:00 AM", status: "done" },
  { day: "Tue", title: "3 lessons from our first 1,000 users", time: "9:00 AM", status: "done" },
  { day: "Wed", title: "The hiring mistake I keep seeing", time: "9:00 AM", status: "queued" },
  { day: "Thu", title: "How we cut churn by 40%", time: "9:00 AM", status: "queued" },
  { day: "Fri", title: "What nobody tells you about scaling", time: "9:00 AM", status: "draft" },
];

const statusStyles: Record<string, string> = {
  done: "bg-accent-emerald/15 text-accent-emerald",
  queued: "bg-accent-indigo/15 text-accent-indigo",
  draft: "bg-muted text-muted-foreground",
};

function HeroMockup() {
  return (
    <div className="relative mx-auto max-w-md">
      {/* floating AI badge */}
      <div className="absolute -left-4 -top-4 z-10 hidden items-center gap-2 rounded-xl border border-border-subtle bg-surface-elevated/90 px-3 py-2 text-xs shadow-2xl backdrop-blur sm:flex">
        <Sparkles className="size-3.5 text-accent-indigo" />
        <span className="font-medium">AI drafted your week</span>
      </div>

      {/* main card */}
      <div className="rounded-2xl border border-border-subtle bg-surface/80 p-5 shadow-2xl backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock className="size-4 text-accent-indigo" />
            This week's queue
          </div>
          <span className="rounded-full bg-accent-emerald/15 px-2 py-0.5 text-[10px] font-medium text-accent-emerald">
            On autopilot
          </span>
        </div>

        <div className="space-y-2.5">
          {queue.map((item) => (
            <div
              key={item.day}
              className="flex items-center gap-3 rounded-xl border border-border-subtle bg-canvas/50 p-3"
            >
              <div className="flex size-9 shrink-0 flex-col items-center justify-center rounded-lg bg-surface-elevated text-[10px] font-semibold uppercase text-muted-foreground">
                {item.day}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{item.title}</p>
                <p className="text-[10px] text-muted-foreground">{item.time}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${statusStyles[item.status]}`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* floating publish badge */}
      <div className="absolute -bottom-4 -right-3 z-10 hidden items-center gap-2 rounded-xl border border-border-subtle bg-surface-elevated/90 px-3 py-2 text-xs shadow-2xl backdrop-blur sm:flex">
        <Send className="size-3.5 text-accent-emerald" />
        <span className="font-medium">Published at 9:00 AM</span>
      </div>
    </div>
  );
}

const audiences = ["Founders", "Recruiters", "Marketers", "Agencies", "Creators", "Sales teams"];

function TrustStrip() {
  return (
    <section className="border-y border-border-subtle bg-surface/30 py-10">
      <div className="mx-auto max-w-6xl px-6">
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Built for serious people building a presence on LinkedIn
        </p>
      </div>
      <div className="pb-marquee-mask mt-6 overflow-hidden">
        <div className="pb-marquee-track flex w-max gap-3 pr-3">
          {[...audiences, ...audiences, ...audiences, ...audiences].map((a, i) => (
            <span
              key={`${a}-${i}`}
              className="shrink-0 rounded-full border border-border-subtle bg-surface px-4 py-1.5 text-sm font-medium text-muted-foreground"
            >
              {a}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

const features = [
  {
    icon: Sparkles,
    title: "AI weekly planner",
    body: "Drop in topics for Mon–Fri. Postbird writes hooks, body, hashtags, and queues every post.",
  },
  {
    icon: CalendarClock,
    title: "Reliable scheduling",
    body: "Posts publish at the exact minute you choose, even when you're offline. Automatic retries on failure.",
  },
  {
    icon: BarChart3,
    title: "Built for consistency",
    body: "Visual calendar, queue status, publishing logs. Know what's shipping and what's not.",
  },
  {
    icon: Zap,
    title: "Tone & variations",
    body: "Generate 3 variations per topic. Pick your tone: thought leadership, friendly, corporate, educational.",
  },
];

function Features() {
  return (
    <section id="features" className="py-24">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mb-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            Why Postbird
          </p>
          <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">
            Stop staring at a blank LinkedIn composer
          </h2>
        </Reveal>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={i * 100}>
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

const steps = [
  {
    icon: PenLine,
    title: "Give us your topics",
    body: "Add what you want to talk about for the week. One line each is plenty — Postbird does the heavy lifting.",
  },
  {
    icon: Sparkles,
    title: "AI writes & you approve",
    body: "Get polished posts with hooks and hashtags. Tweak the tone, pick a variation, lock it in.",
  },
  {
    icon: Send,
    title: "Publish on autopilot",
    body: "Your queue ships at the exact time you set — every weekday, even while you're offline.",
  },
];

function HowItWorks() {
  return (
    <section id="how" className="border-t border-border-subtle bg-surface/30 py-24">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mb-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            How it works
          </p>
          <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">
            A week of content in three steps
          </h2>
        </Reveal>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 120}>
              <div className="relative h-full rounded-2xl border border-border-subtle bg-surface p-6">
                <span className="absolute right-6 top-6 text-5xl font-bold text-border-subtle/60">
                  {i + 1}
                </span>
                <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                  <s.icon className="size-5" />
                </div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: "Free",
    price: "$0",
    cadence: "forever",
    features: [
      "1 LinkedIn account",
      "3 scheduled posts",
      "5 AI generations / day",
      "Image & document uploads",
    ],
    cta: "Start free",
  },
  {
    name: "Pro Monthly",
    price: "$19",
    cadence: "per month",
    highlight: true,
    features: [
      "Unlimited scheduled posts",
      "AI weekly content planner",
      "AI hashtag & tone control",
      "Multiple content variations",
      "Analytics dashboard",
    ],
    cta: "Go Pro",
  },
  {
    name: "Pro Yearly",
    price: "$190",
    cadence: "per year",
    features: ["Everything in Pro Monthly", "Save 2 months", "Priority processing"],
    cta: "Save with yearly",
  },
];

function Pricing() {
  return (
    <section id="pricing" className="py-24">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mb-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            Pricing
          </p>
          <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">
            Simple plans that grow with you
          </h2>
        </Reveal>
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
      </div>
    </section>
  );
}

function CtaBand() {
  return (
    <section className="px-6 pb-24">
      <Reveal className="relative mx-auto block max-w-5xl overflow-hidden rounded-3xl border border-border-subtle bg-surface px-8 py-16 text-center">
        <div aria-hidden className="pb-grid pointer-events-none absolute inset-0" />
        <div
          aria-hidden
          className="pb-aurora-a pointer-events-none absolute left-1/2 top-0 size-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-indigo/20 blur-[120px]"
        />
        <div
          aria-hidden
          className="pb-aurora-b pointer-events-none absolute bottom-0 right-0 size-[360px] translate-x-1/3 translate-y-1/3 rounded-full bg-accent-emerald/15 blur-[120px]"
        />
        <h2 className="relative text-balance text-3xl font-bold tracking-tight md:text-4xl">
          Your LinkedIn presence, on autopilot
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-pretty text-muted-foreground">
          Plan a week of content in minutes and let Postbird ship it for you. Start free — no credit
          card required.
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

function Footer() {
  return (
    <footer className="border-t border-border-subtle py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-muted-foreground md:flex-row">
        <p>© {new Date().getFullYear()} Postbird. Schedule. Automate. Grow.</p>
        <div className="flex items-center gap-6">
          <Link to="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <Link to="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <span className="hidden sm:inline">Made for serious creators on LinkedIn.</span>
        </div>
      </div>
    </footer>
  );
}
