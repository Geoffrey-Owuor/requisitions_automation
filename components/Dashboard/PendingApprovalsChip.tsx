"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, CircleCheck, ChevronDown } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDashboardSummary } from "@/hooks/useDashboardSummary";
import { countPending, getApprovalQueues } from "@/lib/dashboardTables";

// Counts older than this are refreshed when the viewer moves to another page
const REFRESH_AFTER_MS = 60_000;

// The desktop top bar's approvals chip: how many requisitions are waiting
// for the viewer's approval, from the dashboard summary, opening a list of
// the types with that many each, linking to their Pending tab. Not shown
// to anyone with no approval queue, and "All caught up" when nothing waits.
const PendingApprovalsChip = () => {
  const { roles, memberships } = useUser();
  const approvalTypes = getApprovalQueues({ roles, memberships });
  const { data, dataUpdatedAt, isFetching, refetch } = useDashboardSummary();
  const counts = data?.counts;

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const pathname = usePathname();

  // The bar stays mounted across pages, so its query doesn't refetch on
  // mount the way the home page's and the type pages' do: refresh stale
  // counts on navigation (window focus is React Query's default). Also
  // closes the list, however the navigation started.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }
  useEffect(() => {
    // dataUpdatedAt is 0 before the first load, which is already under way
    if (
      approvalTypes.length > 0 &&
      dataUpdatedAt > 0 &&
      !isFetching &&
      Date.now() - dataUpdatedAt > REFRESH_AFTER_MS
    ) {
      refetch({ cancelRefetch: false });
    }
    // Only on navigation, not each time the query's state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Close when pressing anywhere outside the chip and its list
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  if (approvalTypes.length === 0 || !counts) return null;

  const rows = approvalTypes.map(({ type, queues }) => ({
    type,
    count: countPending(queues, counts),
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  if (total === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 text-[13px] text-neutral-500">
        <CircleCheck aria-hidden="true" className="h-4 w-4 text-emerald-500" />
        All caught up
      </span>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && isOpen) {
          e.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        className={`rounded-control inline-flex h-9 items-center gap-2 border px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-red-950/40 ${
          isOpen
            ? "border-red-300 bg-red-100 text-red-800"
            : "border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100"
        }`}
      >
        <span className="rounded-full bg-red-600 px-1.5 text-[11px] leading-4.5 font-semibold text-white">
          {total}
        </span>
        {/* The short label where the bar is narrow (an expanded sidebar
            at 1200-1300px), so the chip stays clear of the search */}
        <span className="@min-[60rem]:hidden">pending</span>
        <span className="hidden @min-[60rem]:inline">awaiting approval</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="group"
          aria-label="Awaiting your approval"
          className="rounded-surface absolute top-full right-0 z-50 mt-2 w-72 origin-top-right overflow-hidden border border-slate-200/80 bg-white shadow-2xl transition-[opacity,scale] duration-150 starting:scale-95 starting:opacity-0"
        >
          <div className="px-4 pt-3 pb-1 text-[10px] font-bold tracking-[0.14em] text-neutral-400 uppercase">
            Awaiting your approval
          </div>
          <ul className="p-1.5">
            {rows.map(({ type, count }) => (
              <li key={type.type}>
                <Link
                  onClick={() => setIsOpen(false)}
                  href={`${type.href}?tab=pending`}
                  className="rounded-control group flex items-center gap-3 px-2.5 py-2 text-sm text-neutral-700 outline-none hover:bg-red-50 hover:text-red-950 focus-visible:bg-red-50 focus-visible:text-red-950"
                >
                  <type.Icon
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-red-900"
                  />
                  <span className="flex-1 truncate">{type.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      count
                        ? "bg-red-50 text-red-700 group-hover:bg-red-100"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            onClick={() => setIsOpen(false)}
            href="/dashboard"
            className="flex items-center justify-between border-t border-neutral-100 bg-neutral-50 px-4 py-2.5 text-[12px] font-medium text-neutral-600 outline-none hover:bg-neutral-100 hover:text-neutral-900 focus-visible:bg-neutral-100"
          >
            Open the dashboard
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
};

export default PendingApprovalsChip;
