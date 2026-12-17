import { EmailDataValues, EmailDataProps } from "@/services/EmailSender";
import { dateFormatter } from "@/public/assets";
import { config } from "@/lib/config";
import { TravelPushbackValues } from "@/lib/travelPushback";
import {
  formatTravelAmendmentValue,
  sortTravelAmendmentFields,
  TravelAmendmentValues,
  travelAmendmentFieldLabel,
} from "@/lib/travelAmendment";
import { escapeHtml } from "@/utils/escapeHtml";
import { decisionDateHtml } from "@/utils/templates/DecisionDateHtml";

interface TravelRequisitionProps extends Omit<EmailDataProps, "to"> {
  emailData: EmailDataValues;
}

export function TravelRequisitionTemplate({
  requestId,
  message,
  title,
  role,
  emailData,
  reviewLink,
  showPdfDownload,
}: TravelRequisitionProps) {
  const formattedDepartureDate = dateFormatter(emailData.departuredate);
  const formattedReturnDate = dateFormatter(emailData.returndate);

  // The engineering jobs field logic
  // --- NEW: Parse Engineering Jobs for the EMAIL HTML ---
  let engineeringJobs: { title: string; amount: number }[] = [];
  let totalEngineeringCost = 0;

  // Stored only for departments flagged requires_engineering_jobs
  if (emailData.engineeringjobs) {
    const lines = emailData.engineeringjobs
      .split("\n")
      .filter((line) => line.trim() !== "");
    engineeringJobs = lines.map((line) => {
      const [title, amountString] = line.split(" - ");
      const amount = Number(amountString) || 0;
      totalEngineeringCost += amount;
      return { title: title?.trim() || "Unknown Job", amount };
    });
  }

  const buttonStyle =
    role !== "user" ? "display: inline-block;" : "display: none;";
  const pdfButtonStyle = showPdfDownload
    ? "display: inline-block; margin-top: 10px;"
    : "display: none;";

  // The major template
  const emailHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <div style="max-width: 600px; border-radius: 24px; margin: 0 auto; background: transparent; overflow: hidden;">
        
        <div style="background-color: #a31d1d; padding: 18px 20px; border-bottom: 4px solid #f2d7d5;">
           <table width="100%">
             <tr>
               <td style="vertical-align: middle;">
                 <p style="margin: 0; font-size: 10px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #f2d7d5; opacity: 0.8;">Travel Requisition</p>
                 <h2 style="margin: 4px 0 0; font-size: 20px; color: #ffffff; font-weight: 600;">${title}</h2>
               </td>
               <td style="text-align: right; vertical-align: middle;">
                <div style="display: inline-block; background-color: #7f1d1d; border-radius: 12px; padding: 8px 14px;">
                  <p style="margin: 0; font-size: 11px; font-weight: 700; color: #f2d7d5; letter-spacing: 1px;">TRAVEL</p>
                </div>
              </td>
             </tr>
           </table>
        </div>

        <div style = "margin: 24px 0;">
          
          
          <div style="background-color: #ffffff; border-radius: 16px; padding: 18px 20px; margin-bottom: 24px; border: 1px solid #f9e8e8;">
            <p style="margin: 0; font-size: 15px; color: #4a3a3a; line-height: 1.6;">${message}</p>
          </div>

          <div style="margin-bottom: 24px;">
            <p style="font-size: 11px; font-weight: 700; color: #a31d1d; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 12px;">Primary Information</p>
            <table width="100%" style="border-collapse: collapse;">
              ${modernRow("Employee", emailData.employeename)}
              ${modernRow("Email", emailData.emailaddress)}
              ${modernRow("Department", emailData.department)}
              ${modernRow("Designation", emailData.designation)}
              ${modernRow("Destination", emailData.destination)}
              ${modernRow("Travel Category", emailData.travelcategory)}
              ${modernRow("Travel Dates", `${formattedDepartureDate} - ${formattedReturnDate}`)}
              ${modernRow("Transport Mode", emailData.modeoftransport)}
              ${modernRow("Business Justification", emailData.businessjustification)}
              ${modernRow("Cost Centre", emailData.costcentre)}
              ${modernRow("Approval Tier", emailData.approvaltier)}
              ${modernRow("Within Budget", emailData.withinbudget)}
            </table>
          </div>

          ${getEngineeringJobsEmailHtml(engineeringJobs, totalEngineeringCost)}

          <div style="background-color: #2c1a1a; border-radius: 20px; padding: 24px; margin-bottom: 24px; border: 1px solid rgba(163,29,29,0.2);">
            <p style="margin: 0 0 16px; font-size: 10px; font-weight: 800; color: #a31d1d; text-transform: uppercase; letter-spacing: 2px;">Budget Summary</p>
            <table width="100%">
              <tr>
                
                <td style="padding-bottom: 12px; font-size: 12px; color: #c9a8a8;">Transport Cost</td>
                <td style="padding-bottom: 12px; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">KES ${emailData.twowaytransportcost}</td>
              </tr>
              <tr>
                <td style="padding-bottom: 12px; font-size: 12px; color: #c9a8a8;">Other Costs</td>
                <td style="padding-bottom: 12px; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">KES ${emailData.othercosts}</td>
              </tr>
              <tr>
                <td style="padding-bottom: 12px; font-size: 12px; color: #c9a8a8;">Per Diem Entitlement</td>
                <td style="padding-bottom: 12px; font-size: 12px; color: #ffffff; text-align: right; font-weight: 600;">KES ${emailData.perdiempolicy}</td>
              </tr>
              <tr>
                <td colspan="2" style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 12px;">
                  <table width="100%">
                    <tr>
                      <td style="font-size: 14px; font-weight: 700; color: #f2d7d5;">Total Cost</td>
                      <td style="font-size: 20px; font-weight: 700; color: #ffffff; text-align: right;">KES ${emailData.estimatedcost}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </div>

          <p style="font-size: 11px; font-weight: 700; color: #a31d1d; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 12px;">Approval Workflow</p>
          <div style="border-radius: 16px; border: 1px solid #f0e6e6; overflow: hidden;">
             ${statusCard("Head of Department", emailData.hodapprovalstatus, emailData.hodapprover, emailData.hodemail, emailData.hodcomments, emailData.hoddecidedat)}
             ${statusCard("Human Resources", emailData.hrapprovalstatus, emailData.hrapprover, emailData.hremail, emailData.hrcomments, emailData.hrdecidedat)}
             ${emailData.approvaltier === "Tier 3" ? statusCard("Executive Director", emailData.directorapprovalstatus, emailData.directorapprover, emailData.directoremail, emailData.directorcomments, emailData.directordecidedat, true) : ""}
          </div>

          ${getAmendmentHistoryEmailHtml(emailData.amendments)}

          ${getPushbackHistoryEmailHtml(emailData.pushbacks)}

          <div style="margin-top: 32px; text-align: center;">
            <div style="${buttonStyle}">
              <a href="${config.appBaseUrl}/travelapproval/${requestId}${reviewLink}" style="background-color: #a31d1d; color: #ffffff; padding: 14px 36px; text-decoration: none; border-radius: 12px; font-weight: 700; font-size: 13px; display: inline-block;">Review Requisition</a>
            </div>
            <div style="${pdfButtonStyle} width: 100%;">
              <a href="${config.appBaseUrl}/dashboard/travelpdf/${requestId}" style="color: #a31d1d; font-size: 12px; font-weight: 600; text-decoration: underline; display: inline-block; margin-top: 12px;">Download PDF Summary</a>
            </div>
          </div>

        </div>

        
        <div style="background-color: #ffffff; padding: 20px; text-align: center; border-top: 1px solid #f2eaea;">
          <p style="margin: 0; font-size: 10px; color: #8c7474; letter-spacing: 1px;">&copy; ${new Date().getFullYear()} Hotpoint Appliances Ltd. | Travel Requisition</p>
        </div>
      </div>
    </div>
  `;

  return emailHtml;
}

/** * HELPER: MODERN CLEAN ROW
 */
function modernRow(label: string, value: string) {
  return `
    <tr>
      <td style="padding: 10px 0; font-size: 12px; color: #5a3a3a; width: 35%; border-bottom: 1px solid #f7f0f0;">${label}</td>
      <td style="padding: 10px 0; font-size: 13px; color: #1a0f0f; font-weight: 500; border-bottom: 1px solid #f7f0f0;">${escapeHtml(String(value || "—"))}</td>
    </tr>`;
}

/**
 * HELPER: STATUS CARD (INTEGRATED)
 */
function statusCard(
  title: string,
  status: string,
  name: string,
  email: string,
  comments: string,
  decidedAt: string | null,
  isLast = false,
) {
  const lower = (status || "").toLowerCase();

  let color = "#856404";
  let bg = "#fff3cd";
  let border = "1px solid #856404"; // Pending
  if (lower.includes("approved")) {
    color = "#155724";
    bg = "#d4edda";
    border = "1px solid #155724";
  }
  if (lower.includes("declined")) {
    color = "#721c24";
    bg = "#f8d7da";
    border = "1px solid #721c24";
  }

  return `
    <div style="padding: 16px; border-bottom: ${isLast ? "none" : "1px solid #f0e6e6"}; background-color: #ffffff;">
      <table width="100%">
        <tr>
          <td>
            <p style="margin: 0; font-size: 10px; font-weight: 800; color: #5a3a3a; text-transform: uppercase;">${title}</p>
            <p style="margin: 2px 0 0; font-size: 13px; color: #1a0f0f; font-weight: 600;">${escapeHtml(name || "Awaiting Assignment")}</p>
            <p style="margin: 2px 0 0; font-size: 13px; color: #1a0f0f; font-weight: 600;">${escapeHtml(email || "Awaiting Assignment")}</p>
          </td>
          <td style="text-align: right; vertical-align: top;">
           
            <span style="padding: 4px 10px; border-radius: 8px; font-size: 10px; font-weight: 800; color: ${color}; background-color: ${bg}; border: ${border}; text-transform: uppercase;">${status || "Pending"}</span>
            ${decisionDateHtml(status, decidedAt, "right")}
          </td>
        </tr>
      </table>
      ${comments ? `<p style="margin: 8px 0 0; font-size: 12px; color: #5a3a3a; font-style: italic; background-color: #ffffff; padding: 8px; border-radius: 8px; border: 1px dashed #eee;">"${escapeHtml(comments)}"</p>` : ""}
    </div>
  `;
}

// HELPER - AMENDMENT HISTORY (reason and field values are free text, so escaped)
function getAmendmentHistoryEmailHtml(
  amendments: TravelAmendmentValues[] = [],
): string {
  if (amendments.length === 0) return "";

  const entriesHtml = amendments
    .map((amendment) => {
      const fieldsHtml = sortTravelAmendmentFields(amendment.fields)
        .map(
          (field) => `
          <tr>
            <td style="padding: 4px 8px 4px 0; font-size: 12px; color: #7c5a5a; vertical-align: top;">${escapeHtml(travelAmendmentFieldLabel(field.fieldKey))}</td>
            <td style="padding: 4px 0; font-size: 12px; color: #a18080; text-decoration: line-through; vertical-align: top; white-space: pre-line;">${escapeHtml(formatTravelAmendmentValue(field.fieldKey, field.previousValue))}</td>
            <td style="padding: 4px 0 4px 8px; font-size: 12px; color: #1a0f0f; font-weight: 700; vertical-align: top; white-space: pre-line;">${escapeHtml(formatTravelAmendmentValue(field.fieldKey, field.newValue))}</td>
          </tr>`,
        )
        .join("");

      const tierChange =
        amendment.previousapprovaltier !== amendment.newapprovaltier
          ? `<p style="margin: 6px 0 0; font-size: 12px; color: #5a3a3a;"><strong>Approval tier:</strong> ${escapeHtml(amendment.previousapprovaltier)} &rarr; ${escapeHtml(amendment.newapprovaltier)}</p>`
          : "";

      return `
      <div style="padding: 14px 16px; border-bottom: 1px solid #f5e6c8; background-color: #fffbeb;">
        <p style="margin: 0; font-size: 12px; font-weight: 700; color: #1a0f0f;">Amendment #${amendment.amendmentnumber}</p>
        <p style="margin: 2px 0 0; font-size: 11px; color: #8c7474;">${escapeHtml(amendment.amendedbyname)} &middot; ${dateFormatter(amendment.createdat)}</p>
        <p style="margin: 8px 0 0; font-size: 12px; color: #5a3a3a;"><strong>Reason:</strong> ${escapeHtml(amendment.amendmentreason)}</p>
        ${tierChange}
        <table width="100%" style="margin-top: 8px; border-collapse: collapse;">${fieldsHtml}</table>
      </div>
    `;
    })
    .join("");

  return `
    <p style="font-size: 11px; font-weight: 700; color: #a31d1d; text-transform: uppercase; letter-spacing: 1.5px; margin: 24px 0 12px;">Amendment History</p>
    <div style="border-radius: 16px; border: 1px solid #f5e6c8; overflow: hidden;">
      ${entriesHtml}
    </div>
  `;
}

// HELPER - HR PUSH-BACK HISTORY (reason/comments are free text, so escaped)
function getPushbackHistoryEmailHtml(
  pushbacks: TravelPushbackValues[] = [],
): string {
  if (pushbacks.length === 0) return "";

  const entriesHtml = pushbacks
    .map(
      (pushback) => `
      <div style="padding: 14px 16px; border-bottom: 1px solid #f5e6c8; background-color: #fffbeb;">
        <p style="margin: 0; font-size: 12px; font-weight: 700; color: #1a0f0f;">
          Push-back #${pushback.pushbacknumber}: ${pushback.previousstatus.toUpperCase()} &rarr; ${pushback.newstatus.toUpperCase()}
        </p>
        <p style="margin: 2px 0 0; font-size: 11px; color: #8c7474;">${escapeHtml(pushback.pushedbyname)} &middot; ${dateFormatter(pushback.createdat)}</p>
        <p style="margin: 8px 0 0; font-size: 12px; color: #5a3a3a;"><strong>Reason:</strong> ${escapeHtml(pushback.pushbackreason)}</p>
        <p style="margin: 4px 0 0; font-size: 12px; color: #5a3a3a;"><strong>Previous comments:</strong> ${escapeHtml(pushback.previouscomments || "No comments")}</p>
        <p style="margin: 4px 0 0; font-size: 12px; color: #5a3a3a;"><strong>New comments:</strong> ${escapeHtml(pushback.newcomments || "No comments")}</p>
      </div>
    `,
    )
    .join("");

  return `
    <p style="font-size: 11px; font-weight: 700; color: #a31d1d; text-transform: uppercase; letter-spacing: 1.5px; margin: 24px 0 12px;">HR Push-back History</p>
    <div style="border-radius: 16px; border: 1px solid #f5e6c8; overflow: hidden;">
      ${entriesHtml}
    </div>
  `;
}

// HELPER - ENGINEERING JOBS FIELD
function getEngineeringJobsEmailHtml(
  engineeringJobs: { title: string; amount: number }[],
  totalEngineeringCost: number,
): string {
  // If the array is empty or undefined, return an empty string so nothing renders
  if (!engineeringJobs || engineeringJobs.length === 0) {
    return "";
  }

  // Generate the HTML for each job row
  const rowsHtml = engineeringJobs
    .map(
      (job) => `
      <tr>
        <td style="padding-bottom: 12px; font-size: 12px; color: #7c5a5a;">${escapeHtml(job.title)}</td>
        <td style="padding-bottom: 12px; font-size: 12px; color: #1e1b1b; text-align: right; font-weight: 600;">KES ${Number(job.amount).toLocaleString()}</td>
      </tr>
    `,
    )
    .join("");

  // Wrap the rows in the main white container and append the subtotal footer
  return `
    <div style="background-color: #ffffff; border-radius: 20px; padding: 24px; margin-bottom: 24px; border: 1px solid rgba(163,29,29,0.2);">
      <p style="margin: 0 0 16px; font-size: 10px; font-weight: 800; color: #a31d1d; text-transform: uppercase; letter-spacing: 2px;">Engineering Job Allocations</p>
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        ${rowsHtml}
        <tr>
          <td colspan="2" style="border-top: 1px solid rgba(163,29,29,0.2); padding-top: 12px;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="font-size: 14px; font-weight: 700; color: #a31d1d;">Allocations Subtotal</td>
                <td style="font-size: 16px; font-weight: 700; color: #1e1b1b; text-align: right;">KES ${Number(totalEngineeringCost).toLocaleString()}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;
}
