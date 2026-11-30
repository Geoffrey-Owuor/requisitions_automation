import "server-only";
import { unstable_cache } from "next/cache";
import { query } from "@/lib/db";
import type { CasualConfig, CasualRateRule } from "@/lib/casualConfig";
import type { CasualBudgetUnit } from "@/lib/casualBudgetRules";

// The whole casual config (migrations 025_casual_config.sql and
// 044_casual_sections_by_area.sql), inactive rows and future-dated rates
// included - callers filter. Cached under the GetCasualConfig tag; refresh
// it after editing the tables by hand. Throws if the database can't be
// read, so a submission never gets priced against an empty config.
export const loadCasualConfig = unstable_cache(
  async (): Promise<CasualConfig> => {
    const [areas, sections, categories, rates] = await Promise.all([
      query<{ name: string; is_active: boolean }>(
        `SELECT location_name AS name, is_active FROM casual_locations ORDER BY id`,
      ),
      query<{
        section_name: string;
        area: string;
        budget_unit: CasualBudgetUnit;
        is_active: boolean;
      }>(
        `SELECT s.section_name, l.location_name AS area, s.budget_unit, s.is_active
         FROM casual_sections s JOIN casual_locations l ON l.id = s.location_id
         ORDER BY l.id, s.id`,
      ),
      query<{ name: string; is_active: boolean }>(
        `SELECT category_name AS name, is_active FROM casual_categories ORDER BY id`,
      ),
      query<{
        department_name: string | null;
        location_name: string | null;
        category_name: string | null;
        rate_per_day: number;
        effective_from: string;
      }>(
        `SELECT r.department_name, l.location_name, c.category_name, r.rate_per_day,
         TO_CHAR(r.effective_from, 'YYYY-MM-DD') AS effective_from
         FROM casual_rates r
         LEFT JOIN casual_locations l ON l.id = r.location_id
         LEFT JOIN casual_categories c ON c.id = r.category_id`,
      ),
    ]);

    return {
      areas: areas.map((row) => ({ name: row.name, isActive: row.is_active })),
      sections: sections.map((row) => ({
        name: row.section_name,
        area: row.area,
        budgetUnit: row.budget_unit,
        isActive: row.is_active,
      })),
      categories: categories.map((row) => ({
        name: row.name,
        isActive: row.is_active,
      })),
      rates: rates.map(
        (row): CasualRateRule => ({
          department: row.department_name,
          location: row.location_name,
          category: row.category_name,
          ratePerDay: row.rate_per_day,
          effectiveFrom: row.effective_from,
        }),
      ),
    };
  },
  ["casual_config_v2"],
  {
    revalidate: 3600,
    tags: ["GetCasualConfig"],
  },
);
