import { FilePlus2, type LucideIcon } from "lucide-react";
import { appDirectory } from "@/lib/appDirectory";
import {
  DASHBOARD_TABS,
  REQUISITION_TYPES,
  getVisibleTables,
  newRequisitionHref,
  type DashboardViewer,
} from "@/lib/dashboardTables";
import { HOME_NAV_ITEM, getDashboardNavGroups } from "@/lib/dashboardNav";
import {
  ANALYTICS_PAGE,
  analyticsHref,
  getAllowedAnalytics,
} from "@/lib/analytics/definitions";
import {
  REPORTS_PAGE,
  canViewReports,
  getAllowedReports,
} from "@/lib/reports/definitions";
import { SETTINGS_PAGE, canManageSettings } from "@/lib/configAdmin";
import { SETTINGS_TAB_GROUPS, settingsTabHref } from "@/lib/settingsTabs";
import {
  SALARY_ADVANCE_VIEWS,
  canUseSalaryAdvanceHrDashboard,
  salaryAdvanceViewHref,
} from "@/lib/salaryAdvanceViews";

// What the dashboard's search palette (components/Dashboard/SearchPalette.tsx)
// offers: the Hub's pages and the views inside them, only those the viewer
// can open - the same role and approver-membership checks as the nav and the
// type pages' tabs. It only decides what to list: every page re-checks
// access on the server. Client-safe.

export type SearchItem = {
  key: string;
  label: string;
  group: string;
  href: string;
  Icon: LucideIcon;
  // Other words it should be found by
  keywords?: string;
  // Opens in a new tab, outside the dashboard
  external?: boolean;
};

export function getSearchItems(viewer: DashboardViewer): SearchItem[] {
  const { roles } = viewer;
  const items: SearchItem[] = [];

  // The nav's pages, except the requisition forms, which get their own
  // group below with the right verb
  items.push({ ...pick(HOME_NAV_ITEM), group: "Pages", keywords: "dashboard" });
  for (const group of getDashboardNavGroups(roles)) {
    if (group.key === "requisitions") continue;
    for (const item of group.items) {
      items.push({ ...pick(item), group: "Pages" });
    }
  }

  // A new requisition of each type
  for (const type of REQUISITION_TYPES) {
    items.push({
      key: `new-${type.type}`,
      label: `New ${type.label} Requisition`,
      group: "New requisition",
      href: newRequisitionHref(type.type),
      Icon: FilePlus2,
      keywords: "create submit request form",
    });
  }

  // Each type page's tabs the viewer has, in the type pages' order
  const visibleTables = getVisibleTables(viewer);
  for (const type of REQUISITION_TYPES) {
    for (const { tab, label } of DASHBOARD_TABS) {
      const hasTab = visibleTables.some(
        (entry) => entry.type === type.type && entry.tab === tab,
      );
      if (!hasTab) continue;
      items.push({
        key: `${type.type}-${tab}`,
        label: `${type.label} · ${label}`,
        group: "Requisitions",
        href: `${type.href}?tab=${tab}`,
        Icon: type.Icon,
        keywords:
          tab === "pending"
            ? "approve approvals waiting queue"
            : tab === "history"
              ? "approved declined past"
              : "submitted my own",
      });
    }
  }

  if (canUseSalaryAdvanceHrDashboard(roles)) {
    for (const view of SALARY_ADVANCE_VIEWS) {
      items.push({
        key: `advance-${view.key}`,
        label: view.label,
        group: "Salary advance",
        href: salaryAdvanceViewHref(view.key),
        Icon: view.Icon,
        keywords: "salary advance hr",
      });
    }
  }

  for (const entry of getAllowedAnalytics(roles)) {
    items.push({
      key: `analytics-${entry.type}`,
      label: `${entry.label} Analytics`,
      group: ANALYTICS_PAGE.label,
      href: analyticsHref(entry.type),
      Icon: entry.Icon,
      keywords: "charts dashboard records",
    });
  }

  if (canViewReports(roles)) {
    items.push({
      key: "reports-page",
      label: "Download a report",
      group: REPORTS_PAGE.label,
      href: REPORTS_PAGE.href,
      Icon: REPORTS_PAGE.Icon,
      keywords: `excel export ${getAllowedReports(roles)
        .map((report) => report.label)
        .join(" ")}`,
    });
  }

  if (canManageSettings(roles)) {
    for (const group of SETTINGS_TAB_GROUPS) {
      for (const tab of group.tabs) {
        items.push({
          key: `settings-${tab.key}`,
          label: `${tab.label} settings`,
          group: SETTINGS_PAGE.label,
          href: settingsTabHref(tab.key),
          Icon: tab.Icon,
          keywords: `config admin ${group.label}`,
        });
      }
    }
  }

  for (const app of appDirectory) {
    items.push({
      key: `guidelines-${app.slug}`,
      label: `${app.label} guidelines`,
      group: "Guidelines",
      href: `/guidelines/${app.slug}`,
      Icon: app.icon,
      keywords: "help how policy rules",
      external: true,
    });
  }

  return items;
}

const pick = ({
  key,
  label,
  href,
  Icon,
  external,
}: {
  key: string;
  label: string;
  href: string;
  Icon: LucideIcon;
  external?: boolean;
}) => ({ key, label, href, Icon, external });

// Every word typed must appear in the item's label, group or keywords.
// Label matches rank first: the whole query at the label's start, then at a
// word's start, then anywhere. Ties keep the list's own order.
export function searchItems(items: SearchItem[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  const phrase = words.join(" ");

  return items
    .map((item, index) => {
      const label = item.label.toLowerCase();
      const haystack =
        `${label} ${item.group} ${item.keywords ?? ""}`.toLowerCase();
      if (!words.every((word) => haystack.includes(word))) return null;
      let score = 3;
      if (label.startsWith(phrase)) score = 0;
      else if (new RegExp(`\\b${escapeRegExp(phrase)}`).test(label)) score = 1;
      else if (words.every((word) => label.includes(word))) score = 2;
      return { item, index, score };
    })
    .filter((entry) => entry !== null)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((entry) => entry.item);
}

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
