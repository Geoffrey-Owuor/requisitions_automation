"use server";
import { query } from "@/lib/db";
import { getAdvanceFormSession } from "@/lib/advanceVerificationSession";
import {
  getAlterationCandidates,
  AlterationType,
  SEEN_BY_HR_SQL,
  parseAdvanceAmount,
} from "@/lib/salaryAdvanceRules";
import { config } from "@/lib/config";
import { AdvanceEmailSender } from "@/services/AdvanceEmailSender";
import { escapeHtml } from "@/utils/escapeHtml";
import { MessageResponse } from "./SubmitAdvanceForm";

export interface AlterationRequestInput {
  requestId: string;
  alterationType: AlterationType;
  newInstallments?: number;
  newAmount?: number;
}

const STALE: MessageResponse = {
  type: "error",
  message:
    "This request can no longer be changed this way. Please refresh and try again.",
};

const kes = (amount: number) => `KES ${amount.toLocaleString("en-KE")}`;

// Every write below re-checks its conditions in the statement itself and
// matches on the value the staff member saw, so an HR review, an export or
// a change from another tab landing in between makes it refuse (STALE)
// rather than act on figures nobody saw. Where a change is logged, the row
// and its alteration go in one statement.
export async function SubmitAlterationRequest(
  input: AlterationRequestInput,
): Promise<MessageResponse> {
  try {
    const verifiedStaff = await getAdvanceFormSession();

    if (!verifiedStaff) {
      return {
        type: "error",
        message:
          "Your verification session has expired. Please verify your email again.",
      };
    }

    // Never trust client-supplied eligibility — recompute it against the
    // staff's own active requests before applying anything.
    const candidates = await getAlterationCandidates(verifiedStaff.staffNumber);
    const candidate = candidates.find(
      (item) =>
        item.requestId === input.requestId &&
        item.alterationType === input.alterationType,
    );

    if (!candidate) {
      return {
        type: "error",
        message:
          "This request is no longer eligible for the alteration requested. Please refresh and try again.",
      };
    }

    const { requestId, requestAmount } = candidate;

    if (input.alterationType === "reduce_installments") {
      const newInstallments = input.newInstallments;
      if (
        !newInstallments ||
        !candidate.installmentOptions.includes(newInstallments)
      ) {
        return {
          type: "error",
          message: "Please select a valid reduced installment period.",
        };
      }

      // Logged whenever HR has already seen the request, judged from the row
      // as updated, not the earlier eligibility read.
      const updated = await query(
        `WITH upd AS (
           UPDATE salary_advances SET no_of_installments = $1
           WHERE request_id = $2 AND no_of_installments = $3
             AND request_type = 'oneoff' AND approval_status <> 'declined'
           RETURNING request_id, ${SEEN_BY_HR_SQL} AS seen_by_hr
         ), logged AS (
           INSERT INTO salary_advance_alterations
             (request_id, alteration_type, previous_installments, new_installments)
           SELECT request_id, 'reduce_installments', $3, $1 FROM upd
           WHERE seen_by_hr
         )
         SELECT request_id FROM upd`,
        [newInstallments, requestId, candidate.noOfInstallments],
      );

      if (updated.length === 0) return STALE;
      return {
        type: "success",
        message: `Your repayment period is now ${newInstallments} installment${newInstallments > 1 ? "s" : ""}.`,
      };
    }

    if (input.alterationType === "change_amount") {
      const newAmount = parseAdvanceAmount(input.newAmount);
      if (!newAmount || newAmount === requestAmount) {
        return {
          type: "error",
          message: "Enter a new amount different from the current one.",
        };
      }

      // Before HR has seen it: edit in place, nothing to reconcile
      if (candidate.amountMode === "in_place") {
        const updated = await query(
          `UPDATE salary_advances SET request_amount = $1
           WHERE request_id = $2 AND request_amount = $3
             AND approval_status = 'pending' AND exported = false
           RETURNING request_id`,
          [newAmount, requestId, requestAmount],
        );
        if (updated.length === 0) return STALE;
        return {
          type: "success",
          message: `Your request amount is now ${kes(newAmount)}.`,
        };
      }

      // A continuous request HR has seen, with no increase already pending
      const stillChangeable = `
        request_id = $1 AND request_amount = $2 AND request_type = 'continuous'
        AND approval_status <> 'declined' AND ended_at IS NULL AND ${SEEN_BY_HR_SQL}
        AND NOT EXISTS (
          SELECT 1 FROM salary_advance_alterations p
          WHERE p.request_id = salary_advances.request_id AND p.status = 'pending'
        )`;

      if (newAmount < requestAmount) {
        const updated = await query(
          `WITH upd AS (
             UPDATE salary_advances SET request_amount = $3
             WHERE ${stillChangeable}
             RETURNING request_id
           ), logged AS (
             INSERT INTO salary_advance_alterations
               (request_id, alteration_type, previous_amount, new_amount)
             SELECT request_id, 'decrease_amount', $2, $3 FROM upd
           )
           SELECT request_id FROM upd`,
          [requestId, requestAmount, newAmount],
        );
        if (updated.length === 0) return STALE;
        return {
          type: "success",
          message: `Your monthly deduction is now ${kes(newAmount)}. HR & Finance will see the change in their next report.`,
        };
      }

      // An increase waits for HR; the request keeps its current amount. The
      // partial unique index on pending rows backs up the NOT EXISTS.
      const inserted = await query(
        `INSERT INTO salary_advance_alterations
           (request_id, alteration_type, previous_amount, new_amount, status)
         SELECT request_id, 'increase_amount', $2, $3, 'pending'
         FROM salary_advances WHERE ${stillChangeable}
         ON CONFLICT DO NOTHING
         RETURNING alteration_id`,
        [requestId, requestAmount, newAmount],
      );
      if (inserted.length === 0) return STALE;

      // Fire and forget, like the other advance emails
      AdvanceEmailSender({
        to: [config.email.recipients.firstHr, config.email.recipients.secondHr],
        requestId,
        title: "Salary Advance Increase Awaiting Review",
        message: `${escapeHtml(verifiedStaff.staffName)} (${escapeHtml(verifiedStaff.staffNumber)}) has asked to increase their continuous salary advance from ${kes(requestAmount)} to ${kes(newAmount)} a month. Review it from the salary advance HR dashboard. The current amount stays in effect until it's approved.`,
      }).catch((error) =>
        console.error("Error sending the advance increase email:", error),
      );

      return {
        type: "success",
        message: `Your request to increase the deduction to ${kes(newAmount)} has been sent to HR. ${kes(requestAmount)} stays in effect until HR approves it.`,
      };
    }

    if (input.alterationType === "cancel_increase") {
      const cancelled = await query(
        `UPDATE salary_advance_alterations
         SET status = 'cancelled', decided_at = NOW()
         WHERE request_id = $1 AND status = 'pending'
           AND alteration_type = 'increase_amount' AND new_amount = $2
         RETURNING alteration_id`,
        [requestId, candidate.pendingIncrease?.newAmount ?? null],
      );
      if (cancelled.length === 0) return STALE;
      return {
        type: "success",
        message: "Your increase request has been cancelled.",
      };
    }

    if (input.alterationType === "end_request") {
      // Ending also withdraws an increase still waiting for HR
      const ended = await query(
        `WITH upd AS (
           UPDATE salary_advances SET ended_at = NOW()
           WHERE request_id = $1 AND request_amount = $2
             AND request_type = 'continuous' AND approval_status <> 'declined'
             AND ended_at IS NULL AND ${SEEN_BY_HR_SQL}
           RETURNING request_id
         ), cancelled AS (
           UPDATE salary_advance_alterations SET status = 'cancelled', decided_at = NOW()
           WHERE request_id IN (SELECT request_id FROM upd) AND status = 'pending'
         ), logged AS (
           INSERT INTO salary_advance_alterations
             (request_id, alteration_type, previous_amount)
           SELECT request_id, 'end_request', $2 FROM upd
         )
         SELECT request_id FROM upd`,
        [requestId, requestAmount],
      );
      if (ended.length === 0) return STALE;
      return {
        type: "success",
        message:
          "Your continuous deduction has been ended. HR & Finance will see the change in their next report. You can submit a new request while submissions are open.",
      };
    }

    // delete_request — only offered while pending review and unexported
    const deleted = await query(
      `DELETE FROM salary_advances
       WHERE request_id = $1 AND approval_status = 'pending' AND exported = false
       RETURNING request_id`,
      [requestId],
    );
    if (deleted.length === 0) return STALE;
    return {
      type: "success",
      message: "Your salary advance request has been deleted.",
    };
  } catch (error) {
    console.error("Error submitting alteration request:", error);
    return {
      type: "error",
      message:
        "An internal server error occurred while processing your request.",
    };
  }
}
