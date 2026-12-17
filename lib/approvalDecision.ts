// Client-safe: the line an approval chain card shows under a stage's status
// pill, e.g. "Approved on 12 Dec 2026, 14:05". The date arrives already
// formatted in Nairobi time (decidedAtSql, lib/approvalDecisionSql.ts), so
// no browser or server time zone is involved.

const DECISIONS = new Set(["approved", "declined", "accepted", "rejected"]);

/**
 * The status as a verb plus the decision date, or null when the stage hasn't
 * been decided (pending, N/A) or has no date stored.
 */
export function decisionDateLabel(
  status: string | null | undefined,
  decidedAt: string | null | undefined,
): string | null {
  if (!decidedAt) return null;
  const decision = (status ?? "").trim().toLowerCase();
  if (!DECISIONS.has(decision)) return null;
  return `${decision[0].toUpperCase()}${decision.slice(1)} on ${decidedAt}`;
}
