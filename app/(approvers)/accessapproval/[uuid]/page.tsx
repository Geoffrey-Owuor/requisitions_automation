import { Metadata } from "next";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/uuid";
import ApproverShell from "@/components/Approvers/ApproverShell";
import InvalidToken from "@/components/Approvers/TravelApprovers/InvalidToken";
import AlreadyProcessed from "@/components/Approvers/TravelApprovers/AlreadyProcessed";
import AccessApprovalModal, {
  AccessRequisitionData,
} from "@/components/Approvers/AccessApprovers/AccessApprovalModal";
import { PreviousApproval } from "@/components/Approvers/PreviousApprovalsSection";
import { decidedAtSql } from "@/lib/approvalDecisionSql";
import NotFoundRequest from "@/components/Approvers/TravelApprovers/NotFoundRequest";
import NotAssignedHod from "@/components/Approvers/NotAssignedHod";
import StageNotReached from "@/components/Approvers/StageNotReached";
import { getHodPageAccess } from "@/lib/hodAssignment";
import { isValidAccessStage, ACCESS_STAGE_LABELS } from "@/public/assets";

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
  if (!isValidAccessStage(stage)) {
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
  if (!isUuid(uuid) || !token || !isValidAccessStage(stage))
    return <NotFoundRequest />;
  if (!isUuid(token)) return <InvalidToken />;

  const validApprover = await query(
    `SELECT ${stage}_email AS email, 
     ${stage}_name AS name 
     FROM ${stage}_array WHERE ${stage}_uuid = $1`,
    [token],
  );

  if (validApprover.length === 0) return <InvalidToken />;

  const approverDetails = validApprover[0];

  // HOD stage: only the assigned HOD or one of their alternates may review
  // this requisition - checked before any of its details are loaded.
  if (stage === "hod") {
    const hodAccess = await getHodPageAccess(
      "access_requisitions",
      "hod_approver_email",
      uuid,
      approverDetails.email,
    );
    if (hodAccess.status === "not_found") return <NotFoundRequest />;
    if (hodAccess.status === "denied")
      return <NotAssignedHod message={hodAccess.message} />;
  }

  // Valid approval token - query the database for the IT requisition data
  const baseQuery = `
          SELECT
          request_created_at, submitter_email, submitter_name,
          employee_name, employee_department, employee_staff_number,
          employee_status, issuance_date, access_locations, access_requirements,
          terms_version, terms_accepted_at,
          ${stage}_approver_name AS approver_name,
          ${stage}_approver_status AS approval_status,
          hod_approver_name, hod_approver_status, hod_approver_comments,
          ${decidedAtSql("hod_approval_date")} AS hod_decided_at
          FROM access_requisitions WHERE request_id = $1
          `;

  const result = await query(baseQuery, [uuid]);

  // Entered request uuid could not be found in our database
  if (result.length === 0) return <NotFoundRequest />;

  const requestData = result[0];

  // Check if request is already processed
  const approvalStatus = requestData.approval_status;
  const approverName = requestData.approver_name;

  // A token works on any requisition, so a hand-made link could open the
  // Security stage before the HOD has approved - an already-processed
  // stage was reached
  if (
    stage === "security" &&
    approvalStatus === "pending" &&
    requestData.hod_approver_status !== "approved"
  )
    return <StageNotReached stageLabel={ACCESS_STAGE_LABELS.security} />;

  if (approvalStatus !== "pending")
    return (
      <AlreadyProcessed processedBy={approverName} status={approvalStatus} />
    );

  // Security is the second and final stage - HOD is the only stage that can
  // precede it.
  const previousApprovals: PreviousApproval[] =
    stage === "security"
      ? [
          {
            label: ACCESS_STAGE_LABELS.hod,
            approverName: requestData.hod_approver_name,
            status: requestData.hod_approver_status,
            comments: requestData.hod_approver_comments,
            decidedAt: requestData.hod_decided_at,
          },
        ]
      : [];

  // Build the single data object passed to the modal
  const modalData: AccessRequisitionData = {
    uuid,
    stage,
    approverName: approverDetails.name,
    token,
    requestCreatedAt: requestData.request_created_at,
    submitterName: requestData.submitter_name,
    submitterEmail: requestData.submitter_email,
    employeeName: requestData.employee_name,
    employeeDepartment: requestData.employee_department,
    employeeStaffNumber: requestData.employee_staff_number,
    employeeStatus: requestData.employee_status,
    issuanceDate: requestData.issuance_date,
    accessLocations: requestData.access_locations,
    accessRequirements: requestData.access_requirements,
    termsVersion: requestData.terms_version,
    termsAcceptedAt: requestData.terms_accepted_at,
    previousApprovals,
  };

  return <AccessApprovalModal data={modalData} />;
};

// Every outcome - the approval modal and each status screen - renders inside
// the session-chosen shell.
const page = (props: ApprovalPageProps) => (
  <ApproverShell>
    <ApprovalPageContent {...props} />
  </ApproverShell>
);

export default page;
