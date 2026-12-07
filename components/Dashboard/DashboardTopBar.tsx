"use client";

import { usePathname } from "next/navigation";
import { isEmbeddedAppPath } from "@/lib/dashboardNav";
import { BackButton } from "./BackButton";

// Desktop only (from the custom breakpoint): the bar across the top of the
// page area, above the page's scroller, so each page's own sticky bar
// (StickyNavBar, top-0) stacks under it unchanged. Not on the embedded
// HelpDesk / Staff Purchase pages, whose iframes have their own chrome.
// 48px tall, so its middle lines up with the sidebar's 64px logo row
// (it starts --spacing-dashboard-gap down). Opaque, no backdrop-blur.
const DashboardTopBar = () => {
  const pathname = usePathname();
  if (isEmbeddedAppPath(pathname)) return null;

  return (
    <div className="custom:flex hidden h-12 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white px-2">
      <BackButton />
    </div>
  );
};

export default DashboardTopBar;
