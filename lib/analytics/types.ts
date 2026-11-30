import type { EmployeeStage } from "@/public/assets";

// What app/api/analytics/[type] returns for each dashboard. Client-safe.
// Every figure covers requisitions submitted in the filter's date range;
// "approved" means the requisition's final stage approved, "declined" that
// any stage declined, and "pending" everything still in its approval chain.

export type EmployeeAnalytics = {
  totals: {
    requisitions: number;
    headcountRequested: number;
    approvedRequisitions: number;
    approvedHeadcount: number;
    pendingRequisitions: number;
    pendingHeadcount: number;
    declinedRequisitions: number;
    // Calendar days from submission to the final decision (approval or
    // decline), averaged over decided requisitions; null when none are
    avgDaysToDecision: number | null;
  };
  // One entry per calendar month of the range (YYYY-MM), by submission month
  monthly: {
    month: string;
    requestedHeadcount: number;
    approvedHeadcount: number;
  }[];
  byDepartment: {
    department: string;
    approvedHeadcount: number;
    pendingHeadcount: number;
  }[];
  // Approved headcount
  replacementOrNew: { kind: string; headcount: number }[];
  // Approved headcount, highest grade (by rank at submission) last, then
  // positions without a grade (grade null)
  byGrade: { grade: string | null; rank: number | null; headcount: number }[];
  // Pending requisitions by the stage they wait on, in approval order
  pipeline: { stage: EmployeeStage; requisitions: number; headcount: number }[];
  // Declined requisitions by the stage that declined them
  declines: { stage: EmployeeStage; requisitions: number }[];
  recentApproved: {
    positionId: string;
    positionTitle: string;
    department: string;
    grade: string | null;
    rank: number | null;
    headcount: number;
    replacementOrNew: string;
    // Nairobi calendar date of the final approval (YYYY-MM-DD)
    approvedOn: string;
  }[];
};

// The "department at a glance" panel on the Employee approval page: the
// requisition's department over the last 12 months, leaving out the
// requisition under review. Only what the panel shows, since that page is
// reached by token, without a session.
export type EmployeeDepartmentOverview = {
  // First submission date covered (YYYY-MM-DD, Nairobi)
  from: string;
  totals: EmployeeAnalytics["totals"];
  byGrade: EmployeeAnalytics["byGrade"];
  replacementOrNew: EmployeeAnalytics["replacementOrNew"];
  recentApproved: EmployeeAnalytics["recentApproved"];
};

export type TravelStage = "hod" | "hr" | "director";

// Amounts are KES totals of the trips' travel_total_cost (or one of its
// parts), as currently stored — an amendment replaces the figures.
export type TravelAnalytics = {
  totals: {
    trips: number;
    requestedSpend: number;
    approvedTrips: number;
    approvedSpend: number;
    pendingTrips: number;
    pendingSpend: number;
    declinedTrips: number;
    // Average total cost of an approved trip; null when none are
    avgApprovedCost: number | null;
    // Approved trips the submitter marked as within budget
    approvedWithinBudget: number;
    // Calendar days from submission (or the latest amendment, which
    // restarts the chain) to the final decision; null when none are decided
    avgDaysToDecision: number | null;
    // HR decisions reversed, and trips amended at least once
    pushbacks: number;
    amendedTrips: number;
  };
  // Approved spend split into its parts
  approvedCostParts: { transport: number; perDiem: number; other: number };
  // One entry per calendar month of the range (YYYY-MM), by submission month
  monthly: { month: string; requestedSpend: number; approvedSpend: number }[];
  byDepartment: {
    department: string;
    approvedSpend: number;
    pendingSpend: number;
  }[];
  // Every trip in range, by approval tier
  byTier: {
    tier: string;
    trips: number;
    approvedTrips: number;
    approvedSpend: number;
  }[];
  // Approved trips
  byMode: { mode: string; trips: number }[];
  byCategory: { category: string; trips: number }[];
  topDestinations: { destination: string; trips: number; spend: number }[];
  // Pending trips by the stage they wait on, declined trips by the stage
  // that declined them, both in approval order
  pipeline: { stage: TravelStage; trips: number; spend: number }[];
  declines: { stage: TravelStage; trips: number }[];
  largestApproved: {
    requestId: string;
    employeeName: string;
    department: string;
    destination: string;
    // YYYY-MM-DD
    departureDate: string;
    tier: string;
    totalCost: number;
  }[];
};

export type CasualStage = "hod" | "hr";

// Amounts are the sections' stored totals (rate x days x casuals) as
// currently stored, without statutory costs — CasualBudget adds those.
export type CasualAnalytics = {
  totals: {
    requisitions: number;
    casualsRequested: number;
    requestedAmount: number;
    approvedRequisitions: number;
    approvedCasuals: number;
    // Casuals x engagement days of approved sections
    approvedCasualDays: number;
    approvedAmount: number;
    pendingRequisitions: number;
    pendingAmount: number;
    declinedRequisitions: number;
    // Approved amount per casual-day; null when nothing is approved
    avgDailyRate: number | null;
    // Calendar days from submission (or the latest amendment, which
    // restarts the chain) to the final decision; null when none are decided
    avgDaysToDecision: number | null;
    amendedRequisitions: number;
  };
  // One entry per calendar month of the range (YYYY-MM), by submission month
  monthly: { month: string; requestedAmount: number; approvedAmount: number }[];
  byDepartment: {
    department: string;
    approvedAmount: number;
    pendingAmount: number;
  }[];
  // Approved sections
  // By the area each section is in
  byArea: { area: string; casualDays: number; amount: number }[];
  byCategory: { category: string; casualDays: number; amount: number }[];
  topSections: {
    section: string;
    department: string;
    casualDays: number;
    amount: number;
  }[];
  pipeline: { stage: CasualStage; requisitions: number; amount: number }[];
  declines: { stage: CasualStage; requisitions: number }[];
};

// Casual budgets against spend for one financial year (April -> March), the
// way the casual form's budget estimate counts it (GetCasualBudgetEstimate):
// a section's amount plus casuals x the department's statutory cost, in the
// month its engagement starts. Departments' budget units are summed.
export type CasualBudget = {
  financialYear: string;
  // Years with budgets, plus the current one, newest first
  financialYears: string[];
  totals: {
    budget: number;
    // Spend recorded outside the app for the year
    baseline: number;
    approvedSpend: number;
    // Sections still awaiting approval, if all were approved
    pendingSpend: number;
  };
  // The year's 12 months (YYYY-MM), April first
  monthly: {
    month: string;
    budget: number;
    approvedSpend: number;
    pendingSpend: number;
  }[];
  byDepartment: {
    department: string;
    budget: number;
    // Approved spend plus the baseline
    spent: number;
    pendingSpend: number;
  }[];
};

export type ItStage = "hod" | "it";

// IT requests: HOD approves, then IT accepts or rejects. Accepted requests
// are marked completed later by the itrequisition-completion trigger.
export type ItAnalytics = {
  totals: {
    requests: number;
    newHires: number;
    replacements: number;
    acceptedRequests: number;
    pendingRequests: number;
    declinedRequests: number;
    // Accepted requests IT accepted on or before the joining date
    acceptedBeforeJoining: number;
    // Average days from submission to the joining date (the notice IT
    // gets); null when there are no requests
    avgNoticeDays: number | null;
    // Average days from submission to IT's decision; null when none
    avgDaysToItDecision: number | null;
    completed: number;
  };
  // One entry per calendar month of the range (YYYY-MM), by submission month
  monthly: { month: string; requested: number; accepted: number }[];
  byDepartment: {
    department: string;
    accepted: number;
    pending: number;
  }[];
  // Requirement items on accepted requests, most requested first
  requirementItems: { item: string; requests: number }[];
  // Accepted requests
  replacementOrNew: { kind: string; requests: number }[];
  pipeline: { stage: ItStage; requests: number }[];
  declines: { stage: ItStage; requests: number }[];
};

// Salary advances. A one-off request's amount is the advance itself, repaid
// over its installments; a continuous request's amount is a standing monthly
// deduction with no end date, so the two are never added together. HR's
// review is the only stage: "approved"/"declined" are its decision, and
// "pending" is everything HR hasn't reviewed yet.
export type AdvanceAnalytics = {
  totals: {
    requests: number;
    // Distinct staff numbers, and those with more than one request
    staff: number;
    repeatStaff: number;
    oneoffRequests: number;
    oneoffAmount: number;
    continuousRequests: number;
    continuousAmount: number;
    approvedRequests: number;
    approvedOneoffAmount: number;
    approvedContinuousRequests: number;
    // Standing monthly deductions of approved continuous requests
    approvedContinuousAmount: number;
    pendingRequests: number;
    pendingOneoffAmount: number;
    declinedRequests: number;
    // Average approved one-off advance; null when none are approved
    avgApprovedOneoff: number | null;
    // Calendar days from submission to HR's decision, over decided requests
    // that recorded when (hr_reviewed_at); null when none did
    avgDaysToReview: number | null;
  };
  // One entry per calendar month of the range (YYYY-MM), by submission month
  monthly: { month: string; requested: number; approved: number }[];
  // One-off amounts by the month repayment starts (YYYY-MM), approved and
  // awaiting HR, for requests submitted in the range
  byRepaymentMonth: {
    month: string;
    approvedAmount: number;
    pendingAmount: number;
  }[];
  byDepartment: { department: string; approved: number; pending: number }[];
  // Approved and pending requests
  byLocation: { location: string; requests: number }[];
  // Approved one-off requests by installments chosen, fewest first
  byInstallments: { installments: number; requests: number }[];
  // Approved one-off requests by amount band, smallest first
  byAmountBand: { band: string; requests: number; amount: number }[];
  // Self-service alterations recorded on requests in the range
  alterations: {
    kind: "switch_to_oneoff" | "reduce_installments";
    requests: number;
  }[];
};
