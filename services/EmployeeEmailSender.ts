import { cache } from "react";
import { query } from "@/lib/db";
import { EmployeeRequisitionTemplate } from "@/utils/templates/EmployeeRequisitionTemplate";
import { sendEmail } from "./EmailService";
import { EmployeeAttachmentType } from "@/public/assets";
import {
  employeeAmendmentsQuery,
  EmployeeAmendmentValues,
} from "@/lib/employeeAmendment";
import { config } from "@/lib/config";
import { decidedAtSql } from "@/lib/approvalDecisionSql";

export interface EmployeeAttachmentValues {
  attachmentid: string;
  positionid: string;
  originalfilename: string;
  attachmenttype: EmployeeAttachmentType;
}

export interface EmployeePositionValues {
  positionid: string;
  positiontitle: string;
  numberrequired: number;
  replacementornew: string;
  jobgrade: string | null;
  jobgraderank: number | null;
  justification: string;
  reportingto: string;
  datefilled: string;
  attachments: EmployeeAttachmentValues[];
}

export interface EmployeeEmailDataValues {
  emailaddress: string;
  submittername: string;
  department: string;
  hodapprovalstatus: string;
  retaildirectorapprovalstatus: string;
  directorapprovalstatus: string;
  hrapprovalstatus: string;
  hodapprover: string;
  // Whoever acted on the HOD stage (the assigned HOD until then)
  hodemail: string;
  // The HOD selected at submission - never overwritten by an alternate
  assignedhodemail: string;
  hodcomments: string;
  retaildirectorapprover: string;
  retaildirectoremail: string;
  retaildirectorcomments: string;
  directorapprover: string;
  directoremail: string;
  directorcomments: string;
  hrapprover: string;
  hremail: string;
  hrcomments: string;
  // Each stage's decision time, Nairobi text (decidedAtSql); null until decided
  hoddecidedat: string | null;
  retaildirectordecidedat: string | null;
  directordecidedat: string | null;
  hrdecidedat: string | null;
  // HOD -> Retail Director -> HR -> CEO when true, else the original order
  // with HR last (lib/employeeApprovalOrder.ts)
  hrbeforedirector: boolean;
  amendmentcount: number;
  // Imported from before the app (migration 036) - no attachments
  imported: boolean;
  legacyreference: string | null;
  positions: EmployeePositionValues[];
  totalpositions: number;
  totalnumberrequired: number;
  amendments: EmployeeAmendmentValues[];
}

export const employeeDataQuery = `
     SELECT
       submitter_email AS emailaddress,
       submitter_name AS submittername,
       employee_department AS department,
       employee_hod_approval_status AS hodapprovalstatus,
       employee_retail_director_approval_status AS retaildirectorapprovalstatus,
       employee_director_approval_status AS directorapprovalstatus,
       employee_hr_approval_status AS hrapprovalstatus,
       employee_hod_approver AS hodapprover,
       COALESCE(employee_hod_actioned_by_email, employee_hod_email) AS hodemail,
       employee_hod_email AS assignedhodemail,
       employee_hod_comments AS hodcomments,
       employee_retail_director_approver AS retaildirectorapprover,
       employee_retail_director_email AS retaildirectoremail,
       employee_retail_director_comments AS retaildirectorcomments,
       employee_director_approver AS directorapprover,
       employee_director_email AS directoremail,
       employee_director_comments AS directorcomments,
       employee_hr_approver AS hrapprover,
       employee_hr_email AS hremail,
       employee_hr_comments AS hrcomments,
       ${decidedAtSql("employee_hod_approval_date")} AS hoddecidedat,
       ${decidedAtSql("employee_retail_director_approval_date")} AS retaildirectordecidedat,
       ${decidedAtSql("employee_director_approval_date")} AS directordecidedat,
       ${decidedAtSql("employee_hr_approval_date")} AS hrdecidedat,
       hr_before_director AS hrbeforedirector,
       amendment_count AS amendmentcount,
       imported_at IS NOT NULL AS imported,
       legacy_reference AS legacyreference
       FROM employee_requisitions WHERE request_id = $1
`;

export const employeePositionsQuery = `
     SELECT
       position_id AS positionid,
       position_title AS positiontitle,
       number_required AS numberrequired,
       position_replacement_or_new AS replacementornew,
       position_job_grade AS jobgrade,
       position_job_grade_rank AS jobgraderank,
       position_justification AS justification,
       position_reporting_to AS reportingto,
       date_position_filled AS datefilled
       FROM employee_requisition_positions WHERE request_id = $1 ORDER BY position_created_at, position_id
`;

export const employeeAttachmentsQuery = `
     SELECT
       attachment_id AS attachmentid,
       position_id AS positionid,
       original_filename AS originalfilename,
       attachment_type AS attachmenttype
       FROM employee_requisition_attachments WHERE request_id = $1 ORDER BY position_id, attachment_type
`;

export interface EmployeeEmailDataProps {
  to: string | string[];
  requestId: string;
  message: string;
  title: string;
  role: string;
  reviewLink?: string;
  showViewLink?: boolean;
}

type EmployeeHeaderRow = Omit<
  EmployeeEmailDataValues,
  "positions" | "totalpositions" | "totalnumberrequired" | "amendments"
>;

// Cached query — repeated calls with the same requestId hit the DB only once
export const getEmployeeEmailData = cache(async (requestId: string) => {
  const [headerResult, positions, attachments, amendments] = await Promise.all([
    query<EmployeeHeaderRow>(employeeDataQuery, [requestId]),
    query<Omit<EmployeePositionValues, "attachments">>(employeePositionsQuery, [
      requestId,
    ]),
    query<EmployeeAttachmentValues>(employeeAttachmentsQuery, [requestId]),
    query<EmployeeAmendmentValues>(employeeAmendmentsQuery, [requestId]),
  ]);

  const positionsWithAttachments: EmployeePositionValues[] = positions.map(
    (position) => ({
      ...position,
      attachments: attachments.filter(
        (attachment) => attachment.positionid === position.positionid,
      ),
    }),
  );

  const totalpositions = positionsWithAttachments.length;
  const totalnumberrequired = positionsWithAttachments.reduce(
    (sum, p) => sum + Number(p.numberrequired),
    0,
  );

  return {
    ...headerResult[0],
    positions: positionsWithAttachments,
    totalpositions,
    totalnumberrequired,
    amendments,
  } as EmployeeEmailDataValues;
});

export async function EmployeeEmailSender({
  to,
  requestId,
  message,
  title,
  role,
  reviewLink,
  showViewLink = false,
}: EmployeeEmailDataProps) {
  const emailData = await getEmployeeEmailData(requestId);

  const emailHtml = EmployeeRequisitionTemplate({
    requestId,
    message,
    title,
    role,
    emailData,
    reviewLink,
    showViewLink,
  });

  await sendEmail({
    from: config.email.senders.employee,
    to: to,
    subject: title,
    html: emailHtml,
  });
}
