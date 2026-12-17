import { Metadata } from "next";
import ApproverShell from "@/components/Approvers/ApproverShell";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/uuid";
import TravelApprovalModal from "@/components/Approvers/TravelApprovers/TravelApprovalModal";
import { PreviousApproval } from "@/components/Approvers/PreviousApprovalsSection";
import { decidedAtSql } from "@/lib/approvalDecisionSql";
import AlreadyProcessed from "@/components/Approvers/TravelApprovers/AlreadyProcessed";
import InvalidToken from "@/components/Approvers/TravelApprovers/InvalidToken";
import NotFoundRequest from "@/components/Approvers/TravelApprovers/NotFoundRequest";
import NotAssignedHod from "@/components/Approvers/NotAssignedHod";
import StageNotReached from "@/components/Approvers/StageNotReached";
import { getHodPageAccess } from "@/lib/hodAssignment";
import PushbackUnavailable from "@/components/Approvers/TravelApprovers/PushbackUnavailable";
import { isValidTravelStage, TRAVEL_STAGE_LABELS } from "@/public/assets";
import {
  getTravelPushbackBlocker,
  PUSHBACK_WINDOW_SQL,
  TravelPushbackValues,
  travelPushbacksQuery,
} from "@/lib/travelPushback";
import {
  TravelAmendmentValues,
  travelAmendmentsQuery,
} from "@/lib/travelAmendment";

type ApprovalPageProps = {
  params: Promise<{ uuid: string }>;
  searchParams: Promise<{ token: string; stage: string; mode?: string }>;
};

// Generating page metadata
export const generateMetadata = async ({
  searchParams,
}: ApprovalPageProps): Promise<Metadata> => {
  const { stage } = await searchParams;

  // Validate stage early
  if (!isValidTravelStage(stage)) {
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
  const { token, stage, mode } = await searchParams;

  // First fallback - one of our props is missing, or an id is malformed: both
  // are uuid columns, and Postgres throws on a malformed uuid rather than
  // matching nothing. A malformed token gets the same screen as an unknown one.
  if (!isUuid(uuid) || !token || !isValidTravelStage(stage))
    return <NotFoundRequest />;
  if (!isUuid(token)) return <InvalidToken />;

  // Push-back mode (HR reversing its own recorded decision) only exists on
  // the HR stage. It only changes what this page shows - the rules are
  // enforced by PushbackTravelHrDecision.
  const isPushback = mode === "pushback";
  if (isPushback && stage !== "hr") return <NotFoundRequest />;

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

  if (stage === "hr" && !validApprover[0].hr_forms.includes("travel")) {
    return <InvalidToken />;
  }

  const approverDetails = validApprover[0];

  // HOD stage: only the assigned HOD or one of their alternates may review
  // this requisition - checked before any of its details are loaded.
  if (stage === "hod") {
    const hodAccess = await getHodPageAccess(
      "travel_requisitions",
      "travel_hod_email",
      uuid,
      approverDetails.email,
    );
    if (hodAccess.status === "not_found") return <NotFoundRequest />;
    if (hodAccess.status === "denied")
      return <NotAssignedHod message={hodAccess.message} />;
  }

  // Token is valid - lets query the database for the travel data
  const baseQuery = `
      SELECT
        travel_${stage}_approval_status AS approval_status,
        travel_${stage}_approver AS approver_name,
        request_created_at, employee_name, employee_department, 
        employee_designation, travel_destination, travel_departure_date, 
        travel_return_date, travel_category, travel_business_justification, 
        travel_mode, travel_transport_cost, travel_other_costs, 
        travel_per_diem, travel_total_cost, travel_cost_center, 
        travel_within_budget, travel_approval_tier,
        engineering_jobs,
        travel_hod_approver, travel_hod_approval_status, travel_hod_comments,
        travel_hr_approver, travel_hr_approval_status, travel_hr_comments,
        ${decidedAtSql("travel_hod_approval_date")} AS travel_hod_decided_at,
        ${decidedAtSql("travel_hr_approval_date")} AS travel_hr_decided_at,
        travel_hr_pushback_count, amendment_count,
        ${PUSHBACK_WINDOW_SQL} AS within_pushback_window
        FROM travel_requisitions
        WHERE request_id = $1
      `;

  const [result, pushbacks, amendments] = await Promise.all([
    query(baseQuery, [uuid]),
    query<TravelPushbackValues>(travelPushbacksQuery, [uuid]),
    query<TravelAmendmentValues>(travelAmendmentsQuery, [uuid]),
  ]);

  // Entered request uuid could not be found in our database
  if (result.length === 0) return <NotFoundRequest />;

  const requestData = result[0];

  // Director is only part of the chain for Tier 3 - a director-stage link
  // for a lower tier is not a valid request, regardless of token validity.
  if (stage === "director" && requestData.travel_approval_tier !== "Tier 3")
    return <NotFoundRequest />;

  // Check if request is already processed
  const approvalStatus = requestData.approval_status;
  const approverName = requestData.approver_name;

  // A token works on any requisition, so a hand-made link could open a stage
  // before the earlier ones have approved: HR needs the HOD, and the Tier 3
  // Director needs the HOD and HR. An already-processed stage was reached,
  // and a push-back only acts on a decision HR has already made.
  const reachedStage =
    stage === "hod" ||
    (requestData.travel_hod_approval_status === "approved" &&
      (stage === "hr" || requestData.travel_hr_approval_status === "approved"));
  if (
    !isPushback &&
    (approvalStatus === "pending" || approvalStatus === "N/A") &&
    !reachedStage
  )
    return <StageNotReached stageLabel={TRAVEL_STAGE_LABELS[stage]} />;

  if (isPushback) {
    const blocker = getTravelPushbackBlocker({
      hrStatus: approvalStatus,
      approvalTier: requestData.travel_approval_tier,
      pushbackCount: requestData.travel_hr_pushback_count,
      withinWindow: requestData.within_pushback_window,
    });
    if (blocker) return <PushbackUnavailable reason={blocker} />;
  } else if (approvalStatus !== "pending" && approvalStatus !== "N/A")
    return (
      <AlreadyProcessed processedBy={approverName} status={approvalStatus} />
    );

  // Our current approver
  const currentApprover = approverDetails.name;

  // Director only sits in the chain for Tier 3 requisitions, after HOD and
  // HR. Tier 1/2 requisitions finalize at HR, so HOD is the only stage that
  // can precede it there.
  const previousApprovals: PreviousApproval[] = [];
  if (stage === "hr" || stage === "director") {
    previousApprovals.push({
      label: TRAVEL_STAGE_LABELS.hod,
      approverName: requestData.travel_hod_approver,
      status: requestData.travel_hod_approval_status,
      comments: requestData.travel_hod_comments,
      decidedAt: requestData.travel_hod_decided_at,
    });
  }
  if (stage === "director") {
    previousApprovals.push({
      label: TRAVEL_STAGE_LABELS.hr,
      approverName: requestData.travel_hr_approver,
      status: requestData.travel_hr_approval_status,
      comments: requestData.travel_hr_comments,
      decidedAt: requestData.travel_hr_decided_at,
    });
  }

  return (
    <TravelApprovalModal
      uuid={uuid}
      stage={stage}
      token={token}
      approverName={currentApprover}
      employeeName={requestData.employee_name}
      employeeDepartment={requestData.employee_department}
      employeeDesignation={requestData.employee_designation}
      travelDestination={requestData.travel_destination}
      travelDepartureDate={requestData.travel_departure_date}
      travelReturnDate={requestData.travel_return_date}
      travelCategory={requestData.travel_category}
      travelBusinessJustification={requestData.travel_business_justification}
      travelMode={requestData.travel_mode}
      travelTransportCost={requestData.travel_transport_cost}
      travelOtherCosts={requestData.travel_other_costs}
      travelPerDiem={requestData.travel_per_diem}
      travelTotalCost={requestData.travel_total_cost}
      travelCostCenter={requestData.travel_cost_center}
      travelWithinBudget={requestData.travel_within_budget}
      travelApprovalTier={requestData.travel_approval_tier}
      requestCreatedAt={requestData.request_created_at}
      engineeringJobs={requestData.engineering_jobs}
      previousApprovals={previousApprovals}
      pushbacks={pushbacks}
      amendments={amendments}
      amendmentCount={Number(requestData.amendment_count)}
      pushback={
        isPushback
          ? {
              token,
              currentStatus: approvalStatus,
              currentApprover: requestData.travel_hr_approver,
              currentComments: requestData.travel_hr_comments,
              pushbackCount: Number(requestData.travel_hr_pushback_count),
            }
          : undefined
      }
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
