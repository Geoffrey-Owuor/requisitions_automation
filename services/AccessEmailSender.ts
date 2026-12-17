import { cache } from "react";
import { query } from "@/lib/db";
import { sendEmail } from "./EmailService";
import { AccessRequisitionTemplate } from "@/utils/templates/AccessRequisitionTemplate";
import { config } from "@/lib/config";
import { decidedAtSql } from "@/lib/approvalDecisionSql";

export interface AccessMailTemplateValues {
  datesubmitted: string;
  submittername: string;
  submitteremail: string;
  employeename: string;
  employeestaffnumber: string;
  employeestatus: string;
  employeedepartment: string;
  issuancedate: string;
  requirements: string;
  locations: string;
  hodapprover: string;
  hodapprovalstatus: string;
  hodcomments: string;
  securityapprover: string;
  securityapprovalstatus: string;
  securitycomments: string;
  // Each stage's decision time, Nairobi text (decidedAtSql); null until decided
  hoddecidedat: string | null;
  securitydecidedat: string | null;
  termsversion: number;
  termsacceptedat: string;
}

export const AccessDataQuery = `
   SELECT request_created_at AS datesubmitted,
   submitter_name AS submittername,
   submitter_email AS submitteremail,
   employee_name AS employeename,
   employee_staff_number AS employeestaffnumber,
   employee_status AS employeestatus,
   employee_department AS employeedepartment,
   issuance_date AS issuancedate,
   access_requirements AS requirements,
   access_locations AS locations,
   hod_approver_name AS hodapprover,
   hod_approver_status AS hodapprovalstatus,
   hod_approver_comments AS hodcomments,
   security_approver_name AS securityapprover,
   security_approver_status AS securityapprovalstatus,
   security_approver_comments AS securitycomments,
   ${decidedAtSql("hod_approval_date")} AS hoddecidedat,
   ${decidedAtSql("security_approval_date")} AS securitydecidedat,
   terms_version AS termsversion,
   terms_accepted_at AS termsacceptedat
   FROM access_requisitions WHERE request_id = $1
`;

export interface AccessDataProps {
  to: string | string[];
  requestId: string;
  message: string;
  title: string;
  role: string;
  reviewLink?: string;
  showPdfDownload?: boolean;
}

export const getAccessEmailData = cache(async (requestId: string) => {
  const result = await query<AccessMailTemplateValues>(AccessDataQuery, [
    requestId,
  ]);
  return result[0];
});

export async function AccessEmailSender({
  to,
  requestId,
  message,
  title,
  role,
  reviewLink,
  showPdfDownload = false,
}: AccessDataProps) {
  const emailData = await getAccessEmailData(requestId);

  const emailHtml = AccessRequisitionTemplate({
    requestId,
    title,
    message,
    role,
    emailData,
    reviewLink,
    showPdfDownload,
  });

  await sendEmail({
    from: config.email.senders.access,
    to,
    subject: title,
    html: emailHtml,
  });
}
