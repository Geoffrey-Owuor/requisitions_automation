import "server-only";
import { query } from "@/lib/db";

// New salary advance requests may be submitted from the 1st to the 10th of
// each month, inclusive, in Africa/Nairobi time — or later while a manual
// extension is active (salary_advance_settings.extended_until, migration
// 023). The extension is deliberately invisible to staff: nothing returned
// here says whether the window is open because of it.
export const SUBMISSION_DEADLINE_DAY = 10;

// Deductions are made on the 25th, so repayment always starts on a 25th:
// the next two that are on or after today. In the normal 1st-10th window
// that's this month's and next month's; late in an extension it moves on a
// month rather than offer a date that has passed.
const REPAYMENT_DAY = 25;

export interface RepaymentStartOption {
  // YYYY-MM-DD
  value: string;
  // e.g. "25 December 2026"
  label: string;
}

export interface AdvanceSubmissionWindow {
  isOpen: boolean;
  // The two repayment start dates a one-off request may choose from; a
  // continuous request always starts on the first.
  repaymentStartOptions: RepaymentStartOption[];
  // The 1st of next month, e.g. "1 November 2026" — shown when closed
  reopensOn: string;
}

// All date math in SQL, so neither the server's nor the browser's timezone
// matters (same approach as PUSHBACK_WINDOW_SQL in lib/travelPushback.ts).
const SUBMISSION_WINDOW_QUERY = `
  WITH t AS (
    SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Nairobi')::date AS today
  ), r AS (
    SELECT CASE
      WHEN EXTRACT(DAY FROM t.today) <= $2::int
        THEN DATE_TRUNC('month', t.today)::date + ($2::int - 1)
      ELSE (DATE_TRUNC('month', t.today) + INTERVAL '1 month')::date + ($2::int - 1)
    END AS first_start
    FROM t
  )
  SELECT
    (EXTRACT(DAY FROM t.today) <= $1::int
      OR COALESCE(s.extended_until >= t.today, FALSE)) AS is_open,
    TO_CHAR(r.first_start, 'YYYY-MM-DD') AS first_start,
    TO_CHAR((r.first_start + INTERVAL '1 month')::date, 'YYYY-MM-DD') AS second_start,
    TO_CHAR((DATE_TRUNC('month', t.today) + INTERVAL '1 month')::date, 'YYYY-MM-DD') AS reopens_on
  FROM t
  CROSS JOIN r
  LEFT JOIN salary_advance_settings s ON s.id = 1
`;

export async function getAdvanceSubmissionWindow(): Promise<AdvanceSubmissionWindow> {
  const [row] = await query<{
    is_open: boolean;
    first_start: string;
    second_start: string;
    reopens_on: string;
  }>(SUBMISSION_WINDOW_QUERY, [SUBMISSION_DEADLINE_DAY, REPAYMENT_DAY]);

  return {
    isOpen: row.is_open,
    repaymentStartOptions: [row.first_start, row.second_start].map((value) => ({
      value,
      label: formatWindowDate(value),
    })),
    reopensOn: formatWindowDate(row.reopens_on),
  };
}

// The repayment start date a request is stored with: a continuous request
// always starts on the first option (no choice is offered), a one-off on
// whichever option was picked. null when the pick isn't one of the options.
export function resolveRepaymentStartDate(
  requestType: string,
  picked: string,
  window: AdvanceSubmissionWindow,
): string | null {
  const options = window.repaymentStartOptions;
  if (requestType === "continuous") return options[0].value;
  return options.some((option) => option.value === picked) ? picked : null;
}

function formatWindowDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
