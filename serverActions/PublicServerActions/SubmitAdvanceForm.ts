"use server";
import { SalaryAdvanceFormData } from "@/components/SalaryAdvance/SalaryAdvanceClient";
import { query } from "@/lib/db";
import { AdvanceEmailSender } from "@/services/AdvanceEmailSender";
import { getAdvanceFormSession } from "@/lib/advanceVerificationSession";
import {
  getBlockingActiveAdvance,
  getInstallmentCompletionDate,
} from "@/lib/salaryAdvanceRules";
import {
  getAdvanceSubmissionWindow,
  resolveRepaymentStartDate,
} from "@/lib/salaryAdvanceWindow";
import { isAdvancePhoneRequired, normalizeKenyanPhone } from "@/public/assets";

export interface MessageResponse {
  type: "error" | "success";
  message: string;
}
export async function SubmitAdvanceForm(
  formData: SalaryAdvanceFormData,
): Promise<MessageResponse> {
  try {
    // Staff identity must come from a verified email+code session, never from client-submitted fields.
    const verifiedStaff = await getAdvanceFormSession();

    if (!verifiedStaff) {
      return {
        type: "error",
        message:
          "Your verification session has expired. Please verify your email again.",
      };
    }

    const { staffNumber, staffName, staffEmail, department, location } =
      verifiedStaff;
    const { requestAmount, repaymentStartDate, requestType, phoneNumber } =
      formData;

    // RULE 1: New requests are only accepted inside the monthly submission
    // window. Checked here, not just by hiding the form, since the form may
    // have been loaded before the deadline passed. The message must not
    // mention extensions.
    const submissionWindow = await getAdvanceSubmissionWindow();

    if (!submissionWindow.isOpen) {
      return {
        type: "error",
        message: `Salary advance submissions for this month closed on the 10th. You can submit a new request from ${submissionWindow.reopensOn}.`,
      };
    }

    // Repayment starts on a 25th: a continuous request on the next one, a
    // one-off on whichever of the next two was picked.
    const startDate = resolveRepaymentStartDate(
      requestType,
      repaymentStartDate,
      submissionWindow,
    );

    if (!startDate) {
      return {
        type: "error",
        message: `Choose a repayment start date of ${submissionWindow.repaymentStartOptions
          .map((option) => option.label)
          .join(" or ")}.`,
      };
    }

    // Continuous requests are always repaid in a single installment —
    // enforced here too, not just on the client.
    const installments =
      requestType === "continuous" ? "1" : formData.installments;

    // The phone number is only required for multi-installment requests —
    // derived from the final installments here, not trusted from the client,
    // and stored as NULL (even if one was sent) when it isn't required.
    let normalizedPhone: string | null = null;
    if (isAdvancePhoneRequired(installments)) {
      normalizedPhone = normalizeKenyanPhone(phoneNumber);
      if (!normalizedPhone) {
        return {
          type: "error",
          message: "Enter a valid Kenyan phone number, e.g. 07XXXXXXXX.",
        };
      }
    }

    // RULE 2: Block submission while the staff has an active continuous
    // request (never completes), or an active one-off request whose
    // installment period hasn't elapsed yet. Declined requests don't block.
    const blockingAdvance = await getBlockingActiveAdvance(staffNumber);

    if (blockingAdvance) {
      if (blockingAdvance.requestType === "continuous") {
        return {
          type: "error",
          message:
            "You have a pre-existing continuous request on file. No further submissions are needed.",
        };
      }

      const completionDate = getInstallmentCompletionDate(
        blockingAdvance.repaymentStartDate,
        blockingAdvance.noOfInstallments,
      );
      return {
        type: "error",
        message: `You have an active salary advance request whose repayment installments are not yet complete. Its last installment is deducted on ${completionDate.toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })}, and you can submit a new request from then.`,
      };
    }

    // Insert new request if all checks pass
    const result = await query(
      `INSERT INTO salary_advances (
            staff_number, staff_name, staff_email, staff_department, staff_location,
            staff_phone_number, request_amount, no_of_installments,
            repayment_start_date, request_type
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING request_id`,
      [
        staffNumber,
        staffName,
        staffEmail,
        department,
        location,
        normalizedPhone,
        Number(requestAmount),
        Number(installments),
        startDate,
        requestType,
      ],
    );

    // Get the request id
    const requestId = result[0].request_id;

    // Send a notification email to the staff
    AdvanceEmailSender({
      to: staffEmail,
      requestId: requestId,
      message:
        "Your salary advance requisition has been submitted successfully, you will be notified by HR once it has been approved and processed. If you did not request this, kindly contact HR for inquiry",
      title: "Salary Advance Request Submitted Successfully",
    });

    // Delete any verification codes tied to this user - no longer needed
    await query(`DELETE FROM verification_codes WHERE staff_email = $1`, [
      staffEmail,
    ]);

    return {
      type: "success",
      message: "Your salary advance request has been submitted successfully.",
    };
  } catch (error) {
    console.error("Error submitting salary advance:", error);
    return {
      type: "error",
      message:
        "An internal server error occurred while processing your request.",
    };
  }
}
