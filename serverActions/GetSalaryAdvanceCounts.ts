"use server";
import { query } from "@/lib/db";
import { getHrAdvanceSession } from "@/lib/salaryAdvanceAccess";

export interface SalaryAdvanceCounts {
  total: number;
  pending: number;
  approved: number;
  declined: number;
  oneoff: number;
  continuous: number;
  // What the next scheduled export sends: rows never exported (unexported)
  // plus active continuous requests already exported, which every export
  // repeats as a standing deduction reminder (standing). The two never
  // overlap, so they add up to nextExport.
  nextExport: number;
  unexported: number;
  standing: number;
  altered: number;
  increasePending: number;
}

const EMPTY_COUNTS: SalaryAdvanceCounts = {
  total: 0,
  pending: 0,
  approved: 0,
  declined: 0,
  oneoff: 0,
  continuous: 0,
  nextExport: 0,
  unexported: 0,
  standing: 0,
  altered: 0,
  increasePending: 0,
};

export async function GetSalaryAdvanceCounts(): Promise<SalaryAdvanceCounts> {
  const user = await getHrAdvanceSession();
  if (!user) return EMPTY_COUNTS;
  // Use conditional aggregation to get all counts in a single efficient query
  const sqlQuery = `
   SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE LOWER(approval_status) = 'pending') as pending,
        COUNT(*) FILTER (WHERE LOWER(approval_status) = 'approved') as approved,
        COUNT(*) FILTER (WHERE LOWER(approval_status) = 'declined') as declined,
        COUNT(*) FILTER (WHERE LOWER(request_type) = 'oneoff') as oneoff,
        COUNT(*) FILTER (WHERE LOWER(request_type) = 'continuous') as continuous,
        COUNT(*) FILTER (
          WHERE (exported = false AND hr_reviewed_at IS NULL)
             OR (LOWER(request_type) = 'continuous' AND LOWER(approval_status) != 'declined'
                 AND ended_at IS NULL)
        ) as next_export,
        COUNT(*) FILTER (
          WHERE exported = false AND hr_reviewed_at IS NULL
        ) as unexported,
        COUNT(*) FILTER (
          WHERE NOT (exported = false AND hr_reviewed_at IS NULL)
            AND LOWER(request_type) = 'continuous' AND LOWER(approval_status) != 'declined'
            AND ended_at IS NULL
        ) as standing,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM salary_advance_alterations p
            WHERE p.request_id = salary_advances.request_id AND p.status = 'pending'
          )
        ) as increase_pending,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM salary_advance_alterations a
            WHERE a.request_id = salary_advances.request_id
          )
        ) as altered
    FROM salary_advances;
  `;

  try {
    const result = await query(sqlQuery);
    const row = result[0];

    // Ensure we parse the string counts returned by Postgres into numbers
    return {
      total: Number(row.total) || 0,
      pending: Number(row.pending) || 0,
      approved: Number(row.approved) || 0,
      declined: Number(row.declined) || 0,
      oneoff: Number(row.oneoff) || 0,
      continuous: Number(row.continuous) || 0,
      nextExport: Number(row.next_export) || 0,
      unexported: Number(row.unexported) || 0,
      standing: Number(row.standing) || 0,
      altered: Number(row.altered) || 0,
      increasePending: Number(row.increase_pending) || 0,
    };
  } catch (error) {
    console.error("Error while fetching salary advance counts:", error);
    return EMPTY_COUNTS;
  }
}
