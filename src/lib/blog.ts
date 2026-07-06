// Blog content lives here as structured data rather than a CMS — it renders to
// real semantic HTML (headings, lists, quotes) so the detail pages stay fast and
// fully crawlable. To add a post, append a BlogPost object; the index and detail
// routes pick it up automatically, and remember to add its URL to public/sitemap.xml.

export type BlogBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "quote"; text: string; cite?: string }
  | { type: "callout"; text: string };

export type BlogAuthor = { name: string; role: string; initials: string };

export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  readingMinutes: number;
  /** ISO date (YYYY-MM-DD) */
  publishedAt: string;
  updatedAt?: string;
  author: BlogAuthor;
  /** Tailwind gradient classes for the cover panel. */
  gradient: string;
  content: BlogBlock[];
};

const SANA: BlogAuthor = { name: "Sana Malik", role: "Content Lead at Postbird", initials: "SM" };
const ALEX: BlogAuthor = { name: "Alex Rivers", role: "Founder, Postbird", initials: "AR" };
const DEV: BlogAuthor = { name: "Dev Anand", role: "Growth at Postbird", initials: "DA" };

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "linkedin-consistency-without-burnout",
    title: "How to post on LinkedIn consistently without burning out",
    excerpt:
      "Consistency is the whole game on LinkedIn — and it's also the first thing to break. Here's the system I use to show up every weekday without it eating my week.",
    category: "Growth",
    tags: ["consistency", "habits", "workflow"],
    readingMinutes: 6,
    publishedAt: "2026-06-18",
    author: SANA,
    gradient: "from-accent-indigo/40 via-accent-indigo/10 to-transparent",
    content: [
      {
        type: "p",
        text: "I used to think the people who posted on LinkedIn every day had some superhuman reserve of motivation. Then I started talking to them. Almost none of them were writing in the moment. They'd figured out a system, front-loaded the hard part, and let the rest run quietly in the background.",
      },
      {
        type: "p",
        text: "That reframe changed everything for me. Consistency isn't a personality trait. It's a workflow problem. And workflow problems have solutions.",
      },
      { type: "h2", text: "The real reason consistency breaks" },
      {
        type: "p",
        text: "It's almost never that you ran out of ideas. It's that posting was tangled up with your worst hours. You open LinkedIn at 8:47 AM, already behind, try to write something clever, second-guess it three times, and close the tab. Multiply that by five days and the habit quietly dies — not from a lack of ideas, but from friction at exactly the wrong moment.",
      },
      {
        type: "callout",
        text: "The fix isn't more discipline. It's moving the decision away from the moment you're least equipped to make it.",
      },
      { type: "h2", text: "Batch the thinking, automate the doing" },
      {
        type: "p",
        text: "Here's the shape of the system. It takes about forty-five minutes once a week, and then you're done.",
      },
      {
        type: "ol",
        items: [
          "Block one 45-minute session — mine is Sunday evening, but pick whenever your brain is actually on.",
          'Brain-dump ten rough topics. Not polished ideas. One-liners. "The hiring mistake I keep seeing" is enough.',
          "Draft the five best ones — or let AI draft them from your one-liners and edit from there. Editing is far easier than starting from a blank box.",
          "Schedule all five for the week, one per weekday, at the time your audience is actually online.",
          "Close the laptop. You're done posting for the week.",
        ],
      },
      {
        type: "p",
        text: "The magic is in step five. Once the week is scheduled, there's no daily decision to make, no tab to open, no willpower to spend. The posts go out whether or not you're inspired that morning — and inspiration, it turns out, is a terrible thing to depend on.",
      },
      { type: "h2", text: "Lower the bar on purpose" },
      {
        type: "p",
        text: "The other thing that kills consistency is aiming for a masterpiece every time. You don't need to go viral. You need to be present. The account that posts a solid, useful thought five days a week will always beat the one that posts a brilliant essay once a month and then disappears.",
      },
      {
        type: "quote",
        text: "Half of showing up is literally just showing up. The algorithm rewards the people who keep the lights on.",
        cite: "Something a creator with 200k followers told me, and I've never forgotten it",
      },
      { type: "h2", text: "What a good week actually looks like" },
      {
        type: "p",
        text: "Monday: a lesson from something that went wrong. Tuesday: a specific tactic your audience can use today. Wednesday: a contrarian take you actually believe. Thursday: a short story from your week. Friday: something human — a reflection, a thank-you, a win. Five posts, five angles, zero mornings spent staring at a blinking cursor.",
      },
      {
        type: "p",
        text: "That's the whole trick. Front-load the thinking into one calm session, let scheduling handle the rest, and stop treating consistency like a test of character. It's a system — and once it's running, it barely asks anything of you at all.",
      },
    ],
  },
  {
    slug: "linkedin-hooks-that-stop-the-scroll",
    title: "The anatomy of a LinkedIn hook that stops the scroll",
    excerpt:
      "Your first line decides whether the other 200 words get read. After analyzing hundreds of posts that took off, the good hooks all do the same few things.",
    category: "Writing",
    tags: ["copywriting", "hooks", "engagement"],
    readingMinutes: 7,
    publishedAt: "2026-06-11",
    author: DEV,
    gradient: "from-accent-emerald/30 via-accent-emerald/10 to-transparent",
    content: [
      {
        type: "p",
        text: 'On LinkedIn, only the first line and a half is guaranteed to be seen. Everything else hides behind a "…see more" that most people will never click. So the entire job of your opening line is to earn that click. Nothing else.',
      },
      {
        type: "p",
        text: "That sounds obvious, but it completely reframes how you write. You're not writing an introduction. You're writing a door — and it either opens or it doesn't.",
      },
      { type: "h2", text: "What weak hooks have in common" },
      {
        type: "p",
        text: "Weak hooks warm up. They clear their throat. \"I've been thinking a lot lately about the state of B2B marketing…\" — and you've already lost. There's no tension, no promise, no reason to keep going. The reader's thumb is already moving.",
      },
      {
        type: "ul",
        items: [
          "They start with context nobody asked for yet.",
          'They hedge — "maybe", "I think", "sort of" — before they\'ve earned attention.',
          "They summarize the post instead of creating a reason to read it.",
        ],
      },
      { type: "h2", text: "The four hooks that reliably work" },
      {
        type: "p",
        text: "After collecting a few hundred posts that clearly outperformed their author's baseline, the openings fell into a handful of patterns. Here are the four that showed up again and again.",
      },
      { type: "h3", text: "1. The specific number" },
      {
        type: "p",
        text: '"We cut churn by 40% in one quarter. It came down to three changes." Numbers create a promise the brain wants closed. Specificity signals you actually have something concrete, not just an opinion.',
      },
      { type: "h3", text: "2. The uncomfortable admission" },
      {
        type: "p",
        text: '"I almost killed our best feature because I was too proud to read the data." Vulnerability is magnetic because it\'s rare. When you lead with a mistake, people lean in — partly to learn, partly because honesty is disarming.',
      },
      { type: "h3", text: "3. The contrarian line" },
      {
        type: "p",
        text: "\"Most productivity advice makes you less productive.\" A claim that pushes against the consensus creates instant tension. The reader needs to know whether you're right or whether you're wrong — and either way, they're clicking.",
      },
      { type: "h3", text: "4. The mid-scene open" },
      {
        type: "p",
        text: "\"The investor stopped me three slides in and asked one question I couldn't answer.\" Dropping the reader into the middle of a moment makes them want the rest of the story. It works because we're wired to finish narratives we've started.",
      },
      {
        type: "callout",
        text: "A quick test: read only your first line. If it doesn't make you want to read the second, rewrite it. The rest of the post can wait.",
      },
      { type: "h2", text: "Write the hook last" },
      {
        type: "p",
        text: "Counterintuitively, the best time to write your hook is after you've written the post. Once the full thought is on the page, you can see what the most surprising, specific, or honest part actually is — and pull that to the top. The hook is a promotion, not an introduction.",
      },
      {
        type: "p",
        text: "Do this a dozen times and it stops being a trick and starts being instinct. You'll catch yourself burying the lede and, without thinking, drag the good line up to where it belongs.",
      },
    ],
  },
  {
    slug: "scheduling-beats-motivation",
    title: "Why scheduling beats motivation for building an audience",
    excerpt:
      "Motivation is a spike; audiences are built on flat lines. The case for taking posting out of your hands and putting it on a calendar.",
    category: "Strategy",
    tags: ["scheduling", "systems", "audience"],
    readingMinutes: 5,
    publishedAt: "2026-05-29",
    author: ALEX,
    gradient: "from-accent-indigo/40 via-accent-emerald/10 to-transparent",
    content: [
      {
        type: "p",
        text: "Every audience I admire was built the same boring way: a little bit, over and over, for a long time. Not one of them was built on a burst of motivation. Motivation is a spike. Audiences are flat lines that slope gently up.",
      },
      {
        type: "p",
        text: "That's the uncomfortable truth behind \"just be consistent.\" Consistency and motivation are actually opposites. The more you rely on feeling like it, the less consistent you'll be — because some mornings you simply won't feel like it, and those mornings compound.",
      },
      { type: "h2", text: "Motivation is a bad manager" },
      {
        type: "p",
        text: "Imagine an employee who only worked on days they felt inspired. You'd fire them. Yet that's exactly the deal most people strike with their own content. They wait to feel ready, and readiness never arrives on schedule.",
      },
      {
        type: "quote",
        text: "You don't rise to the level of your goals. You fall to the level of your systems.",
        cite: "James Clear, Atomic Habits",
      },
      { type: "h2", text: "What scheduling actually changes" },
      {
        type: "p",
        text: "When you schedule a week of posts in advance, you make the decision once — in a calm, focused state — instead of five times in five distracted mornings. You separate the creative act from the publishing act. And you remove yourself as the single point of failure.",
      },
      {
        type: "ul",
        items: [
          "The decision to post happens once, not daily.",
          "A bad Monday can't take down the whole week.",
          "Your best thinking gets published, because you wrote it when you were at your best.",
          'You reclaim the mental space that "I still need to post today" was quietly occupying.',
        ],
      },
      { type: "h2", text: "The compounding you can't see yet" },
      {
        type: "p",
        text: "Here's the part that's hard to believe until you've lived it: the first two months feel like shouting into a void. Then something shifts. People start referencing your posts. A comment turns into a call. A stranger says \"I've been reading your stuff for a while.\" None of that happens without the flat line that came before it.",
      },
      {
        type: "p",
        text: "Scheduling isn't the exciting part of building an audience. It's the part that makes the exciting parts possible. Put the calendar in charge, and let motivation be a nice bonus on the days it shows up.",
      },
    ],
  },
  {
    slug: "managing-multiple-linkedin-accounts",
    title: "Running multiple LinkedIn accounts without losing your mind",
    excerpt:
      "A personal brand, a company voice, a client or two — juggling several LinkedIn profiles gets messy fast. Here's how to keep them straight (and on-brand).",
    category: "Workflow",
    tags: ["agencies", "multi-account", "workflow"],
    readingMinutes: 6,
    publishedAt: "2026-05-20",
    author: SANA,
    gradient: "from-accent-emerald/30 via-accent-indigo/10 to-transparent",
    content: [
      {
        type: "p",
        text: "The moment you're responsible for more than one LinkedIn presence, everything gets harder in a way that sneaks up on you. It's not just double the posts. It's double the voices, double the calendars, and a real risk of publishing the right post to the wrong profile — the kind of mistake that's mortifying and, unfortunately, very easy to make.",
      },
      {
        type: "p",
        text: "Whether you're a founder who also runs the company page, a freelancer with a couple of clients, or a small agency, the core challenge is the same: keep each identity distinct while keeping the whole operation manageable.",
      },
      { type: "h2", text: "Give each account its own voice on paper" },
      {
        type: "p",
        text: "Before you write a single post, write a one-paragraph voice note for each account. Who is this? What do they sound like? What do they never say? Your personal brand might be candid and first-person; the company voice might be warmer and plural; a client might be strictly buttoned-up. Having this written down means you can switch context in seconds instead of guessing.",
      },
      {
        type: "callout",
        text: "The most common multi-account mistake isn't a scheduling error — it's letting every account slowly drift into the same generic voice.",
      },
      { type: "h2", text: "Separate the calendars, unify the workspace" },
      {
        type: "p",
        text: "You want each account on its own content rhythm — maybe your personal brand posts daily while a client posts twice a week — but you don't want to log in and out of five different places to manage them. The sweet spot is one workspace where every account is visible, each with its own queue, and a clear label on every post showing exactly where it's headed.",
      },
      {
        type: "ol",
        items: [
          "Keep a distinct posting cadence per account — don't force them all onto the same schedule.",
          'Always confirm the target account before you queue. A visible "publishing from" label prevents the worst mistakes.',
          "Batch by account, not by day — write all of one voice at once so you're not code-switching every few minutes.",
          "Review each account's queue weekly as a set, so you catch tonal drift before it ships.",
        ],
      },
      { type: "h2", text: "This is exactly why we built multi-account into Pro" },
      {
        type: "p",
        text: "We kept hearing the same story from agencies and multi-brand creators, so Postbird Pro now lets you connect up to three LinkedIn accounts in a single workspace. You pick which account each post publishes from right in the composer, every post is clearly labeled, and each account keeps its own queue and schedule. No logging in and out, no wrong-profile panic.",
      },
      {
        type: "p",
        text: "Managing several presences will always take more thought than managing one. But the mechanical part — the switching, the tracking, the who-goes-where — shouldn't be where your energy goes. Save that for the writing.",
      },
    ],
  },
  {
    slug: "weekly-content-system-for-founders",
    title: "A simple weekly content system for busy founders",
    excerpt:
      "You don't have hours a day to spend on LinkedIn — you have a company to run. Here's a repeatable weekly system that fits in the cracks of a founder's schedule.",
    category: "Strategy",
    tags: ["founders", "systems", "content"],
    readingMinutes: 7,
    publishedAt: "2026-05-08",
    author: ALEX,
    gradient: "from-accent-indigo/40 via-accent-indigo/10 to-transparent",
    content: [
      {
        type: "p",
        text: "As a founder, your content problem isn't a shortage of things to say. You're closer to the real work than almost anyone — you have opinions, war stories, and hard-won lessons pouring out of every week. The problem is time, and the fact that content always feels like the thing that can wait until tomorrow. So it does, forever.",
      },
      {
        type: "p",
        text: "The answer isn't to carve out more time. It's to build a system so light it survives your busiest weeks. Here's the one I keep coming back to.",
      },
      { type: "h2", text: "Mine your week, don't invent from scratch" },
      {
        type: "p",
        text: "The best founder content is a byproduct of running the company, not a separate creative project. Every week already contains a dozen posts. You just have to notice them.",
      },
      {
        type: "ul",
        items: [
          "A decision you made and the reasoning behind it.",
          "A mistake you caught, and what it taught you.",
          "A customer conversation that changed your mind.",
          "A metric that moved, and the story behind why.",
          "A strong opinion you defended in a meeting this week.",
        ],
      },
      {
        type: "p",
        text: 'Keep a running note on your phone. When one of these happens, drop a single line in. By Friday you\'ll have more raw material than you can use — and none of it required "content brainstorming."',
      },
      { type: "h2", text: "The 30-minute Friday session" },
      {
        type: "p",
        text: "Once a week, open your notes and turn the five best lines into five posts. This is where a good tool earns its keep: instead of writing each one from a blank page, expand your one-liners into drafts, then edit for voice. Editing a draft that's 80% there takes minutes. Starting cold takes an hour you don't have.",
      },
      {
        type: "quote",
        text: "Founders don't need to be great writers. They need to be honest, specific, and consistent. The rest is editing.",
      },
      { type: "h2", text: "Schedule it and walk away" },
      {
        type: "p",
        text: "Queue the five posts across the next week, at a time your audience is actually online, and then close the tab. This is the step that makes the whole thing survivable. You've spent thirty focused minutes, and your LinkedIn presence is now handled for seven days — through the launch, the board meeting, the fire drill, whatever the week throws at you.",
      },
      { type: "h3", text: "What this looks like after 90 days" },
      {
        type: "p",
        text: "Ninety days of this is roughly sixty posts. Sixty honest, specific posts from someone actually building the thing. That's enough to change how people see you — enough that customers arrive already trusting you, candidates already want in, and investors already know your thinking. All from thirty minutes a week you learned to protect.",
      },
      {
        type: "p",
        text: "You will not feel like doing it some weeks. That's exactly why it's a system and not a mood. Protect the thirty minutes, let the schedule carry the rest, and let the compounding do what it does.",
      },
    ],
  },
];

export function getPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

/** Posts sorted newest-first for the index. */
export function getSortedPosts(): BlogPost[] {
  return [...BLOG_POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Up to `n` other posts, preferring the same category. */
export function getRelatedPosts(slug: string, n = 3): BlogPost[] {
  const current = getPostBySlug(slug);
  const others = BLOG_POSTS.filter((p) => p.slug !== slug);
  if (!current) return others.slice(0, n);
  const sameCat = others.filter((p) => p.category === current.category);
  const rest = others.filter((p) => p.category !== current.category);
  return [...sameCat, ...rest].slice(0, n);
}

/** Human-readable date, e.g. "June 18, 2026". Deterministic (no locale drift). */
export function formatBlogDate(iso: string): string {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${months[m - 1]} ${d}, ${y}`;
}
