"use client";

import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { isEmbeddedAppPath } from "@/lib/dashboardNav";
import { BackButton } from "./BackButton";
import { useOpenSearch, useShortcutModifier } from "./SearchPalette";
import PendingApprovalsChip from "./PendingApprovalsChip";
import { HelpMenu, NewRequisitionMenu } from "./TopBarMenus";

// Desktop only (from the custom breakpoint): the bar across the top of the
// page area, above the page's scroller, so each page's own sticky bar
// (StickyNavBar, top-0) stacks under it unchanged. Not on the embedded
// HelpDesk / Staff Purchase pages, whose iframes have their own chrome.
// 48px tall, so its middle lines up with the sidebar's 64px logo row
// (it starts --spacing-dashboard-gap down). Opaque, no backdrop-blur.
// New requisition and Back on the left, search in the middle, Help and
// the approvals chip on the right;
// the side columns share the rest equally so the search stays centred.
const DashboardTopBar = () => {
  const pathname = usePathname();
  if (isEmbeddedAppPath(pathname)) return null;

  return (
    <div className="custom:grid @container hidden h-12 shrink-0 grid-cols-[1fr_minmax(0,28rem)_1fr] items-center gap-3 border-b border-neutral-200 bg-white px-2">
      <div className="flex min-w-0 items-center gap-1">
        <NewRequisitionMenu />
        <BackButton />
      </div>
      <SearchTrigger />
      <div className="flex min-w-0 items-center justify-end gap-2">
        <HelpMenu />
        <PendingApprovalsChip />
      </div>
    </div>
  );
};

export default DashboardTopBar;

// Looks like a search field, opens the palette
const SearchTrigger = () => {
  const openSearch = useOpenSearch();
  const modifier = useShortcutModifier();

  return (
    <button
      type="button"
      onClick={openSearch}
      data-search-trigger
      aria-haspopup="dialog"
      aria-keyshortcuts={`${modifier === "⌘" ? "Meta" : "Control"}+K /`}
      className="rounded-control flex h-9 w-full items-center gap-2 border border-neutral-200 bg-neutral-50 px-3 text-left text-[13px] text-neutral-500 transition-colors outline-none hover:border-neutral-300 hover:bg-white focus-visible:ring-2 focus-visible:ring-red-950/40"
    >
      <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">Search the Hub…</span>
      <kbd
        aria-hidden="true"
        className="rounded-compact shrink-0 border border-neutral-200 bg-white px-1.5 py-px font-sans text-[11px] text-neutral-500"
      >
        {modifier} K
      </kbd>
    </button>
  );
};
