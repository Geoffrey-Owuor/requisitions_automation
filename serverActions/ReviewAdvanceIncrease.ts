"use server";
import { ConfigInputError } from "@/lib/configAdminAccess";
import { runHrAdvanceChange } from "@/lib/salaryAdvanceAccess";
import { AdvanceEmailSender } from "@/services/AdvanceEmailSender";
import { escapeHtml } from "@/utils/escapeHtml";

const kes = (amount: number) => `KES ${amount.toLocaleString("en-KE")}`;

// HR's decision on a continuous request's pending amount increase
// (SubmitAlterationRequest.ts). Approving swaps the new amount in; either way
// the alteration row records the decision and goes out in the next export's
// alterations sheet, and the staff member is emailed.
export async function ReviewAdvanceIncrease(
  alterationId: string,
  decision: "approved" | "declined",
  comments: string,
) {
  if (decision !== "approved" && decision !== "declined") {
    return { ok: false, message: "Choose approve or decline" };
  }

  let notify: {
    requestId: string;
    staffEmail: string;
    previousAmount: number;
    newAmount: number;
  } | null = null;
  const finalComments = comments.trim() || null;

  const result = await runHrAdvanceChange(
    "reviewing a salary advance increase",
    async (client, actor) => {
      const { rows } = await client.query<{
        request_id: string;
        previous_amount: string;
        new_amount: string;
        staff_email: string;
      }>(
        `SELECT a.request_id, a.previous_amount, a.new_amount, sa.staff_email
         FROM salary_advance_alterations a
         JOIN salary_advances sa ON sa.request_id = a.request_id
         WHERE a.alteration_id = $1 AND a.status = 'pending'
           AND a.alteration_type = 'increase_amount'
         FOR UPDATE OF a, sa`,
        [alterationId],
      );
      const pending = rows[0];
      if (!pending) {
        throw new ConfigInputError(
          "This increase is no longer pending. It may have been cancelled or already reviewed.",
        );
      }

      if (decision === "approved") {
        // The staff member can't change the amount while an increase is
        // pending, but check anyway that it's the amount the increase was
        // asked against, on a request still running.
        const { rowCount } = await client.query(
          `UPDATE salary_advances SET request_amount = $1
           WHERE request_id = $2 AND request_amount = $3
             AND ended_at IS NULL AND approval_status <> 'declined'`,
          [pending.new_amount, pending.request_id, pending.previous_amount],
        );
        if (!rowCount) {
          throw new ConfigInputError(
            "The request has changed since this increase was asked for, so it can't be applied.",
          );
        }
      }

      await client.query(
        `UPDATE salary_advance_alterations
         SET status = $1, decided_at = NOW(), decided_by_email = $2, decision_comments = $3
         WHERE alteration_id = $4`,
        [decision, actor.email, finalComments, alterationId],
      );

      notify = {
        requestId: pending.request_id,
        staffEmail: pending.staff_email,
        previousAmount: Number(pending.previous_amount),
        newAmount: Number(pending.new_amount),
      };
      return decision === "approved"
        ? "Increase approved and applied"
        : "Increase declined";
    },
  );

  if (result.ok && notify) {
    const { requestId, staffEmail, previousAmount, newAmount } = notify;
    const outcome =
      decision === "approved"
        ? `HR has approved your request to increase your continuous salary advance deduction from ${kes(previousAmount)} to ${kes(newAmount)} a month.`
        : `HR has declined your request to increase your continuous salary advance deduction to ${kes(newAmount)} a month. It stays at ${kes(previousAmount)}.`;
    AdvanceEmailSender({
      to: staffEmail,
      requestId,
      title: `Salary Advance Increase ${decision === "approved" ? "Approved" : "Declined"}`,
      message: finalComments
        ? `${outcome} HR's comments: ${escapeHtml(finalComments)}`
        : `${outcome} For more inquiry, contact HR.`,
    }).catch((error) =>
      console.error(
        "Error sending the advance increase decision email:",
        error,
      ),
    );
  }

  return result;
}
