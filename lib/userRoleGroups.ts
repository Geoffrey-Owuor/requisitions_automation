import type { ApproverMemberships } from "@/lib/approverMemberships";
import { ANALYTICS } from "@/lib/analytics/definitions";
import { REPORTS } from "@/lib/reports/definitions";
import { CONFIG_ADMIN_ROLE } from "@/lib/configAdmin";
import { ITAM_PAGE, ITAM_ROLE } from "@/lib/itam";

// What the user menu (components/UserDropDown.tsx) lists under the viewer's
// name: their roles and approver memberships, grouped and labelled for people
// rather than shown as raw role names. Client-safe.

export type UserRoleGroup = {
  key: string;
  label: string;
  items: string[];
};

// Every signed-in user has it, so it says nothing
const DEFAULT_ROLE = "user";

// Roles outside the report and analytics registries
const ADMIN_ROLE_LABELS: Record<string, string> = {
  [CONFIG_ADMIN_ROLE]: "Settings",
  // Literal rather than HR_ADVANCE_ROLE: lib/salaryAdvanceAccess is server-only
  "hr-advance": "Salary Advance HR",
};

// Roles that open an embedded app
const SERVICE_ROLE_LABELS: Record<string, string> = {
  [ITAM_ROLE]: ITAM_PAGE.label,
};

const HR_FORM_LABELS: Record<string, string> = {
  casual: "Casual",
  employee: "Employee",
  travel: "Travel",
};

// "Travel Requisitions" reads as just "Travel" under a Reports heading
const reportLabel = (label: string) => label.replace(/ Requisitions$/, "");

function approverItems(memberships: ApproverMemberships): string[] {
  const items: string[] = [];
  if (memberships.isHodApprover) items.push("HOD");
  if (memberships.hrForms.length > 0) {
    const forms = memberships.hrForms
      .map((form) => HR_FORM_LABELS[form] ?? form)
      .join(", ");
    items.push(`HR (${forms})`);
  }
  if (memberships.isDirector) items.push("CEO / Director");
  if (memberships.isRetailDirector) items.push("Retail Director");
  if (memberships.isITApprover) items.push("IT");
  if (memberships.isSecurityApprover) items.push("Security");
  return items;
}

export function getUserRoleGroups(
  roles: string[],
  memberships: ApproverMemberships,
): UserRoleGroup[] {
  const known = new Set<string>([DEFAULT_ROLE]);

  const admin = Object.entries(ADMIN_ROLE_LABELS)
    .filter(([role]) => roles.includes(role))
    .map(([role, label]) => {
      known.add(role);
      return label;
    });

  const services = Object.entries(SERVICE_ROLE_LABELS)
    .filter(([role]) => roles.includes(role))
    .map(([role, label]) => {
      known.add(role);
      return label;
    });

  const reports = REPORTS.filter((report) => roles.includes(report.role)).map(
    (report) => {
      known.add(report.role);
      return reportLabel(report.label);
    },
  );

  const analytics = ANALYTICS.filter((entry) => roles.includes(entry.role)).map(
    (entry) => {
      known.add(entry.role);
      return entry.label;
    },
  );

  // A role added to the database before the code knows it still shows,
  // under its raw name
  const other = roles.filter((role) => !known.has(role));

  const groups: UserRoleGroup[] = [
    { key: "approver", label: "Approver", items: approverItems(memberships) },
    { key: "admin", label: "Administration", items: admin },
    { key: "services", label: "Services", items: services },
    { key: "reports", label: "Reports", items: reports },
    { key: "analytics", label: "Analytics", items: analytics },
    { key: "other", label: "Other", items: other },
  ];
  return groups.filter((group) => group.items.length > 0);
}
