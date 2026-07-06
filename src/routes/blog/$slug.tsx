import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { canonical, SITE_URL } from "../../lib/seo";
import { Reveal } from "@/components/marketing/reveal";
import { MarketingLayout } from "@/components/marketing/layout";
import { BlogContent } from "@/components/marketing/blog-content";
import { Button } from "@/components/ui/button";
import { getPostBySlug, getRelatedPosts, formatBlogDate, type BlogPost } from "@/lib/blog";
import { ArrowLeft, Clock, Calendar, ArrowRight, ArrowUpRight } from "lucide-react";

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }) => {
    const post = getPostBySlug(params.slug);
    if (!post) throw notFound();
    return post;
  },
  head: ({ params }) => {
    const post = getPostBySlug(params.slug);
    if (!post) return {};
    const url = `${SITE_URL}/blog/${post.slug}`;
    return {
      meta: [
        { title: `${post.title} — Postbird Blog` },
        { name: "description", content: post.excerpt },
        { name: "author", content: post.author.name },
        { property: "og:type", content: "article" },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.excerpt },
        { property: "og:url", content: url },
        { property: "article:published_time", content: post.publishedAt },
        { property: "article:author", content: post.author.name },
        { property: "article:section", content: post.category },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: post.title },
        { name: "twitter:description", content: post.excerpt },
        {
          "script:ld+json": {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            datePublished: post.publishedAt,
            dateModified: post.updatedAt ?? post.publishedAt,
            author: { "@type": "Person", name: post.author.name },
            publisher: {
              "@type": "Organization",
              name: "Postbird",
              logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
            },
            mainEntityOfPage: { "@type": "WebPage", "@id": url },
            keywords: post.tags.join(", "),
            url,
          },
        },
      ],
      links: [canonical(`/blog/${post.slug}`)],
    };
  },
  component: BlogPostPage,
  notFoundComponent: PostNotFound,
});

function BlogPostPage() {
  const post = Route.useLoaderData();
  const related = getRelatedPosts(post.slug);

  return (
    <MarketingLayout>
      {/* Header band */}
      <header className="relative overflow-hidden border-b border-border-subtle">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className={`absolute inset-0 bg-gradient-to-br ${post.gradient} opacity-40`} />
          <div className="pb-grid absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,#000,transparent)]" />
        </div>
        <div className="mx-auto max-w-3xl px-6 pb-12 pt-12">
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            All articles
          </Link>
          <div className="mt-8">
            <span className="rounded-full border border-accent-indigo/30 bg-accent-indigo/[0.08] px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent-indigo">
              {post.category}
            </span>
          </div>
          <h1 className="mt-5 text-balance text-3xl font-bold leading-[1.12] tracking-tight sm:text-4xl md:text-[2.6rem]">
            {post.title}
          </h1>
          <p className="mt-5 text-pretty text-lg text-muted-foreground">{post.excerpt}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-accent-indigo/15 text-xs font-semibold text-accent-indigo">
                {post.author.initials}
              </span>
              <span>
                <span className="block font-medium text-foreground">{post.author.name}</span>
                <span className="block text-xs">{post.author.role}</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-4" />
              {formatBlogDate(post.publishedAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" />
              {post.readingMinutes} min read
            </span>
          </div>
        </div>
      </header>

      {/* Body */}
      <article className="mx-auto max-w-3xl px-6 py-14">
        <Reveal>
          <BlogContent blocks={post.content} />
        </Reveal>

        {/* Tags */}
        <div className="mt-12 flex flex-wrap gap-2 border-t border-border-subtle pt-8">
          {post.tags.map((t) => (
            <span
              key={t}
              className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs text-muted-foreground"
            >
              #{t}
            </span>
          ))}
        </div>

        {/* Author bio */}
        <div className="mt-10 flex items-start gap-4 rounded-2xl border border-border-subtle bg-surface p-6">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-indigo/15 text-sm font-semibold text-accent-indigo">
            {post.author.initials}
          </span>
          <div>
            <p className="font-semibold">{post.author.name}</p>
            <p className="text-sm text-muted-foreground">{post.author.role}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Writing about the craft and systems behind a consistent LinkedIn presence.
            </p>
          </div>
        </div>

        {/* Inline CTA */}
        <div className="relative mt-10 overflow-hidden rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/[0.12] via-surface to-surface p-7 text-center">
          <div
            aria-hidden
            className="pb-aurora-a pointer-events-none absolute left-1/2 top-0 size-64 -translate-x-1/2 rounded-full bg-accent-indigo/20 blur-[90px]"
          />
          <h3 className="relative text-xl font-bold tracking-tight">Put this into practice</h3>
          <p className="relative mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Postbird plans and schedules a week of LinkedIn content in minutes. Start free — no card
            required.
          </p>
          <div className="relative mt-5 flex justify-center">
            <Button asChild className="pb-shimmer shadow-lg shadow-accent-indigo/30">
              <Link to="/auth" search={{ mode: "signup" }}>
                Try Postbird free
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </article>

      {/* Related */}
      {related.length > 0 && (
        <section className="border-t border-border-subtle bg-surface/30 py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-2xl font-bold tracking-tight">Keep reading</h2>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 3) * 90}>
                  <RelatedCard post={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </MarketingLayout>
  );
}

function RelatedCard({ post }: { post: BlogPost }) {
  return (
    <Link
      to="/blog/$slug"
      params={{ slug: post.slug }}
      className="pb-border-glow group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 transition-all duration-300 hover:-translate-y-1 hover:bg-surface-elevated"
    >
      <span className="text-[11px] font-semibold uppercase tracking-widest text-accent-indigo">
        {post.category}
      </span>
      <h3 className="mt-2 text-base font-semibold leading-snug tracking-tight transition-colors group-hover:text-accent-indigo">
        {post.title}
      </h3>
      <p className="mt-2 line-clamp-2 flex-1 text-sm text-muted-foreground">{post.excerpt}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-accent-indigo">
        Read
        <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </Link>
  );
}

function PostNotFound() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-6 py-32 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-indigo">404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">This article doesn't exist</h1>
        <p className="mt-3 text-muted-foreground">
          It may have been moved or renamed. Browse the latest instead.
        </p>
        <div className="mt-8 flex justify-center">
          <Button asChild>
            <Link to="/blog">
              <ArrowLeft className="size-4" />
              Back to the blog
            </Link>
          </Button>
        </div>
      </div>
    </MarketingLayout>
  );
}
