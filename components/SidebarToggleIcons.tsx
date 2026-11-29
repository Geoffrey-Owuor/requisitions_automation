// Sidebar toggle icons: a rounded window with a left rail, plus a chevron that
// points the way the click moves the rail (left to collapse, right to expand).
// The rail is tinted while the sidebar is expanded, so the icon shows the
// current state as well as the action. Drawn in currentColor; decorative,
// since the toggle button carries the aria-label.

type IconProps = { className?: string };

const SidebarFrame = ({
  className = "h-5 w-5",
  children,
}: IconProps & { children: React.ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="M9 3v18" />
    {children}
  </svg>
);

// Collapsed: hollow rail, chevron pointing right (expand)
export const SidebarCollapsedIcon = ({ className }: IconProps) => (
  <SidebarFrame className={className}>
    <path d="m13.5 9 3 3-3 3" />
  </SidebarFrame>
);

// Expanded: tinted rail, chevron pointing left (collapse)
export const SidebarExpandedIcon = ({ className }: IconProps) => (
  <SidebarFrame className={className}>
    <path
      d="M3 7a4 4 0 0 1 4-4h2v18H7a4 4 0 0 1-4-4Z"
      fill="currentColor"
      fillOpacity={0.25}
      stroke="none"
    />
    <path d="m16.5 9-3 3 3 3" />
  </SidebarFrame>
);
