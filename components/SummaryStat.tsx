import type { ReactNode } from "react";

// The requisition flows' totals and summary figures (forms, confirmation
// steps, approval pages, budget estimate): quiet neutral surfaces with the
// figure doing the talking. `emphasis` marks the one figure a reader should
// find first (usually the grand total) with a brand-red rule on its left;
// use it once per group.

// A summary card: small muted label above a large figure
export function SummaryStat({
  label,
  value,
  emphasis = false,
  icon,
  className = "",
}: {
  label: ReactNode;
  value: ReactNode;
  emphasis?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-surface border border-neutral-200 bg-white px-5 py-4 ${
        emphasis ? "border-l-[3px] border-l-rose-700" : ""
      } ${className}`}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.5px] text-neutral-500 uppercase">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold text-neutral-900 tabular-nums">
        {value}
      </p>
    </div>
  );
}

// A one-line total under a group of fields (a section's total, a yearly
// projection): label on the left, figure on the right
export function SummaryRow({
  label,
  value,
  emphasis = false,
  icon,
}: {
  label: ReactNode;
  value: ReactNode;
  emphasis?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div
      className={`rounded-control flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border border-neutral-200 bg-neutral-50 px-4 py-3 ${
        emphasis ? "border-l-[3px] border-l-rose-700" : ""
      }`}
    >
      <span className="flex items-center gap-1.5 text-[12px] text-neutral-600">
        {icon}
        {label}
      </span>
      <span className="text-[15px] font-semibold text-neutral-900 tabular-nums">
        {value}
      </span>
    </div>
  );
}
