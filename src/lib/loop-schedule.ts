// Pure date math for the "loop post" engine. No secrets, no Supabase — safe to
// import from both server functions and the publish-due route.
//
// Cadence model: BURST. Every period the loop fires `frequency_count` posts at
// once, all at `post_time` in the loop's timezone. "2 posts daily" => 2 posts
// each day at the set time; "3 posts weekly" => 3 posts once a week. The step
// between bursts is exactly one period (day/week/month).

export type FrequencyUnit = "day" | "week" | "month";

const DAY_MS = 86_400_000;
const PERIOD_MS: Record<FrequencyUnit, number> = {
  day: DAY_MS,
  week: 7 * DAY_MS,
  month: 30 * DAY_MS,
};

// One full period between bursts. frequency_count = posts PER burst, not cadence.
export function intervalMs(unit: FrequencyUnit): number {
  return PERIOD_MS[unit];
}

// How many minutes to ADD to a UTC instant to get wall-clock time in `timeZone`.
function tzOffsetMinutes(date: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = dtf.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  // Intl can emit hour "24" at midnight — normalize so Date.UTC stays correct.
  const hour = map.hour === "24" ? 0 : Number(map.hour);
  const asUTC = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hour,
    Number(map.minute),
    Number(map.second),
  );
  return (asUTC - date.getTime()) / 60_000;
}

// UTC instant for a wall-clock (y/mo/d hh:mm) in `timeZone`. mo is 1-based.
function wallToUtc(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  timeZone: string,
): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi, 0);
  const offset = tzOffsetMinutes(new Date(guess), timeZone);
  return new Date(guess - offset * 60_000);
}

// Local (timezone) calendar date for a given UTC instant.
function localYMD(date: Date, timeZone: string): { y: number; mo: number; d: number } {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const map: Record<string, string> = {};
  for (const p of dtf.formatToParts(date)) map[p.type] = p.value;
  return { y: Number(map.year), mo: Number(map.month), d: Number(map.day) };
}

function parseHHmm(postTime: string): { h: number; mi: number } {
  const [h, mi] = postTime.split(":").map((n) => Number(n));
  return { h: Number.isFinite(h) ? h : 9, mi: Number.isFinite(mi) ? mi : 0 };
}

// First run: the next occurrence of `post_time` (in tz) that is in the future.
export function computeFirstRun(opts: {
  postTime: string;
  timezone: string;
  unit: FrequencyUnit;
  from: Date;
}): Date {
  const { postTime, timezone, unit, from } = opts;
  const { h, mi } = parseHHmm(postTime);
  const { y, mo, d } = localYMD(from, timezone);
  let next = wallToUtc(y, mo, d, h, mi, timezone).getTime();
  const step = intervalMs(unit);
  // If today's slot already passed, walk forward one period at a time.
  while (next <= from.getTime()) next += step;
  return new Date(next);
}

// Spread `count` posts across the period so weekly/monthly loops don't dump
// every post at the same instant. Posts are placed on evenly-strided days
// starting at `from` (first post fires now), keeping roughly the same wall-clock
// time of day. Daily loops keep the burst (all at `from`) — a day is too short
// to spread meaningfully. The last slot stays inside the period so it never
// collides with the next burst (which is one full period after `from`).
export function spreadBurst(opts: { from: Date; count: number; unit: FrequencyUnit }): Date[] {
  const n = Math.max(1, Math.floor(opts.count));
  if (opts.unit === "day" || n === 1) {
    return Array.from({ length: n }, () => new Date(opts.from));
  }
  const periodDays = opts.unit === "week" ? 7 : 30;
  const stride = periodDays / n; // days between consecutive posts
  return Array.from(
    { length: n },
    (_, i) => new Date(opts.from.getTime() + Math.round(i * stride) * DAY_MS),
  );
}

// Advance the next burst one period past `from`, keeping it anchored to the
// original time. Catches up if the worker was down for several periods.
export function computeNextRun(opts: { current: Date; unit: FrequencyUnit; from: Date }): Date {
  const step = intervalMs(opts.unit);
  let next = opts.current.getTime() + step;
  while (next <= opts.from.getTime()) next += step;
  return new Date(next);
}

// Pick `count` distinct topics for one burst — no repeats within the burst, and
// avoiding the immediately-previous pick when the pool allows. Falls back to
// reusing topics only if the pool is smaller than the requested count.
export function pickTopics(
  topics: string[],
  count: number,
  lastTopic: string | null | undefined,
  recent: string[] = [],
  rand: () => number = Math.random,
): string[] {
  const pool = topics.map((t) => t.trim()).filter(Boolean);
  if (pool.length === 0) return [];

  const want = Math.max(1, Math.floor(count));
  const picks: string[] = [];
  const usedThisBurst = new Set<string>();
  let avoid = lastTopic;

  for (let i = 0; i < want; i++) {
    const fresh = pool.filter((t) => !usedThisBurst.has(t));
    // Once every topic is used this burst, allow reuse (pool < count).
    const basePool = fresh.length > 0 ? fresh : pool;
    const pick = pickTopic(basePool, avoid, recent, rand);
    picks.push(pick);
    usedThisBurst.add(pick);
    avoid = pick; // don't repeat back-to-back inside the burst either
  }
  return picks;
}

// Pick a topic at random, never repeating the immediately-previous one, and
// preferring topics not in the recent window when the pool is large enough.
export function pickTopic(
  topics: string[],
  lastTopic: string | null | undefined,
  recent: string[] = [],
  rand: () => number = Math.random,
): string {
  const pool = topics.map((t) => t.trim()).filter(Boolean);
  if (pool.length === 0) return "";
  if (pool.length === 1) return pool[0];

  // First choice: exclude last + everything in the recent window.
  const recentSet = new Set([lastTopic ?? "", ...recent].filter(Boolean));
  let candidates = pool.filter((t) => !recentSet.has(t));
  // Fall back to just-avoid-last if the recent window swallowed everything.
  if (candidates.length === 0) candidates = pool.filter((t) => t !== lastTopic);
  if (candidates.length === 0) candidates = pool;

  return candidates[Math.floor(rand() * candidates.length)];
}
