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
        'alterationId', a.alteration_id,
        'alterationType', a.alteration_type,
        'previousRequestType', a.previous_request_type,
        'newRequestType', a.new_request_type,
        'previousInstallments', a.previous_installments,
        'newInstallments', a.new_installments,
        'previousAmount', a.previous_amount,
        'newAmount', a.new_amount,
        'status', a.status,
        'decisionComments', a.decision_comments,
        'decidedAt', a.decided_at,
        'exported', a.exported,
        'createdAt', a.created_at
      ) ORDER BY a.created_at) AS alterations
      FROM salary_advance_alterations a WHERE a.request_id = ${alias}.request_id
    ) alt ON TRUE`;
}

// HR has acted on the request or it has gone out in an export: from then on
// HR/Finance hold its figures, so a change is logged to the alterations
// sheet (and an amount increase waits for HR) instead of editing the row
// quietly. Used unaliased by the guarded writes in SubmitAlterationRequest.ts.
export const SEEN_BY_HR_SQL = `(approval_status <> 'pending' OR exported)`;

const ACTIVE_ADVANCES_QUERY = `
  SELECT
    sa.request_id,
    sa.request_type,
    sa.request_amount,
    sa.no_of_installments,
    sa.repayment_start_date,
    ${INSTALLMENT_PROGRESS_SQL},
    sa.exported,
    sa.approval_status,
    pi.new_amount AS pending_increase_amount,
    pi.created_at AS pending_increase_requested_at
  FROM salary_advances sa
  LEFT JOIN salary_advance_alterations pi
    ON pi.request_id = sa.request_id AND pi.status = 'pending'
  WHERE sa.staff_number = $1 AND sa.approval_status != 'declined'
    AND sa.ended_at IS NULL
  ORDER BY sa.request_created_at DESC, sa.request_id
`;

interface ActiveAdvanceQueryRow extends ActiveAdvanceRow {
  pending_increase_amount: string | null;
  pending_increase_requested_at: string | null;
}

async function getActiveAdvances(staffNumber: string) {
  return query<ActiveAdvanceQueryRow>(ACTIVE_ADVANCES_QUERY, [staffNumber]);
}

export interface BlockingAdvance {
  requestId: string;
  requestType: "continuous" | "oneoff";
  repaymentStartDate: string;
  noOfInstallments: number;
}

// A staff member cannot submit a new request while they have:
// - an active continuous request that hasn't been ended, or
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
  | "reduce_installments"
  | "change_amount"
  | "end_request"
  | "cancel_increase"
  | "delete_request";

// How a "change_amount" is applied: edited in place before HR has seen the
// request (either type), or — for a continuous request HR has seen — a
// decrease applied and logged, an increase sent to HR.
export type AmountChangeMode = "in_place" | "continuous_logged";

export interface PendingIncrease {
  newAmount: number;
  requestedAt: string;
}

export interface AlterationCandidate {
  requestId: string;
  requestType: "continuous" | "oneoff";
  requestAmount: number;
  noOfInstallments: number;
  repaymentStartDate: string;
  alterationType: AlterationType;
  // For "reduce_installments": the installment counts the staff may switch to.
  installmentOptions: number[];
  // For "change_amount"
  amountMode: AmountChangeMode | null;
  // Set on every candidate of a request with an increase awaiting HR
  pendingIncrease: PendingIncrease | null;
  exported: boolean;
  approvalStatus: string;
}

// Requests eligible for a self-service alteration (a request can have more
// than one, shown together):
// - before HR has seen it (pending, never exported), either type: change the
//   amount in place, or delete it
// - continuous, once HR has seen it: change the amount (a decrease applies
//   and is logged; an increase waits for HR) and end it. While an increase
//   is pending, only cancelling it and ending are offered.
// - oneoff: reduce installments if more than one remains, at any stage
//   (logged once HR has seen it)
export async function getAlterationCandidates(
  staffNumber: string,
): Promise<AlterationCandidate[]> {
  const activeAdvances = await getActiveAdvances(staffNumber);

  const candidates: AlterationCandidate[] = [];

  for (const row of activeAdvances) {
    const seenByHr = row.approval_status !== "pending" || row.exported;
    const pendingIncrease: PendingIncrease | null =
      row.pending_increase_amount != null
        ? {
            newAmount: Number(row.pending_increase_amount),
            requestedAt: row.pending_increase_requested_at ?? "",
          }
        : null;

    const candidate = (
      alterationType: AlterationType,
      extra: Partial<AlterationCandidate> = {},
    ): AlterationCandidate => ({
      requestId: row.request_id,
      requestType: row.request_type === "continuous" ? "continuous" : "oneoff",
      requestAmount: Number(row.request_amount),
      noOfInstallments: row.no_of_installments,
      repaymentStartDate: row.repayment_start_date,
      alterationType,
      installmentOptions: [],
      amountMode: null,
      pendingIncrease,
      exported: row.exported,
      approvalStatus: row.approval_status,
      ...extra,
    });

    if (!seenByHr) {
      candidates.push(candidate("change_amount", { amountMode: "in_place" }));
    } else if (row.request_type === "continuous") {
      candidates.push(
        pendingIncrease
          ? candidate("cancel_increase")
          : candidate("change_amount", { amountMode: "continuous_logged" }),
      );
      candidates.push(candidate("end_request"));
    }

    // Reducing stays open after approval or export (the staff member may
    // want to clear the balance sooner); from then on it's logged to the
    // alterations sheet so HR/Finance can reconcile it.
    if (row.request_type === "oneoff" && row.remaining_installments > 1) {
      // The new total must leave at least one deduction still to come.
      const options: number[] = [];
      for (
        let count = row.elapsed_installments + 1;
        count < row.no_of_installments;
        count++
      ) {
        options.push(count);
      }

      if (options.length > 0) {
        candidates.push(
          candidate("reduce_installments", { installmentOptions: options }),
        );
      }
    }

    if (!seenByHr) {
      candidates.push(candidate("delete_request"));
    }
  }

  return candidates;
}

// A requested amount: a whole number of shillings, at least 1
export function parseAdvanceAmount(value: unknown): number | null {
  const amount = typeof value === "string" ? Number(value) : value;
  return typeof amount === "number" &&
    Number.isSafeInteger(amount) &&
    amount >= 1
    ? amount
    : null;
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

// Run (with the request id as $1) when HR declines a request: an increase
// still waiting on it has nothing left to apply to.
export const CANCEL_PENDING_INCREASE_SQL = `
  UPDATE salary_advance_alterations SET status = 'cancelled', decided_at = NOW()
  WHERE request_id = $1 AND status = 'pending'`;
