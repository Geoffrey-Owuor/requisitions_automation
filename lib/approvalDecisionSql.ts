import "server-only";
import { nairobiText } from "@/lib/reports/sql";

/**
 * A stage's *_approval_date as Nairobi wall-clock text for the approval
 * chain cards ("12 Dec 2026, 14:05"), NULL while undecided. Formatted in SQL
 * so emails, PDFs and the browser all show the same time; pair it with
 * decisionDateLabel (lib/approvalDecision.ts).
 */
export const decidedAtSql = (column: string) =>
  nairobiText(column, "FMDD Mon YYYY, HH24:MI");
