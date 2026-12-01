"use client";

import Link from "next/link";
import { ChevronLeft, ExternalLink, LucideIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import ClientPortal from "./ClientPortal";
import HotpointMark from "./HotpointMark";
import UserDropdown from "./UserDropDown";
import {
  SidebarCollapsedIcon,
  SidebarExpandedIcon,
} from "./SidebarToggleIcons";
import { useConfirmLeave } from "./Dashboard/UnsavedChangesGuard";
import { useSidebarState } from "./Dashboard/SidebarState";
import { useUser } from "@/context/UserContext";
import {
  DashboardNavItem,
  GUIDELINES_NAV_ITEM,
  HOME_NAV_ITEM,
  getDashboardNavGroups,
  isNavItemActive,
} from "@/lib/dashboardNav";

const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-white/80";

// A soft white tint for the current page, a fainter one on hover
const rowClass = (isActive: boolean, expanded: boolean) =>
  `rounded-control flex min-h-10 w-full min-w-0 items-center gap-3 text-left text-[13px] transition-colors ${FOCUS_RING} ${
    expanded ? "px-3 py-2" : "justify-center"
  } ${
    isActive
      ? "bg-white/15 font-semibold text-white"
      : "font-medium text-white/75 hover:bg-white/10 hover:text-white"
  }`;

// Desktop only (from the custom breakpoint): expanded, with the logo, group
// headings and labelled rows, or collapsed to an icon rail whose labels are
// tooltips. Its width is --spacing-dashboard-sidebar, which SidebarFrame
// switches with it, so the page area moves over. The nav scrolls when the
// window is too short; Guidelines, Back and the user menu stay pinned below.
const DashboardSidebar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const roles = useUser().roles;
  const { expanded, setExpanded } = useSidebarState();

  // The browser's own Back button isn't guarded, but this one is
  const confirmLeave = useConfirmLeave();

  const groups = getDashboardNavGroups(roles);

  const { navRef, navSpacing } = useScrollbarRoom();

  return (
    <aside className="custom:flex w-dashboard-sidebar fixed top-0 bottom-0 left-0 z-50 hidden flex-col pb-2">
      {/* Logo and the expand/collapse toggle */}
      <div
        className={`flex shrink-0 ${
          expanded
            ? "h-16 items-center justify-between gap-2 pr-3 pl-5"
            : "flex-col items-center gap-1 pt-3 pb-1"
        }`}
      >
        <Link
          href={HOME_NAV_ITEM.href}
          aria-label={expanded ? undefined : "Apps Hub home"}
          className={`rounded-control flex min-w-0 items-center gap-2 ${FOCUS_RING} ${expanded ? "" : "p-2"}`}
        >
          <HotpointMark fill="#fff" className="h-6.5 w-6.5 shrink-0" />
          {expanded && (
            <span className="flex min-w-0 flex-col gap-px leading-none">
              <span className="truncate text-[14px] font-semibold text-white">
                Apps Hub
              </span>
              <span className="truncate text-[11px] text-white/55">
                Hotpoint Appliances
              </span>
            </span>
          )}
        </Link>

        <SidebarToggle
          expanded={expanded}
          onToggle={() => setExpanded(!expanded)}
        />
      </div>

      <nav
        ref={navRef}
        aria-label="Main"
        // The scrollbar's gutter comes out of the right spacing so the rows
        // line up with the pinned ones below (see useScrollbarRoom). mr-1 +
        // pr-0.5 fit our 6px bar, the server's guess until it's measured.
        style={navSpacing}
        className="small-scrollbar sidebar-scrollbar mr-1 flex min-h-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto overscroll-contain py-2 pr-0.5 pl-3"
      >
        <SidebarLink
          item={HOME_NAV_ITEM}
          isActive={isNavItemActive(HOME_NAV_ITEM, pathname)}
          expanded={expanded}
        />

        {groups.map((group) => (
          <section key={group.key} aria-labelledby={`sidebar-${group.key}`}>
            <h2
              id={`sidebar-${group.key}`}
              className={
                expanded
                  ? "mb-1.5 truncate px-3 text-[10px] font-bold tracking-[0.14em] text-white/50 uppercase"
                  : "sr-only"
              }
            >
              {group.label}
            </h2>
            {/* Collapsed: a short rule stands in for the heading */}
            {!expanded && (
              <div
                aria-hidden="true"
                className="mx-auto mb-2 h-px w-6 bg-white/15"
              />
            )}
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => (
                <li key={item.key}>
                  <SidebarLink
                    item={item}
                    isActive={isNavItemActive(item, pathname)}
                    expanded={expanded}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>

      {/* Pinned: Guidelines (a new tab), Back and the user menu */}
      <div className="mx-3 flex shrink-0 flex-col gap-1 border-t border-white/10 pt-2">
        <SidebarLink
          item={GUIDELINES_NAV_ITEM}
          isActive={false}
          expanded={expanded}
        />
        <SidebarButton
          label="Back"
          Icon={ChevronLeft}
          expanded={expanded}
          onClick={() => confirmLeave(() => router.back())}
        />
        <div className={`mt-1 flex ${expanded ? "" : "justify-center"}`}>
          <UserDropdown variant="sidebar" expanded={expanded} />
        </div>
      </div>
    </aside>
  );
};

export default DashboardSidebar;

// The nav's rows should end 12px from the sidebar's right edge, like the
// pinned rows below (mx-3), with the reserved scrollbar gutter inside that.
// Its width depends on the browser and OS: our 6px bar (Chromium, Safari
// with a mouse), Firefox's thin bar, or nothing where scrollbars float over
// the content (Firefox on Windows 11, macOS trackpads, touch screens). So
// it's measured, and the margin (up to 4px, keeping the bar off the page
// area) and padding take what's left. Re-measured on resize, since zoom
// changes Firefox's bar width in CSS pixels.
const ROW_INSET_PX = 12;
const MAX_MARGIN_PX = 4;

const useScrollbarRoom = () => {
  const navRef = useRef<HTMLElement>(null);
  const [gutter, setGutter] = useState<number | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => setGutter(nav.offsetWidth - nav.clientWidth);
    measure();
    // Chromium doesn't report a scrollbar change on the scroller itself, but
    // the first row's width follows the room left inside it
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    if (nav.firstElementChild) observer.observe(nav.firstElementChild);
    return () => observer.disconnect();
  }, []);

  if (gutter === null) return { navRef, navSpacing: undefined };
  const room = Math.max(ROW_INSET_PX - gutter, 0);
  const marginRight = Math.min(MAX_MARGIN_PX, room);
  return {
    navRef,
    navSpacing: { marginRight, paddingRight: room - marginRight },
  };
};

// Collapsed rail only: the label on hover and keyboard focus, at the row's
// right-edge midpoint, portaled so the nav's scroller can't clip it
const useRailTooltip = (enabled: boolean) => {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );

  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({ top: rect.top + rect.height / 2, left: rect.right });
  };
  const hide = () => setCoords(null);

  return {
    handlers: {
      onMouseEnter: show,
      onMouseLeave: hide,
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        // Keyboard focus only, not the focus a click leaves behind
        if (e.currentTarget.matches(":focus-visible")) show(e);
      },
      onBlur: hide,
    },
    hide,
    renderTooltip: (text: string) =>
      enabled &&
      coords && (
        <ClientPortal>
          <div
            role="presentation"
            style={{ top: coords.top, left: coords.left }}
            className="pointer-events-none fixed z-9999 ml-3 -translate-y-1/2"
          >
            <div className="rounded-compact relative bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg">
              {text}

              {/* Tail pointing left */}
              <div className="absolute top-1/2 -left-1 h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-sm bg-neutral-900" />
            </div>
          </div>
        </ClientPortal>
      ),
  };
};

const SidebarLink = ({
  item,
  isActive,
  expanded,
}: {
  item: DashboardNavItem;
  isActive: boolean;
  expanded: boolean;
}) => {
  const { handlers, hide, renderTooltip } = useRailTooltip(!expanded);
  const fullLabel = item.external
    ? `${item.label} (opens in a new tab)`
    : item.label;

  return (
    <>
      <Link
        href={item.href}
        // Collapsed, the label is only in the tooltip
        aria-label={expanded ? undefined : fullLabel}
        aria-current={isActive ? "page" : undefined}
        target={item.external ? "_blank" : undefined}
        rel={item.external ? "noopener noreferrer" : undefined}
        {...handlers}
        onClick={hide}
        className={rowClass(isActive, expanded)}
      >
        <item.Icon
          aria-hidden="true"
          className="h-4.5 w-4.5 shrink-0"
          strokeWidth={isActive ? 2.25 : 2}
        />
        {expanded && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            {item.external && (
              <>
                <ExternalLink
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-white/45"
                />
                <span className="sr-only">(opens in a new tab)</span>
              </>
            )}
          </>
        )}
      </Link>
      {renderTooltip(item.label)}
    </>
  );
};

const SidebarButton = ({
  label,
  Icon,
  expanded,
  onClick,
}: {
  label: string;
  Icon: LucideIcon;
  expanded: boolean;
  onClick: () => void;
}) => {
  const { handlers, hide, renderTooltip } = useRailTooltip(!expanded);

  return (
    <>
      <button
        type="button"
        aria-label={expanded ? undefined : label}
        {...handlers}
        onClick={() => {
          hide();
          onClick();
        }}
        className={rowClass(false, expanded)}
      >
        <Icon aria-hidden="true" className="h-4.5 w-4.5 shrink-0" />
        {expanded && <span className="flex-1 truncate">{label}</span>}
      </button>
      {renderTooltip(label)}
    </>
  );
};

// Expand / collapse. The sidebar resizes instantly, so the button jumps with
// it; transition-none stops its hover background fading in at the new spot.
const SidebarToggle = ({
  expanded,
  onToggle,
}: {
  expanded: boolean;
  onToggle: () => void;
}) => {
  const [showTip, setShowTip] = useState(false);
  const label = expanded ? "Collapse sidebar" : "Expand sidebar";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setShowTip(false);
          onToggle();
        }}
        onMouseEnter={() => setShowTip(true)}
        onMouseLeave={() => setShowTip(false)}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) setShowTip(true);
        }}
        onBlur={() => setShowTip(false)}
        aria-label={label}
        aria-expanded={expanded}
        aria-keyshortcuts="Shift+S"
        className={`rounded-control p-2 text-white/75 transition-none hover:bg-white/10 hover:text-white ${FOCUS_RING}`}
      >
        {expanded ? <SidebarExpandedIcon /> : <SidebarCollapsedIcon />}
      </button>

      {showTip && (
        <span
          aria-hidden="true"
          className="rounded-compact pointer-events-none absolute top-1/2 left-full z-10 ml-3 -translate-y-1/2 bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg"
        >
          {expanded ? "Collapse" : "Expand"} · Shift + S

          {/* Tail pointing left, as on the rail tooltips */}
          <span className="absolute top-1/2 -left-1 h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-sm bg-neutral-900" />
        </span>
      )}
    </div>
  );
};
