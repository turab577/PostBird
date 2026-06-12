import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Sparkles, CalendarClock, BarChart3, Zap, Check } from "lucide-react";

function useIsAuthed() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuthed(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);
  return authed;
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
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-canvas text-foreground">
      <Header />
      <Hero />
      <Features />
      <Pricing />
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
          <a href="#features" className="hover:text-foreground">
            Features
          </a>
          <a href="#pricing" className="hover:text-foreground">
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
      <Button asChild size="sm">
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
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 -z-0 size-[700px] -translate-x-1/2 rounded-full bg-accent-indigo/20 blur-[150px]"
      />
      <div className="relative mx-auto max-w-4xl px-6 pb-24 pt-24 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-xs text-muted-foreground">
          <Sparkles className="size-3 text-accent-indigo" />
          AI-powered content for LinkedIn
        </div>
        <h1 className="text-balance text-5xl font-bold tracking-tight md:text-6xl">
          Schedule. Automate.
          <br />
          <span className="bg-gradient-to-r from-accent-indigo to-accent-emerald bg-clip-text text-transparent">
            Grow on LinkedIn.
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-pretty text-base text-muted-foreground md:text-lg">
          Postbird is the operating system for your LinkedIn presence. Give us a topic, get a
          polished post. Set it once, ship it every weekday.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="shadow-lg shadow-accent-indigo/30">
            <Link to="/auth" search={{ mode: "signup" }}>
              Start posting smarter
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href="#features">See how it works</a>
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Free plan available · No credit card required
        </p>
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
    <section id="features" className="border-t border-border-subtle bg-surface/30 py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-12 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            Why Postbird
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
            Stop staring at a blank LinkedIn composer
          </h2>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-border-subtle bg-surface p-6 transition-colors hover:border-accent-indigo/40"
            >
              <div className="mb-4 inline-flex size-10 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo">
                <f.icon className="size-5" />
              </div>
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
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
    <section id="pricing" className="border-t border-border-subtle py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-12 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
            Pricing
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
            Simple plans that grow with you
          </h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-2xl border p-6 ${
                plan.highlight
                  ? "border-accent-indigo bg-surface shadow-lg shadow-accent-indigo/20"
                  : "border-border-subtle bg-surface"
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
              <ul className="mt-6 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent-emerald" />
                    <span className="text-muted-foreground">{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                asChild
                className="mt-6 w-full"
                variant={plan.highlight ? "default" : "outline"}
              >
                <Link to="/auth" search={{ mode: "signup" }}>
                  {plan.cta}
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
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
