import { Boxes } from "lucide-react";

// Client-safe: the embedded IT Asset Management app, its role and who may see
// it. The page and /api/embed/itam re-check the role on the server.

export const ITAM_ROLE = "itam";

export const ITAM_PAGE = {
  href: "/dashboard/itam",
  label: "IT Assets",
  Icon: Boxes,
};

export const canUseItam = (roles: string[]) => roles.includes(ITAM_ROLE);
