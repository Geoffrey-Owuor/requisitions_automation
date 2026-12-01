"use server";
import { query } from "@/lib/db";
import { getAdvanceFormSession } from "@/lib/advanceVerificationSession";
import {
  getAlterationCandidates,
  AlterationType,
} from "@/lib/salaryAdvanceRules";
import { MessageResponse } from "./SubmitAdvanceForm";

export interface AlterationRequestInput {
  requestId: string;
  alterationType: AlterationType;
  newInstallments?: number;
}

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

    if (input.alterationType === "switch_to_oneoff") {
      await query(
        `UPDATE salary_advances SET request_type = 'oneoff' WHERE request_id = $1`,
        [candidate.requestId],
      );

      // Only log the alteration if the request had already gone out in a
      // prior export — otherwise there's nothing to reconcile yet, the
      // updated row itself will be picked up by the next export as-is.
      if (candidate.exported) {
        await query(
          `INSERT INTO salary_advance_alterations
            (request_id, alteration_type, previous_request_type, new_request_type)
           VALUES ($1, $2, $3, $4)`,
          [candidate.requestId, "switch_to_oneoff", "continuous", "oneoff"],
        );
      }
    } else if (input.alterationType === "reduce_installments") {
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

      // One statement, so the change and its audit row land together. The
      // audit row is written whenever HR has already acted on the request or
      // it has gone out in an export (HR/Finance hold the old figures), judged
      // from the row as updated, not the earlier eligibility read. Matching on
      // the previous installments refuses a change made from a stale page.
      const updated = await query(
        `WITH upd AS (
           UPDATE salary_advances SET no_of_installments = $1
           WHERE request_id = $2 AND no_of_installments = $3
             AND request_type = 'oneoff' AND approval_status <> 'declined'
           RETURNING request_id, approval_status, exported
         ), logged AS (
           INSERT INTO salary_advance_alterations
             (request_id, alteration_type, previous_installments, new_installments)
           SELECT request_id, 'reduce_installments', $3, $1 FROM upd
           WHERE approval_status <> 'pending' OR exported
         )
         SELECT request_id FROM upd`,
        [newInstallments, candidate.requestId, candidate.noOfInstallments],
      );

      if (updated.length === 0) {
        return {
          type: "error",
          message:
            "This request can no longer be changed. Please refresh and try again.",
        };
      }
    } else {
      // delete_request — only ever offered while pending review and
      // unexported; re-verify both server-side before deleting outright.
      if (candidate.approvalStatus !== "pending" || candidate.exported) {
        return {
          type: "error",
          message:
            "This request is no longer eligible for deletion. Please refresh and try again.",
        };
      }

      // Re-check in the statement itself, so an HR review or export landing
      // between the eligibility check and here can't lose its row.
      const deleted = await query(
        `DELETE FROM salary_advances
         WHERE request_id = $1 AND approval_status = 'pending' AND exported = false
         RETURNING request_id`,
        [candidate.requestId],
      );

      if (deleted.length === 0) {
        return {
          type: "error",
          message:
            "This request is no longer eligible for deletion. Please refresh and try again.",
        };
      }

      return {
        type: "success",
        message: "Your salary advance request has been deleted.",
      };
    }

    return {
      type: "success",
      message: "Your alteration request has been applied successfully.",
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
