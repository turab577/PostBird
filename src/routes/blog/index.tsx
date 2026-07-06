import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { canonical, SITE_URL } from "../../lib/seo";
import { Reveal } from "@/components/marketing/reveal";
import { MarketingLayout, PageHero } from "@/components/marketing/layout";
import { getSortedPosts, formatBlogDate, type BlogPost } from "@/lib/blog";
import { BookOpen, Clock, ArrowRight, ArrowUpRight } from "lucide-react";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    meta: [
      { title: "Blog — Postbird | LinkedIn growth, writing & scheduling" },
      {
        name: "description",
        content:
          "Practical, human writing on building a LinkedIn presence: consistency systems, hooks that work, scheduling strategy, and managing multiple accounts.",
      },
      { property: "og:title", content: "The Postbird Blog" },
      {
        property: "og:description",
        content: "Practical, human writing on growing a consistent LinkedIn presence.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/blog` },
      {
        "script:ld+json": {
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "Postbird Blog",
          url: `${SITE_URL}/blog`,
          description: "Practical, human writing on growing a consistent LinkedIn presence.",
        },
      },
    ],
    links: [canonical("/blog")],
  }),
  component: BlogIndex,
});

function BlogIndex() {
  const posts = getSortedPosts();
  const [featured, ...rest] = posts;
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(posts.map((p) => p.category)))],
    [posts],
  );
  const [active, setActive] = useState("All");
  const visible = active === "All" ? rest : rest.filter((p) => p.category === active);
  const showFeatured = active === "All" || featured.category === active;

  return (
    <MarketingLayout>
      <PageHero
        eyebrow={
          <>
            <BookOpen className="size-3 text-accent-indigo" />
            The Postbird Blog
          </>
        }
        title={
          <>
            Ideas for showing up{" "}
            <span className="bg-gradient-to-r from-accent-indigo to-accent-emerald bg-clip-text text-transparent">
              consistently
            </span>
          </>
        }
        subtitle="Practical, honest writing on building a LinkedIn presence — the systems, the writing craft, and the habits that actually stick."
      />

      <div className="mx-auto max-w-6xl px-6 pb-24">
        {/* Featured */}
        {showFeatured && (
          <Reveal>
            <FeaturedCard post={featured} />
          </Reveal>
        )}

        {/* Category filter */}
        <div className="mt-16 flex flex-wrap items-center gap-2">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setActive(c)}
              className={
                "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors " +
                (active === c
                  ? "border-accent-indigo bg-accent-indigo/10 text-accent-indigo"
                  : "border-border-subtle bg-surface text-muted-foreground hover:text-foreground")
              }
            >
              {c}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((post, i) => (
            <Reveal key={post.slug} delay={(i % 3) * 90}>
              <PostCard post={post} />
            </Reveal>
          ))}
        </div>
        {visible.length === 0 && !showFeatured && (
          <p className="mt-10 text-center text-sm text-muted-foreground">
            No posts in this category yet — check back soon.
          </p>
        )}
      </div>
    </MarketingLayout>
  );
}

function CoverPanel({ post, className }: { post: BlogPost; className?: string }) {
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${post.gradient} ${className ?? ""}`}
    >
      <div aria-hidden className="pb-grid absolute inset-0 opacity-60" />
      <div
        aria-hidden
        className="pb-aurora-a pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-accent-indigo/30 blur-3xl"
      />
      <span className="absolute left-4 top-4 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
        {post.category}
      </span>
    </div>
  );
}

function FeaturedCard({ post }: { post: BlogPost }) {
  return (
    <Link
      to="/blog/$slug"
      params={{ slug: post.slug }}
      className="pb-border-glow group relative grid overflow-hidden rounded-3xl border border-border-subtle bg-surface transition-all duration-300 hover:-translate-y-1 hover:bg-surface-elevated lg:grid-cols-2"
    >
      <CoverPanel post={post} className="min-h-[220px] lg:min-h-full" />
      <div className="relative flex flex-col justify-center p-7 sm:p-10">
        <span className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">
          Latest
        </span>
        <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight md:text-3xl">
          {post.title}
        </h2>
        <p className="mt-4 text-pretty text-muted-foreground">{post.excerpt}</p>
        <div className="mt-6 flex items-center gap-4 text-xs text-muted-foreground">
          <AuthorDot post={post} />
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {post.readingMinutes} min read
          </span>
        </div>
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-accent-indigo">
          Read article
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

function PostCard({ post }: { post: BlogPost }) {
  return (
    <Link
      to="/blog/$slug"
      params={{ slug: post.slug }}
      className="pb-border-glow group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface transition-all duration-300 hover:-translate-y-1 hover:bg-surface-elevated"
    >
      <CoverPanel post={post} className="h-36" />
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-semibold leading-snug tracking-tight transition-colors group-hover:text-accent-indigo">
          {post.title}
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{post.excerpt}</p>
        <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{formatBlogDate(post.publishedAt)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {post.readingMinutes} min
          </span>
        </div>
      </div>
      <ArrowUpRight className="absolute right-4 top-[9.5rem] size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </Link>
  );
}

function AuthorDot({ post }: { post: BlogPost }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex size-6 items-center justify-center rounded-full bg-accent-indigo/15 text-[10px] font-semibold text-accent-indigo">
        {post.author.initials}
      </span>
      {post.author.name}
    </span>
  );
}
