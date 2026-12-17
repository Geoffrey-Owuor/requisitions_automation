import "server-only";
// Served by app/api/dashboard/tables/[type]/route.ts rather than as a server
// action — see that route for why.
import { query } from "@/lib/db";
import { decidedAtSql } from "@/lib/approvalDecisionSql";
import { getSession } from "@/lib/session";
import { hodHistoryScopeSql, hodPendingScopeSql } from "@/lib/hodAssignment";
import {
  PaginatedResult,
  emptyPaginatedResult,
  toPaginatedResult,
  toSafeOffsetLimit,
} from "@/lib/pagination";
import { QueryResultRow } from "pg";
import { employeeStageReachedSql } from "@/lib/employeeApprovalOrder";

export interface EmployeeRequisitionDataProps {
  dataFlag:
    | "userData"
    | "hodPending"
    | "retailDirectorPending"
    | "directorPending"
    | "hrPending"
    | "history";
  page?: number;
  pageSize?: number;
  searchTerm?: string;
}

// Membership check for the array-gated stages — Retail Director/Director/HR
// have no "assigned to me" column, so every member of the stage's array
// table sees the same rows once the prior stage has approved.
const MEMBERSHIP_QUERIES: Partial<
  Record<EmployeeRequisitionDataProps["dataFlag"], string>
> = {
  retailDirectorPending:
    "SELECT 1 FROM retail_director_array WHERE retail_director_email = $1 LIMIT 1",
  directorPending:
    "SELECT 1 FROM director_array WHERE director_email = $1 LIMIT 1",
  hrPending:
    "SELECT 1 FROM hr_array WHERE hr_email = $1 AND 'employee' = ANY(hr_forms) LIMIT 1",
};

// Also used by the analytics Records view (lib/analytics/records/employee.ts).
export const EMPLOYEE_SEARCHABLE_COLUMNS = [
  "e.employee_department",
  "e.submitter_name",
  "e.employee_hod_approval_status",
  "e.employee_retail_director_approval_status",
  "e.employee_director_approval_status",
  "e.employee_hr_approval_status",
];

// What a table row (and its details modal) needs, as `e` with its positions
// rolled up as `agg`; shared with the analytics Records view
export const EMPLOYEE_TABLE_COLUMNS = `e.request_id, e.request_created_at, e.submitter_email, e.submitter_name,
        e.employee_department,
        e.employee_hod_approval_status, e.employee_hod_approver,
        e.employee_retail_director_approval_status, e.employee_retail_director_approver,
        e.employee_director_approval_status, e.employee_director_approver,
        e.employee_hr_approval_status, e.employee_hr_approver,
        ${decidedAtSql("e.employee_hod_approval_date")} AS employee_hod_decided_at,
        ${decidedAtSql("e.employee_retail_director_approval_date")} AS employee_retail_director_decided_at,
        ${decidedAtSql("e.employee_director_approval_date")} AS employee_director_decided_at,
        ${decidedAtSql("e.employee_hr_approval_date")} AS employee_hr_decided_at,
        e.hr_before_director, e.amendment_count, e.last_amended_at,
        e.imported_at IS NOT NULL AS imported, e.legacy_reference,
        agg.total_positions, agg.total_headcount`;

export const EMPLOYEE_TABLE_FROM = `employee_requisitions e
        LEFT JOIN LATERAL (
          SELECT COUNT(*) AS total_positions, SUM(number_required) AS total_headcount
          FROM employee_requisition_positions p WHERE p.request_id = e.request_id
        ) agg ON TRUE`;

// A position of `e` whose title matches the search pattern parameter
export const employeePositionSearchSql = (param: string) => `EXISTS (
        SELECT 1 FROM employee_requisition_positions p
        WHERE p.request_id = e.request_id AND p.position_title ILIKE ${param}
      )`;

export const getEmployeeRequisitionData = async ({
  dataFlag,
  page = 1,
  pageSize = 6,
  searchTerm,
}: EmployeeRequisitionDataProps): Promise<PaginatedResult<QueryResultRow>> => {
  const user = await getSession();
  if (!user) return emptyPaginatedResult(page, pageSize);

  const membershipQuery = MEMBERSHIP_QUERIES[dataFlag];
  if (membershipQuery) {
    const membership = await query(membershipQuery, [user.email]);
    if (membership.length === 0) return emptyPaginatedResult(page, pageSize);
  }

  // History unions every stage this user is involved in, so it needs all
  // three array memberships rather than just one.
  let isRetailDirector = false;
  let isDirector = false;
  let isHr = false;
  if (dataFlag === "history") {
    const [retailDirector, director, hr] = await Promise.all([
      query(MEMBERSHIP_QUERIES.retailDirectorPending!, [user.email]),
      query(MEMBERSHIP_QUERIES.directorPending!, [user.email]),
      query(MEMBERSHIP_QUERIES.hrPending!, [user.email]),
    ]);
    isRetailDirector = retailDirector.length > 0;
    isDirector = director.length > 0;
    isHr = hr.length > 0;
  }

  const baseParams: (string | number)[] = [];
  const conditions: string[] = [];

  switch (dataFlag) {
    case "userData":
      conditions.push(`e.submitter_email = $${baseParams.length + 1}`);
      baseParams.push(user.email);
      break;
    case "hodPending":
      // Assigned to me, or to a HOD I'm an alternate for
      conditions.push(
        `${hodPendingScopeSql("e.employee_hod_email", "e.submitter_email", `$${baseParams.length + 1}`)} AND e.employee_hod_approval_status = $${baseParams.length + 2}`,
      );
      baseParams.push(user.email, "pending");
      break;
    // Each array stage's queue: the requisition has reached that stage (on
    // its own stage order, lib/employeeApprovalOrder.ts) and it's pending
    case "retailDirectorPending":
      conditions.push(
        `${employeeStageReachedSql("e", "retail_director")} AND e.employee_retail_director_approval_status = 'pending'`,
      );
      break;
    case "directorPending":
      conditions.push(
        `${employeeStageReachedSql("e", "director")} AND e.employee_director_approval_status = 'pending'`,
      );
      break;
    case "hrPending":
      conditions.push(
        `${employeeStageReachedSql("e", "hr")} AND e.employee_hr_approval_status = 'pending'`,
      );
      break;
    case "history": {
      // Their own HOD rows, plus every request that has reached (or been
      // auto-approved past) each array stage they belong to. Retail Director
      // only ever applies to retail requests (status is 'N/A' otherwise).
      // HOD rows: assigned to me, or acted on by me as an alternate HOD
      const scopes = [
        hodHistoryScopeSql(
          "e.employee_hod_email",
          "e.employee_hod_actioned_by_email",
          `$${baseParams.length + 1}`,
        ),
      ];
      baseParams.push(user.email);
      if (isRetailDirector) {
        scopes.push(
          `(${employeeStageReachedSql("e", "retail_director")} AND e.employee_retail_director_approval_status <> 'N/A')`,
        );
      }
      if (isDirector) {
        scopes.push(`(${employeeStageReachedSql("e", "director")})`);
      }
      if (isHr) {
        scopes.push(`(${employeeStageReachedSql("e", "hr")})`);
      }
      conditions.push(`(${scopes.join(" OR ")})`);
      break;
    }
  }

  if (searchTerm?.trim()) {
    const term = `%${searchTerm.trim()}%`;
    const searchClause = EMPLOYEE_SEARCHABLE_COLUMNS.map(
      (col) => `${col}::text ILIKE $${baseParams.length + 1}`,
    ).join(" OR ");
    conditions.push(
      `(${searchClause} OR ${employeePositionSearchSql(`$${baseParams.length + 1}`)})`,
    );
    baseParams.push(term);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const { limit, offset } = toSafeOffsetLimit({ page, pageSize });

  // One row per requisition — position-level headcount is rolled up via a
  // lateral aggregate so COUNT(*) OVER() pagination reflects requisitions,
  // not positions.
  const baseQuery = `
    SELECT ${EMPLOYEE_TABLE_COLUMNS},
        COUNT(*) OVER() AS total_count
        FROM ${EMPLOYEE_TABLE_FROM}
        ${whereClause}
        ORDER BY e.request_created_at DESC
        LIMIT $${baseParams.length + 1} OFFSET $${baseParams.length + 2}
    `;

  try {
    const result = await query(baseQuery, [...baseParams, limit, offset]);
    return toPaginatedResult(result, page, pageSize);
  } catch (error) {
    console.error(
      "Error while trying to fetch employee requisition data:",
      error,
    );
    return emptyPaginatedResult(page, pageSize);
  }
};
