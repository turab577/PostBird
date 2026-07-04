// Central SEO helpers so canonical URLs and robots directives stay consistent
// across every route. Update SITE_URL here if the production domain changes.
export const SITE_URL = "https://www.postbird.online";

/** Absolute canonical URL for a given path (e.g. "/", "/terms"). */
export function canonical(path: string) {
  const clean = path === "/" ? "" : path.replace(/\/$/, "");
  return { rel: "canonical", href: `${SITE_URL}${clean}` } as const;
}

/** robots meta directive. Use "noindex, follow" for auth/utility pages. */
export function robots(content: string) {
  return { name: "robots", content } as const;
}

/** Organization + SoftwareApplication JSON-LD for the whole site. */
export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Postbird",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description:
    "AI-powered LinkedIn scheduling and automation for founders, recruiters, and marketers.",
  sameAs: [] as string[],
};

export const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Postbird",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description:
    "Postbird is an AI-powered LinkedIn post scheduler. Draft a full week of content with AI and publish on autopilot.",
  offers: [
    {
      "@type": "Offer",
      name: "Free",
      price: "0",
      priceCurrency: "USD",
    },
    {
      "@type": "Offer",
      name: "Pro",
      price: "19",
      priceCurrency: "USD",
    },
  ],
};
