import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  HandCoins,
  HardHat,
  History,
  Monitor,
  UserRoundPlus,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { SETTINGS_PAGE } from "@/lib/configAdmin";

// The Settings page's tabs, grouped, without their panels: the page
// (components/Settings/SettingsPage.tsx) pairs each key with its panel, and
// the search palette lists them without loading the panels. Client-safe.

export type SettingsTabKey =
  | "users"
  | "approvers"
  | "departments"
  | "travel"
  | "casual"
  | "it"
  | "employee"
  | "advance"
  | "audit";

export type SettingsTab = {
  key: SettingsTabKey;
  label: string;
  Icon: LucideIcon;
};

// One tab per area whose configuration is managed there, kept in the URL
// (?tab=) so a tab can be linked to and survives a reload
export const SETTINGS_TAB_GROUPS: { label: string; tabs: SettingsTab[] }[] = [
  {
    label: "Access",
    tabs: [
      { key: "users", label: "Users & roles", Icon: UsersRound },
      { key: "approvers", label: "Approvers", Icon: BadgeCheck },
    ],
  },
  {
    label: "Requisitions",
    tabs: [
      { key: "departments", label: "Departments", Icon: Building2 },
      { key: "travel", label: "Travel", Icon: BriefcaseBusiness },
      { key: "casual", label: "Casual", Icon: HardHat },
      { key: "it", label: "IT", Icon: Monitor },
      { key: "employee", label: "Employee", Icon: UserRoundPlus },
    ],
  },
  {
    label: "Salary advance",
    tabs: [{ key: "advance", label: "Salary advance", Icon: HandCoins }],
  },
  {
    label: "Audit",
    tabs: [{ key: "audit", label: "Audit log", Icon: History }],
  },
];

export const settingsTabHref = (key: SettingsTabKey) =>
  `${SETTINGS_PAGE.href}?tab=${key}`;
