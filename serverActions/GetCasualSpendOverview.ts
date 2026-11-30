"use server";

import { query } from "@/lib/db";
import {
  getFinancialYear,
  getFinancialYearDateRange,
  toLocalDate,
} from "@/lib/financialYear";

// No session/auth check here on purpose: this is read-only spend aggregate
// data for a department (no PII), and it's called both from the
// authenticated submission flow and from the public per-UUID casual
// approval page (no session there).

export interface CasualSpendSectionInput {
  totalAmount: number; // rate/day * days * casuals
  // ISO "yyyy-mm-dd" from a client date-input, or a Date instance when this
  // came off a DB row (see toLocalDate() in lib/financialYear.ts)
  periodFrom: string | Date;
}

export interface CasualSpendOverviewInput {
  department: string;
  sections: CasualSpendSectionInput[];
}

export interface CasualSpendMonth {
  calendarMonth: number; // 1-12
  calendarYear: number;
  // The department's fully approved requisitions, by engagement start month
  approved: number;
  thisRequest: number;
}

export interface CasualSpendYear {
  financialYear: string;
  // Only the months this request's sections start in
  months: CasualSpendMonth[];
  yearApproved: number;
  yearThisRequest: number;
}

// The department's approved casual spend beside this request's, for each
// financial year the request's sections start in (almost always one).
// Spend is the sections' stored totals, counted in the month each
// engagement starts.
export async function getCasualSpendOverview({
  department,
  sections,
}: CasualSpendOverviewInput): Promise<CasualSpendYear[]> {
  if (typeof department !== "string" || !department) return [];
  if (!Array.isArray(sections)) return [];

  // financial year -> "year-month" -> this request's amount
  const byYear = new Map<string, Map<string, number>>();
  for (const section of sections) {
    const amount = Number(section?.totalAmount);
    if (!section?.periodFrom || !Number.isFinite(amount)) continue;
    const date = toLocalDate(section.periodFrom);
    if (Number.isNaN(date.getTime())) continue;
    const financialYear = getFinancialYear(date);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
    const months = byYear.get(financialYear) ?? new Map<string, number>();
    months.set(key, (months.get(key) ?? 0) + amount);
    byYear.set(financialYear, months);
  }

  const years = await Promise.all(
    Array.from(byYear.entries()).map(async ([financialYear, thisByMonth]) => {
      const { start, end } = getFinancialYearDateRange(financialYear);
      const rows = await query<{
        calendar_year: number;
        calendar_month: number;
        spend: string;
      }>(
        `SELECT
           EXTRACT(YEAR FROM s.engagement_period_from)::int AS calendar_year,
           EXTRACT(MONTH FROM s.engagement_period_from)::int AS calendar_month,
           SUM(s.casual_total_amount) AS spend
         FROM casual_requisition_sections s
         JOIN casual_requisitions c ON c.request_id = s.request_id
         WHERE c.employee_department = $1
           AND c.casual_hod_approval_status = 'approved'
           AND c.casual_hr_approval_status = 'approved'
           AND s.engagement_period_from BETWEEN $2 AND $3
         GROUP BY 1, 2`,
        [department, start, end],
      );
      const approvedByMonth = new Map(
        rows.map((row) => [
          `${row.calendar_year}-${row.calendar_month}`,
          Number(row.spend),
        ]),
      );

      const months: CasualSpendMonth[] = Array.from(thisByMonth.entries())
        .map(([key, thisRequest]) => {
          const [calendarYear, calendarMonth] = key.split("-").map(Number);
          return {
            calendarMonth,
            calendarYear,
            approved: approvedByMonth.get(key) ?? 0,
            thisRequest,
          };
        })
        .sort(
          (a, b) =>
            a.calendarYear - b.calendarYear ||
            a.calendarMonth - b.calendarMonth,
        );

      return {
        financialYear,
        months,
        yearApproved: rows.reduce((sum, row) => sum + Number(row.spend), 0),
        yearThisRequest: months.reduce((sum, m) => sum + m.thisRequest, 0),
      };
    }),
  );

  return years.sort((a, b) => a.financialYear.localeCompare(b.financialYear));
}
