import { Metadata } from "next";
import ApproverShell from "@/components/Approvers/ApproverShell";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/uuid";
import CasualApprovalModal from "@/components/Approvers/CasualApprovers/CasualApprovalModal";
import { PreviousApproval } from "@/components/Approvers/PreviousApprovalsSection";
import { decidedAtSql } from "@/lib/approvalDecisionSql";
import {
  casualAmendmentsQuery,
  CasualAmendmentValues,
} from "@/services/CasualEmailSender";
import AlreadyProcessed from "@/components/Approvers/TravelApprovers/AlreadyProcessed";
import InvalidToken from "@/components/Approvers/TravelApprovers/InvalidToken";
import NotFoundRequest from "@/components/Approvers/TravelApprovers/NotFoundRequest";
import NotAssignedHod from "@/components/Approvers/NotAssignedHod";
import StageNotReached from "@/components/Approvers/StageNotReached";
import { getHodPageAccess } from "@/lib/hodAssignment";
import { isValidCasualStage, CASUAL_STAGE_LABELS } from "@/public/assets";

type ApprovalPageProps = {
  params: Promise<{ uuid: string }>;
  searchParams: Promise<{ token: string; stage: string }>;
};

// Generating page metadata
export const generateMetadata = async ({
  searchParams,
}: ApprovalPageProps): Promise<Metadata> => {
  const { stage } = await searchParams;

  // Validate stage early
  if (!isValidCasualStage(stage)) {
    return {
      title: "Review | Invalid Request",
      description: "Invalid or missing approval stage.",
    };
  }

  const upperCase = stage.toUpperCase(); // Safe to call: stage is typed as Stage here
  return {
    title: `Review | ${upperCase || "NO"} Stage`,
    description: `Review | ${upperCase || "NO"} Approval Stage`,
  };
};

const ApprovalPageContent = async ({
  params,
  searchParams,
}: ApprovalPageProps) => {
  const { uuid } = await params;
  const { token, stage } = await searchParams;

  // First fallback - one of our props is missing, or an id is malformed: both
  // are uuid columns, and Postgres throws on a malformed uuid rather than
  // matching nothing. A malformed token gets the same screen as an unknown one.
  if (!isUuid(uuid) || !token || !isValidCasualStage(stage))
    return <NotFoundRequest />;
  if (!isUuid(token)) return <InvalidToken />;

  // HR approvers are additionally scoped to the forms in their hr_forms
  // allow-list - an approver not permitted for this form is treated the
  // same as an invalid token, so their permissions aren't leaked.
  const validApprover = await query(
    stage === "hr"
      ? `SELECT hr_email AS email, hr_name AS name, hr_forms
         FROM hr_array WHERE hr_uuid = $1`
      : `SELECT ${stage}_email AS email,
       ${stage}_name AS name
       FROM ${stage}_array WHERE ${stage}_uuid = $1`,
    [token],
  );

  if (validApprover.length === 0) return <InvalidToken />;

  if (stage === "hr" && !validApprover[0].hr_forms.includes("casual")) {
    return <InvalidToken />;
  }

  const approverDetails = validApprover[0];

  // HOD stage: only the assigned HOD or one of their alternates may review
  // this requisition - checked before any of its details are loaded.
  if (stage === "hod") {
    const hodAccess = await getHodPageAccess(
      "casual_requisitions",
      "casual_hod_email",
      uuid,
      approverDetails.email,
    );
    if (hodAccess.status === "not_found") return <NotFoundRequest />;
    if (hodAccess.status === "denied")
      return <NotAssignedHod message={hodAccess.message} />;
  }

  // Token is valid - lets query the database for the casual requisition data
  const baseQuery = `
      SELECT
        casual_${stage}_approval_status AS approval_status,
        casual_${stage}_approver AS approver_name,
        request_created_at, submitter_name, submitter_email, employee_department,
        amendment_count,
        casual_hod_approver, casual_hod_approval_status, casual_hod_comments,
        ${decidedAtSql("casual_hod_approval_date")} AS casual_hod_decided_at
        FROM casual_requisitions
        WHERE request_id = $1
      `;

  const result = await query(baseQuery, [uuid]);

  // Entered request uuid could not be found in our database
  if (result.length === 0) return <NotFoundRequest />;

  const requestData = result[0];

  // A token works on any requisition, so a hand-made link could open the HR
  // stage before the HOD has approved - an already-processed stage was
  // reached. Checked before the sections are loaded.
  if (
    stage === "hr" &&
    requestData.approval_status === "pending" &&
    requestData.casual_hod_approval_status !== "approved"
  )
    return <StageNotReached stageLabel={CASUAL_STAGE_LABELS.hr} />;

  const [sectionsResult, amendmentsResult] = await Promise.all([
    query(
      `
      SELECT
        section_id, section_name, casual_justification, number_of_casuals,
        ppes_required, engagement_period_from, engagement_period_to,
        engagement_days, casual_rate_per_day, casual_total_amount
        FROM casual_requisition_sections
        WHERE request_id = $1
        ORDER BY section_name
      `,
      [uuid],
    ),
    query<CasualAmendmentValues>(casualAmendmentsQuery, [uuid]),
  ]);

  // Check if request is already processed
  const approvalStatus = requestData.approval_status;
  const approverName = requestData.approver_name;

  if (approvalStatus !== "pending")
    return (
      <AlreadyProcessed processedBy={approverName} status={approvalStatus} />
    );

  // Our current approver
  const currentApprover = approverDetails.name;

  // HR is the second and final stage - HOD is the only stage that can
  // precede it.
  const previousApprovals: PreviousApproval[] =
    stage === "hr"
      ? [
          {
            label: CASUAL_STAGE_LABELS.hod,
            approverName: requestData.casual_hod_approver,
            status: requestData.casual_hod_approval_status,
            comments: requestData.casual_hod_comments,
            decidedAt: requestData.casual_hod_decided_at,
          },
        ]
      : [];

  return (
    <CasualApprovalModal
      uuid={uuid}
      stage={stage}
      token={token}
      approverName={currentApprover}
      submitterName={requestData.submitter_name}
      submitterEmail={requestData.submitter_email}
      department={requestData.employee_department}
      requestCreatedAt={requestData.request_created_at}
      previousApprovals={previousApprovals}
      amendments={amendmentsResult}
      amendmentCount={requestData.amendment_count}
      sections={sectionsResult.map((section) => ({
        sectionId: section.section_id,
        sectionName: section.section_name,
        justification: section.casual_justification,
        numberOfCasuals: section.number_of_casuals,
        ppesRequired: section.ppes_required,
        periodFrom: section.engagement_period_from,
        periodTo: section.engagement_period_to,
        engagementDays: section.engagement_days,
        ratePerDay: section.casual_rate_per_day,
        totalAmount: section.casual_total_amount,
      }))}
    />
  );
};

// Every outcome - the approval modal and each status screen - renders inside
// the session-chosen shell.
const page = (props: ApprovalPageProps) => (
  <ApproverShell>
    <ApprovalPageContent {...props} />
  </ApproverShell>
);

export default page;
