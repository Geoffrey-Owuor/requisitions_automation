"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useConfirmLeave } from "./UnsavedChangesGuard";
import { HOME_NAV_ITEM } from "@/lib/dashboardNav";

// The Navigation API (Chromium, recent Safari/Firefox) isn't in our DOM
// typings yet: only the bit we read
type NavigationLike = { currentEntry?: { index: number } | null };

// Whether going back stays in the Hub. The Navigation API lists only this
// origin's entries in the tab, so index 0 means the previous page (if any)
// was another site - an emailed link or a new tab. Elsewhere, fall back to
// whether the tab has any history at all.
function hasInAppHistory() {
  const navigation = (window as Window & { navigation?: NavigationLike })
    .navigation;
  if (navigation?.currentEntry) return navigation.currentEntry.index > 0;
  return window.history.length > 1;
}

// Back to the previous Hub page, or home when there isn't one, asking
// first if a form would lose input. The browser's own Back button isn't
// guarded; this one is.
export function useGoBack() {
  const router = useRouter();
  const confirmLeave = useConfirmLeave();
  return () =>
    confirmLeave(() => {
      if (hasInAppHistory()) router.back();
      else router.push(HOME_NAV_ITEM.href);
    });
}

// The desktop top bar's Back (DashboardTopBar)
export function BackButton() {
  const goBack = useGoBack();
  return (
    <button
      type="button"
      onClick={goBack}
      className="rounded-control inline-flex h-9 items-center gap-1 pr-3 pl-2 text-[13px] font-medium text-neutral-600 transition-colors outline-none hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-red-950/40"
    >
      <ChevronLeft aria-hidden="true" className="h-4.5 w-4.5" />
      Back
    </button>
  );
}
