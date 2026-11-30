import "server-only";
import { query } from "@/lib/db";
import type { CasualBudgetUnit } from "@/lib/casualBudgetRules";

// A department has a budget in a unit for a financial year when it has any
// monthly budget or baseline in it then. Only then does a section's own unit
// (warehouse, bond) apply to that department's spend; otherwise it counts
// against the department budget ('default'). getBudgetUnitForSection
// (lib/casualConfig.ts) applies the same rule in JavaScript.

// The units `department` has a budget in for `financialYear`
export async function loadDepartmentBudgetUnits(
  department: string,
  financialYear: string,
): Promise<Set<CasualBudgetUnit>> {
  const rows = await query<{ unit: CasualBudgetUnit }>(
    `SELECT budget_unit AS unit FROM casual_department_budgets
     WHERE department_name = $1 AND financial_year = $2
     UNION
     SELECT budget_unit FROM casual_department_baseline_spend
     WHERE department_name = $1 AND financial_year = $2`,
    [department, financialYear],
  );
  return new Set(rows.map((row) => row.unit));
}

// SQL for the unit a requisition section's spend counts against. `section`
// is a casual_requisition_sections alias, `department` and `financialYear`
// SQL expressions. Inactive sections still map.
export function casualBudgetUnitSql(
  section: string,
  department: string,
  financialYear: string,
) {
  return `(SELECT CASE WHEN EXISTS (
      SELECT 1 FROM casual_department_budgets b
      WHERE b.department_name = ${department} AND b.financial_year = ${financialYear}
        AND b.budget_unit = cs.budget_unit
      UNION ALL
      SELECT 1 FROM casual_department_baseline_spend bl
      WHERE bl.department_name = ${department} AND bl.financial_year = ${financialYear}
        AND bl.budget_unit = cs.budget_unit
    ) THEN cs.budget_unit ELSE 'default' END
    FROM (SELECT COALESCE(
      (SELECT budget_unit FROM casual_sections WHERE section_name = ${section}.section_name),
      'default') AS budget_unit) cs)`;
}
