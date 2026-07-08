// Plan helpers shared by client and server. Keep this free of server-only imports
// so it can be used in React components and server functions alike.

export type PlanKey = "free" | "pro_monthly" | "pro_yearly";

/** Max LinkedIn accounts a plan may connect. Free = 1, Pro = 3. */
export const ACCOUNT_LIMITS = { free: 1, pro: 3 } as const;

export function isPaidPlan(plan?: string | null): boolean {
  return plan === "pro_monthly" || plan === "pro_yearly";
}

/** How many LinkedIn accounts this plan can connect. */
export function accountLimit(plan?: string | null): number {
  return isPaidPlan(plan) ? ACCOUNT_LIMITS.pro : ACCOUNT_LIMITS.free;
}

/** Money-back guarantee: a paid plan is refund-eligible within this many days of
 *  the current term's start. Kept short so a monthly plan can't be refunded near
 *  the end of every paid month. */
export const REFUND_WINDOW_DAYS = 3;

/**
 * Whether a paid plan is still inside the 3-day money-back window.
 * The provider gives us the term *end* (`current_period_end`), so we derive the
 * term start by subtracting the plan's length, then allow refunds up to
 * REFUND_WINDOW_DAYS after that start. Missing data fails open (eligible) so a
 * legitimate refund is never wrongly blocked by an absent timestamp.
 */
export function withinRefundWindow(
  plan: string | null | undefined,
  currentPeriodEnd: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!isPaidPlan(plan)) return false;
  if (!currentPeriodEnd) return true;
  const start = new Date(currentPeriodEnd);
  if (plan === "pro_yearly") start.setFullYear(start.getFullYear() - 1);
  else start.setMonth(start.getMonth() - 1);
  const deadline = start.getTime() + REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return now <= deadline;
}

export function planLabel(plan?: string | null): string {
  switch (plan) {
    case "pro_yearly":
      return "Pro Yearly";
    case "pro_monthly":
      return "Pro Monthly";
    default:
      return "Free";
  }
}
