// Whether the desktop sidebar (components/DashboardSidebar.tsx) is expanded
// (labelled) or collapsed to an icon rail, remembered in a cookie so the
// server renders it the way the user left it and hydration changes nothing.
export const SIDEBAR_EXPANDED_COOKIE = "dashboard_sidebar_expanded";

// Expanded unless the user collapsed it ("0")
export const parseSidebarExpanded = (value: string | undefined) =>
  value !== "0";

export function saveSidebarExpanded(expanded: boolean) {
  try {
    document.cookie = `${SIDEBAR_EXPANDED_COOKIE}=${expanded ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Cookies blocked: the choice lasts until the page reloads
  }
}
