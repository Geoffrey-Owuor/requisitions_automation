import { NextResponse, NextRequest } from "next/server";
import { Workbook } from "exceljs";
import { query } from "@/lib/db";
import { sendEmail } from "@/services/EmailService";
import { addSheet, stripKeys } from "@/lib/excelExport";
import { config, secretMatches } from "@/lib/config";
import { EXPORTABLE_ALTERATION_STATUSES_SQL } from "@/lib/advanceAlterations";

export async function GET(request: NextRequest) {
  // Get current date
  const date = new Date().toLocaleString();
  const dateString = new Date().toISOString().split("T")[0]; // For a clean filename

  const searchParams = request.nextUrl.searchParams;
  const token = searchParams.get("token");

  if (!secretMatches(token, config.secrets.cron)) {
    return NextResponse.json(
      { message: "Invalid secret key" },
      { status: 401 },
    );
  }

  // The base fetch query — everything not yet exported and not yet reviewed
  // by HR (once HR has approved/declined, it doesn't need to be swept up
  // here again), plus continuous requests every run as a standing deduction
  // reminder — unless a continuous request was declined, in which case there's
  // nothing left to remind anyone about.
  const baseQuery = `
    SELECT
    request_id,
    TO_CHAR(request_created_at, 'YYYY-MM-DD HH24:MI:SS') AS request_created_at,
    staff_number, staff_name, staff_email, staff_department,
    staff_location, staff_phone_number, request_amount, no_of_installments,
    TO_CHAR(repayment_start_date, 'YYYY-MM-DD HH24:MI:SS') AS repayment_start_date,
    request_type, approval_status, approver_comments
    FROM salary_advances
    WHERE (exported = false AND hr_reviewed_at IS NULL)
       OR (request_type = 'continuous' AND approval_status != 'declined'
           AND ended_at IS NULL)
    ORDER BY request_created_at ASC
    `;

  // Self-service alterations not yet exported (installment reductions,
  // amount decreases, ended deductions, and amount increases once HR has
  // decided them) — only increases trigger an email, so the monthly report
  // is where HR/Finance reconcile the rest. Increases still awaiting HR, or
  // withdrawn before HR decided, stay out.
  const alterationsQuery = `
    SELECT
    a.alteration_id,
    TO_CHAR(a.created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at,
    s.staff_number, s.staff_name, s.staff_email, s.staff_phone_number,
    a.alteration_type, a.status,
    a.previous_request_type, a.new_request_type,
    a.previous_installments, a.new_installments,
    a.previous_amount, a.new_amount, a.decision_comments
    FROM salary_advance_alterations a
    JOIN salary_advances s ON s.request_id = a.request_id
    WHERE a.exported = false
      AND a.status IN ${EXPORTABLE_ALTERATION_STATUSES_SQL}
    ORDER BY a.created_at ASC
    `;

  try {
    // Run the queries
    const [rows, alterationRows] = await Promise.all([
      query(baseQuery),
      query(alterationsQuery),
    ]);

    // If both are empty - nothing unexported (and no continuous requests) to report
    // Only return a success message
    if (rows.length === 0 && alterationRows.length === 0) {
      return NextResponse.json(
        {
          message: `0 rows returned, no salary advances data for date:${date}`,
        },
        { status: 200 },
      );
    }

    // Creating a workbook with exceljs and adding the worksheet(s);
    const workbook = new Workbook();

    // Ids are needed to flip the exported flag after a successful send, but
    // shouldn't appear as worksheet columns (columns are auto-derived from
    // the row keys).
    const sheetRows = stripKeys(rows, ["request_id"]);
    const alterationSheetRows = stripKeys(alterationRows, ["alteration_id"]);

    addSheet(workbook, "Salary_Advances", sheetRows);
    addSheet(workbook, "Alterations", alterationSheetRows);

    // Generate a buffer from the workbook
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // The html template code
    const currentYear = new Date().getFullYear();
    const recordCount = rows.length;
    const alterationCount = alterationRows.length;

    const emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 600px; border-radius: 24px; margin: 0 auto; background: transparent; overflow: hidden;">

          <!-- Header: solid background avoids Outlook gradient rendering issues -->
          <div style="background-color: #a31d1d; padding: 18px 20px; border-bottom: 4px solid #f2d7d5;">
            <table width="100%">
              <tr>
                <td style="vertical-align: middle;">
                  <p style="margin: 0; font-size: 10px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #f2d7d5; opacity: 0.85;">Human Resources</p>
                  <h2 style="margin: 4px 0 0; font-size: 20px; color: #ffffff; font-weight: 600;">Salary Advance Export</h2>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                  <div style="display: inline-block; background-color: #7f1d1d; border-radius: 12px; padding: 8px 14px;">
                    <p style="margin: 0; font-size: 11px; font-weight: 700; color: #f2d7d5; letter-spacing: 1px;">REPORT</p>
                  </div>
                </td>
              </tr>
            </table>
          </div>

          <div style="margin: 24px 0;">

            <!-- Message box -->
            <div style="background-color: #ffffff; border-radius: 16px; padding: 18px 20px; margin-bottom: 24px; border: 1px solid #dbeafe;">
              <p style="margin: 0; font-size: 15px; color: #1e293b; line-height: 1.6;">
                The automated monthly Salary Advance data export has completed successfully. Please find the compiled Excel spreadsheet attached to this email.
              </p>
            </div>

            <!-- Submission meta strip -->
            <div style="background-color: #fdf2f2; border-radius: 12px; padding: 12px 16px; margin-bottom: 24px; border: 1px solid #f2d7d5;">
              <table width="100%">
                <tr>
                  <td style="font-size: 11px; color: #a31d1d; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">Export Source</td>
                  <td style="font-size: 11px; color: #a31d1d; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; text-align: right;">Generated On</td>
                </tr>
                <tr>
                  <td style="font-size: 14px; color: #3b0a0a; font-weight: 600; padding-top: 2px;">Automated Cron System</td>
                  <td style="font-size: 14px; color: #3b0a0a; font-weight: 600; padding-top: 2px; text-align: right;">${date}</td>
                </tr>
              </table>
            </div>

            <!-- Export Summary Details: dark solid box -->
            <div style="background-color: #0f172a; border-radius: 20px; padding: 24px; margin-bottom: 24px; border: 1px solid rgba(30,58,138,0.3);">
              <p style="margin: 0 0 16px; font-size: 10px; font-weight: 800; color: #f87171; text-transform: uppercase; letter-spacing: 2px;">Export Details</p>
              <table width="100%">
                <tr>
                  <td style="padding-bottom: 12px; font-size: 12px; color: #94a3b8;">Data Scope</td>
                  <td style="padding-bottom: 12px; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">Not Yet Exported &amp; Continuous</td>
                </tr>
                <tr>
                  <td style="padding-bottom: 12px; font-size: 12px; color: #94a3b8;">Advance Requests Included</td>
                  <td style="padding-bottom: 12px; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">${recordCount} rows</td>
                </tr>
                <tr>
                  <td style="padding-bottom: 12px; font-size: 12px; color: #94a3b8;">Alteration Requests Included</td>
                  <td style="padding-bottom: 12px; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">${alterationCount} rows</td>
                </tr>
                <tr>
                  <td style="padding-bottom: 0; font-size: 12px; color: #94a3b8;">Attachment Format</td>
                  <td style="padding-bottom: 0; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">Excel Spreadsheet (.xlsx)</td>
                </tr>
              </table>
            </div>

          </div>

          <!-- Footer -->
          <div style="background-color: #ffffff; padding: 20px; text-align: center; border-top: 1px solid #f2eaea;">
            <p style="margin: 0; font-size: 10px; color: #64748b; letter-spacing: 1px;">&copy; ${currentYear} Hotpoint Appliances Ltd. | Salary Advance Requisition System</p>
          </div>

        </div>
      </div>
`;

    // Send the email with the generated buffer as an attachment
    const emailResult = await sendEmail({
      from: config.email.senders.advance,
      to: [
        config.email.recipients.firstHr,
        config.email.recipients.secondHr,
        config.email.recipients.thirdFinance,
      ],
      subject: `Monthly Salary Advances Report - ${dateString}`,
      html: emailHtml,
      attachments: [
        {
          filename: `Salary_Advances_${dateString}.xlsx`,
          content: buffer,
        },
      ],
    });

    // Check if the email was successfully sent
    if (!emailResult.success) {
      throw new Error(emailResult.error || "Unknown email sending error");
    }

    // Only flip the flags once the export has actually gone out — otherwise
    // a failed send would silently drop these rows from every future export.
    await Promise.all(
      rows.map((row) =>
        query(
          `UPDATE salary_advances SET exported = true WHERE request_id = $1 AND exported = false`,
          [row.request_id],
        ),
      ),
    );

    await Promise.all(
      alterationRows.map((row) =>
        query(
          `UPDATE salary_advance_alterations SET exported = true WHERE alteration_id = $1`,
          [row.alteration_id],
        ),
      ),
    );

    // Return a success response
    return NextResponse.json(
      {
        message: `Salary advance data for date: ${date} exported and emailed successfully, Advance rows: ${rows.length}, Alteration rows: ${alterationRows.length}`,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(
      `Failed to export and email salary advance requisitions data for the date: ${date}`,
      error,
    );
    return NextResponse.json(
      {
        message: "Failed to export and email data",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
