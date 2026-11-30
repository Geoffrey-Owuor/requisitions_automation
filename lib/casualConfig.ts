import type { CasualBudgetUnit } from "@/lib/casualBudgetRules";

// Casual requisition config (migrations 025_casual_config.sql and
// 044_casual_sections_by_area.sql), loaded by
// lib/loadCasualConfig.ts. Client-safe: the form and the server both apply
// these rules to the same config, so the estimate a submitter sees and the
// figure the server stores can't drift apart.

export interface CasualRateRule {
  department: string | null; // null = any
  // The area (casual_locations) the rule covers - every section in it
  location: string | null;
  category: string | null;
  ratePerDay: number;
  effectiveFrom: string; // YYYY-MM-DD
}

export interface CasualSection {
  name: string;
  // The area it belongs to, which prices it
  area: string;
  budgetUnit: CasualBudgetUnit;
  isActive: boolean;
}

export interface CasualConfig {
  // casual_locations, shown as "areas": what rates and sections hang off
  areas: { name: string; isActive: boolean }[];
  // Every section, inactive ones included (requisitions keep their names),
  // open to every department
  sections: CasualSection[];
  categories: { name: string; isActive: boolean }[];
  // Every rule, future-dated ones included - resolveCasualRate picks by date
  rates: CasualRateRule[];
}

// Today's date in Africa/Nairobi as YYYY-MM-DD, the date rates are picked by
export function nairobiToday(date: Date = new Date()): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
}

// The sections a new requisition may pick: active, in an active area
export function getActiveCasualSections(config: CasualConfig): CasualSection[] {
  const activeAreas = new Set(
    config.areas.filter((area) => area.isActive).map((area) => area.name),
  );
  return config.sections.filter(
    (section) => section.isActive && activeAreas.has(section.area),
  );
}

export function findCasualSection(
  config: CasualConfig,
  sectionName: string,
): CasualSection | undefined {
  return config.sections.find((section) => section.name === sectionName);
}

// The budget unit a section's spend counts against for a department: the
// section's own unit when the department has a budget in that unit for the
// financial year (`departmentUnits`), otherwise its department budget.
// Inactive sections still map, since requisitions that used them stay in
// the budget figures. casualBudgetUnitSql (lib/casualBudgetUnits.ts) is the
// SQL twin.
export function getBudgetUnitForSection(
  config: CasualConfig,
  sectionName: string,
  departmentUnits: ReadonlySet<CasualBudgetUnit>,
): CasualBudgetUnit {
  const unit = findCasualSection(config, sectionName)?.budgetUnit ?? "default";
  return departmentUnits.has(unit) ? unit : "default";
}

export function getActiveCasualCategories(config: CasualConfig): string[] {
  return config.categories
    .filter((category) => category.isActive)
    .map((category) => category.name);
}

// A section's daily rate on `date`: the rate for its area, or null when the
// section is unknown or no rule matches
export function resolveCasualSectionRate(
  config: CasualConfig,
  {
    department,
    sectionName,
    category,
    date,
  }: {
    department: string;
    sectionName: string;
    category: string | null;
    date: string;
  },
): number | null {
  const section = findCasualSection(config, sectionName);
  if (!section) return null;
  return resolveCasualRate(config.rates, {
    department,
    location: section.area,
    category,
    date,
  });
}

// The daily rate for a requisition on `date`, or null when no rule matches.
// The most specific matching rule wins - department beats location beats
// category - then the latest effective_from on or before `date`.
export function resolveCasualRate(
  rates: CasualRateRule[],
  {
    department,
    location,
    category,
    date,
  }: {
    department: string;
    location: string;
    category: string | null;
    date: string;
  },
): number | null {
  const specificity = (rule: CasualRateRule) =>
    (rule.department ? 4 : 0) +
    (rule.location ? 2 : 0) +
    (rule.category ? 1 : 0);

  const matches = rates.filter(
    (rule) =>
      rule.effectiveFrom <= date &&
      (rule.department === null || rule.department === department) &&
      (rule.location === null || rule.location === location) &&
      (rule.category === null || rule.category === category),
  );

  matches.sort(
    (a, b) =>
      specificity(b) - specificity(a) ||
      b.effectiveFrom.localeCompare(a.effectiveFrom),
  );

  return matches[0]?.ratePerDay ?? null;
}

// The rules in effect on `date` (the latest of each scope), the general
// default first and the most specific last - for listing the current rates
export function currentCasualRates<T extends CasualRateRule>(
  rates: T[],
  date: string,
): T[] {
  const latest = new Map<string, T>();

  for (const rule of rates) {
    if (rule.effectiveFrom > date) continue;
    const key = `${rule.department}|${rule.location}|${rule.category}`;
    const existing = latest.get(key);
    if (!existing || existing.effectiveFrom < rule.effectiveFrom) {
      latest.set(key, rule);
    }
  }

  const specificity = (rule: T) =>
    (rule.department ? 4 : 0) +
    (rule.location ? 2 : 0) +
    (rule.category ? 1 : 0);

  return [...latest.values()].sort((a, b) => specificity(a) - specificity(b));
}

// "Engineering & HVAC · Ruiru · Welder", or "All other cases" for the default
export function describeCasualRateScope(rule: CasualRateRule): string {
  const parts = [rule.department, rule.location, rule.category].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "All other cases";
}
