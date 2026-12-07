import {
  CircleDollarSign,
  Mail,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

// The salary advance HR dashboard's views (kept in ?view=), shown to
// hr-advance holders by components/SalaryAdvance/DashboardAdvanceWrapper.tsx
// and listed in the search palette. ?view=request is the staff request form,
// which HR can use like anyone else. Client-safe: the server re-checks the
// role (lib/salaryAdvanceAccess.ts) on every HR read and write.

export const SALARY_ADVANCE_PAGE_HREF = "/dashboard/advance";

export type SalaryAdvanceView = "requests" | "email-changes" | "staff";

export const SALARY_ADVANCE_VIEWS: {
  key: SalaryAdvanceView;
  label: string;
  Icon: LucideIcon;
}[] = [
  { key: "requests", label: "Advance requests", Icon: CircleDollarSign },
  { key: "email-changes", label: "Email changes", Icon: Mail },
  { key: "staff", label: "Staff directory", Icon: UsersRound },
];

export const salaryAdvanceViewHref = (view: SalaryAdvanceView | "request") =>
  `${SALARY_ADVANCE_PAGE_HREF}?view=${view}`;

export const canUseSalaryAdvanceHrDashboard = (roles: string[]) =>
  roles.includes("hr-advance");
