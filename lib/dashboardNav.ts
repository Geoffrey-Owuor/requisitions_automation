import {
  CircleDollarSign,
  CircleQuestionMark,
  HousePlug,
  LaptopMinimalCheck,
  LucideIcon,
  ShoppingBag,
} from "lucide-react";
import type { DashboardRequisitionType } from "@/lib/dashboardApi";
import { getRequisitionType, newRequisitionHref } from "@/lib/dashboardTables";
import { REPORTS_PAGE, canViewReports } from "@/lib/reports/definitions";
import {
  ANALYTICS_PAGE,
  analyticsHref,
  getAllowedAnalytics,
} from "@/lib/analytics/definitions";
import { SETTINGS_PAGE, canManageSettings } from "@/lib/configAdmin";
import { ITAM_PAGE, canUseItam } from "@/lib/itam";

// The dashboard navigation shared by the desktop sidebar (DashboardSidebar)
// and the mobile drawer (MobileHeader), so the two can't drift apart.

export type DashboardNavItem = {
  key: string;
  href: string;
  label: string;
  Icon: LucideIcon;
  // Path prefix the item is active under (defaults to href)
  activePath?: string;
  // Opens in a new tab, outside the dashboard
  external?: boolean;
};

export type DashboardNavGroup = {
  key: string;
  label: string;
  items: DashboardNavItem[];
};

export const HOME_NAV_ITEM: DashboardNavItem = {
  key: "home",
  href: "/dashboard",
  label: "Home",
  Icon: HousePlug,
};

export const GUIDELINES_NAV_ITEM: DashboardNavItem = {
  key: "guidelines",
  href: "/guidelines/travel",
  label: "Guidelines",
  Icon: CircleQuestionMark,
  external: true,
};

// A requisition is active on its whole type area: the tables, the new form
// and the amend pages
const requisitionItem = (
  type: DashboardRequisitionType,
  label: string,
): DashboardNavItem => {
  const { href, Icon } = getRequisitionType(type);
  return {
    key: type,
    href: newRequisitionHref(type),
    label,
    Icon,
    activePath: href,
  };
};

// The HelpDesk, Staff Purchase and IT Assets pages: iframes into other internal
// systems, which bring their own chrome, so the desktop top bar
// (DashboardTopBar) leaves them alone
const EMBEDDED_APP_HREFS = [
  "/dashboard/helpdesk",
  "/dashboard/staffproductpurchase",
  ITAM_PAGE.href,
];

export function isEmbeddedAppPath(pathname: string) {
  return EMBEDDED_APP_HREFS.some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}

export function getDashboardNavGroups(roles: string[]): DashboardNavGroup[] {
  const groups: DashboardNavGroup[] = [
    {
      key: "services",
      label: "Services",
      items: [
        {
          key: "helpdesk",
          href: EMBEDDED_APP_HREFS[0],
          label: "HelpDesk",
          Icon: LaptopMinimalCheck,
        },
        {
          key: "staffpurchase",
          href: EMBEDDED_APP_HREFS[1],
          label: "Staff Purchase",
          Icon: ShoppingBag,
        },
        {
          key: "advance",
          href: "/dashboard/advance",
          label: "Salary Advance",
          Icon: CircleDollarSign,
        },
        // itam role holders only (migration 048)
        ...(canUseItam(roles)
          ? [
              {
                key: "itam",
                href: ITAM_PAGE.href,
                label: ITAM_PAGE.label,
                Icon: ITAM_PAGE.Icon,
              },
            ]
          : []),
      ],
    },
    {
      key: "requisitions",
      label: "Requisitions",
      items: [
        requisitionItem("travel", "Travel Requisition"),
        requisitionItem("casual", "Casual Requisition"),
        requisitionItem("employee", "Employee Requisition"),
        requisitionItem("it", "IT Requisition"),
        requisitionItem("access", "Key & Access"),
      ],
    },
  ];

  // Analytics, report role and config-admin holders only
  const adminItems: DashboardNavItem[] = [];
  // Straight to the viewer's first dashboard: /dashboard/analytics would
  // redirect there, and the page area stayed blank during the redirect
  const firstAnalytics = getAllowedAnalytics(roles)[0];
  if (firstAnalytics) {
    adminItems.push({
      key: "analytics",
      href: analyticsHref(firstAnalytics.type),
      label: ANALYTICS_PAGE.label,
      Icon: ANALYTICS_PAGE.Icon,
      activePath: ANALYTICS_PAGE.href,
    });
  }
  if (canViewReports(roles)) {
    adminItems.push({
      key: "reports",
      href: REPORTS_PAGE.href,
      label: REPORTS_PAGE.label,
      Icon: REPORTS_PAGE.Icon,
    });
  }
  if (canManageSettings(roles)) {
    adminItems.push({
      key: "settings",
      href: SETTINGS_PAGE.href,
      label: SETTINGS_PAGE.label,
      Icon: SETTINGS_PAGE.Icon,
    });
  }
  if (adminItems.length > 0) {
    groups.push({ key: "admin", label: "Admin", items: adminItems });
  }

  return groups;
}

export function isNavItemActive(item: DashboardNavItem, pathname: string) {
  if (item.external) return false;
  const base = item.activePath ?? item.href;
  // Home only on itself, or it would match every dashboard page
  if (base === HOME_NAV_ITEM.href) return pathname === base;
  return pathname === base || pathname.startsWith(`${base}/`);
}
