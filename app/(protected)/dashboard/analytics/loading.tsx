import { AnalyticsPageSkeleton } from "@/components/Skeletons/AnalyticsSkeleton";

// Shown at once when the Analytics link is clicked, while the server
// redirects to the viewer's first dashboard and renders it (session, roles,
// the department list), and when switching dashboards. Without it the page
// area stayed blank until the dashboard arrived. A filter change only
// replaces the query string, which keeps the dashboard on screen (each
// dashboard shows its own refetch state).
export default function Loading() {
  return <AnalyticsPageSkeleton />;
}
