import "server-only";
import { query } from "@/lib/db";

export interface ActiveAdvanceRow {
  request_id: string;
  request_type: string;
  request_amount: number;
  no_of_installments: number;
  repayment_start_date: string;
  elapsed_installments: number;
  remaining_installments: number;
  exported: boolean;
  approval_status: string;
}

// Installments deducted so far and still to come, computed in SQL so the
// same definition is used everywhere a request's installment period needs to
// be evaluated — including the self-service history view
// (serverActions/PublicServerActions/GetMyAdvanceRequests.ts), which is not
// restricted to active (non-declined) requests like the query below and so
// can't reuse ACTIVE_ADVANCES_QUERY wholesale. A deduction counts from the
// day it falls due (the start date, then the same day each month), in
// Nairobi time: one has been made on the start date itself, two a month
// later, and none before it.
const NAIROBI_TODAY = `(CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Nairobi')::date`;
const DEDUCTIONS_MADE = `
    (CASE WHEN ${NAIROBI_TODAY} < repayment_start_date THEN 0
      ELSE EXTRACT(YEAR FROM AGE(${NAIROBI_TODAY}, repayment_start_date)) * 12
        + EXTRACT(MONTH FROM AGE(${NAIROBI_TODAY}, repayment_start_date)) + 1
    END)`;
export const INSTALLMENT_PROGRESS_SQL = `
    ${DEDUCTIONS_MADE}::int AS elapsed_installments,
    (no_of_installments - ${DEDUCTIONS_MADE})::int AS remaining_installments`;

// LEFT JOIN LATERAL block aggregating a request's self-service alterations
// into a JSON array, keyed to the outer query's salary_advances alias so it
// can be reused across queries that join the table under different aliases.
// alt.alterations is NULL (via json_agg over zero rows) when the request has
// none — callers should COALESCE it to '[]'::json for display, and treat
// `alt.alterations IS NOT NULL` as the "has this request ever been altered"
// signal (see GetSalaryAdvanceData.ts).
export function alterationsJsonLateral(alias: string): string {
  return `
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object(
        'alterationType', a.alteration_type,
        'previousRequestType', a.previous_request_type,
        'newRequestType', a.new_request_type,
        'previousInstallments', a.previous_installments,
        'newInstallments', a.new_installments,
        'exported', a.exported,
        'createdAt', a.created_at
      ) ORDER BY a.created_at) AS alterations
      FROM salary_advance_alterations a WHERE a.request_id = ${alias}.request_id
    ) alt ON TRUE`;
}

const ACTIVE_ADVANCES_QUERY = `
  SELECT
    request_id,
    request_type,
    request_amount,
    no_of_installments,
    repayment_start_date,
    ${INSTALLMENT_PROGRESS_SQL},
    exported,
    approval_status
  FROM salary_advances
  WHERE staff_number = $1 AND approval_status != 'declined'
  ORDER BY request_created_at DESC
`;

async function getActiveAdvances(staffNumber: string) {
  return query<ActiveAdvanceRow>(ACTIVE_ADVANCES_QUERY, [staffNumber]);
}

export interface BlockingAdvance {
  requestId: string;
  requestType: "continuous" | "oneoff";
  repaymentStartDate: string;
  noOfInstallments: number;
}

// A staff member cannot submit a new request while they have:
// - any active continuous request (it never completes), or
// - an active one-off request whose installment period hasn't elapsed yet.
export async function getBlockingActiveAdvance(
  staffNumber: string,
): Promise<BlockingAdvance | null> {
  const activeAdvances = await getActiveAdvances(staffNumber);

  const continuousRequest = activeAdvances.find(
    (row) => row.request_type === "continuous",
  );
  if (continuousRequest) {
    return {
      requestId: continuousRequest.request_id,
      requestType: "continuous",
      repaymentStartDate: continuousRequest.repayment_start_date,
      noOfInstallments: continuousRequest.no_of_installments,
    };
  }

  const unfinishedOneoff = activeAdvances.find(
    (row) => row.request_type === "oneoff" && row.remaining_installments > 0,
  );
  if (unfinishedOneoff) {
    return {
      requestId: unfinishedOneoff.request_id,
      requestType: "oneoff",
      repaymentStartDate: unfinishedOneoff.repayment_start_date,
      noOfInstallments: unfinishedOneoff.no_of_installments,
    };
  }

  return null;
}

export type AlterationType =
  | "switch_to_oneoff"
  | "reduce_installments"
  | "delete_request";

export interface AlterationCandidate {
  requestId: string;
  requestType: "continuous" | "oneoff";
  requestAmount: number;
  noOfInstallments: number;
  repaymentStartDate: string;
  alterationType: AlterationType;
  // For "reduce_installments": the installment counts the staff may switch to.
  installmentOptions: number[];
  // Whether this request has already appeared in a monthly export — governs
  // whether switching/reducing needs an audit row in salary_advance_alterations,
  // and whether the request is still eligible for self-service deletion.
  exported: boolean;
  approvalStatus: string;
}

// Requests eligible for a self-service alteration:
// - continuous -> always eligible to switch to one-off
// - oneoff -> eligible to reduce installments if more than one installment
//   remains (logged once HR has acted on it or it has been exported)
// - any type -> eligible to delete outright while still pending review and
//   never exported (once HR has acted on it, or it's gone out in an export,
//   self-service deletion is blocked); this can apply alongside a
//   switch/reduce candidate for the same request.
export async function getAlterationCandidates(
  staffNumber: string,
): Promise<AlterationCandidate[]> {
  const activeAdvances = await getActiveAdvances(staffNumber);

  const candidates: AlterationCandidate[] = [];

  for (const row of activeAdvances) {
    if (row.request_type === "continuous") {
      candidates.push({
        requestId: row.request_id,
        requestType: "continuous",
        requestAmount: row.request_amount,
        noOfInstallments: row.no_of_installments,
        repaymentStartDate: row.repayment_start_date,
        alterationType: "switch_to_oneoff",
        installmentOptions: [],
        exported: row.exported,
        approvalStatus: row.approval_status,
      });
    }

    // Reducing stays open after approval or export (the staff member may
    // want to clear the balance sooner); from then on it's logged to the
    // alterations sheet so HR/Finance can reconcile it.
    if (row.request_type === "oneoff" && row.remaining_installments > 1) {
      // The new total must leave at least one deduction still to come.
      const elapsed = row.elapsed_installments;
      const options: number[] = [];
      for (
        let candidate = elapsed + 1;
        candidate < row.no_of_installments;
        candidate++
      ) {
        options.push(candidate);
      }

      if (options.length > 0) {
        candidates.push({
          requestId: row.request_id,
          requestType: "oneoff",
          requestAmount: row.request_amount,
          noOfInstallments: row.no_of_installments,
          repaymentStartDate: row.repayment_start_date,
          alterationType: "reduce_installments",
          installmentOptions: options,
          exported: row.exported,
          approvalStatus: row.approval_status,
        });
      }
    }

    if (row.approval_status === "pending" && !row.exported) {
      candidates.push({
        requestId: row.request_id,
        requestType:
          row.request_type === "continuous" ? "continuous" : "oneoff",
        requestAmount: row.request_amount,
        noOfInstallments: row.no_of_installments,
        repaymentStartDate: row.repayment_start_date,
        alterationType: "delete_request",
        installmentOptions: [],
        exported: row.exported,
        approvalStatus: row.approval_status,
      });
    }
  }

  return candidates;
}

// The date of a request's last deduction, used in the blocking error message
// shown to staff: a new request is allowed from that day.
export function getInstallmentCompletionDate(
  repaymentStartDate: string,
  noOfInstallments: number,
): Date {
  const start = new Date(repaymentStartDate);
  return new Date(
    start.getFullYear(),
    start.getMonth() + noOfInstallments - 1,
    start.getDate(),
  );
}
