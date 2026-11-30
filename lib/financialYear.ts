// Financial years run April -> March. Shared by the casual spend overview
// (serverActions/GetCasualSpendOverview.ts), which groups a requisition's
// sections by the financial year their engagement starts in.

// Section dates arriving from a client date-input are plain "YYYY-MM-DD"
// strings, but the same field read back off a DB row (via Postgres's date
// type parser, then serialized as a Server Component prop or a server
// action argument) comes through as a real Date instance despite the
// declared `string` type - mirrors why engagementDaysBetween() in
// casualRequisitionRules.ts appends "T00:00:00" rather than trusting
// `new Date(dateString)` alone.
export function toLocalDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value + "T00:00:00");
}

// The key names the calendar year its April falls in, e.g. a date in
// Feb 2027 is in FY "2026-2027".
export function getFinancialYear(date: Date): string {
  const month = date.getMonth() + 1; // 1-12
  const year = date.getFullYear();
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

// The first and last calendar date (inclusive) an FY key spans.
export function getFinancialYearDateRange(financialYear: string): {
  start: string;
  end: string;
} {
  const startYear = Number(financialYear.split("-")[0]);
  return { start: `${startYear}-04-01`, end: `${startYear + 1}-03-31` };
}
