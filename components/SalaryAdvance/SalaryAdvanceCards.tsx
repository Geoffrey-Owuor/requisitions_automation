"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Layers,
  BadgeCent,
  RotateCcw,
  SendHorizontal,
} from "lucide-react";
import {
  GetSalaryAdvanceCounts,
  SalaryAdvanceCounts,
} from "@/serverActions/GetSalaryAdvanceCounts";

const DefaultCardCounts: SalaryAdvanceCounts = {
  total: 0,
  pending: 0,
  approved: 0,
  declined: 0,
  oneoff: 0,
  continuous: 0,
  nextExport: 0,
  unexported: 0,
  standing: 0,
  altered: 0,
  increasePending: 0,
};

const maxCount = (count: number) => {
  return count > 500 ? "500+" : count;
};

// The grid follows the page area's width (a container query), not the
// window's: with the sidebar expanded the page area is ~900px on a 1200px
// window, where viewport breakpoints squeezed four cards until their labels
// wrapped. Two columns from 42rem (the third card spans both), three from
// 64rem.
const GRID = "grid grid-cols-1 gap-5 @2xl:grid-cols-2 @5xl:grid-cols-3";
const LAST_CARD_SPAN = "@2xl:col-span-2 @5xl:col-span-1";

const CARD =
  "rounded-surface relative flex flex-col overflow-hidden border border-gray-200 bg-white p-5 shadow-[0_8px_16px_rgba(60,100,160,0.04)]";

const TONES = {
  neutral: {
    tile: "border-gray-100 bg-gray-50",
    label: "text-gray-600",
    value: "text-gray-800",
  },
  amber: {
    tile: "border-amber-100/50 bg-amber-50/50",
    label: "text-amber-600",
    value: "text-amber-700",
  },
  emerald: {
    tile: "border-emerald-100/50 bg-emerald-50/50",
    label: "text-emerald-600",
    value: "text-emerald-700",
  },
  red: {
    tile: "border-red-100/50 bg-red-50/50",
    label: "text-red-600",
    value: "text-red-700",
  },
  violet: {
    tile: "border-violet-100/50 bg-violet-50/50",
    label: "text-violet-600",
    value: "text-violet-700",
  },
} as const;

function CardHeader({
  icon: Icon,
  iconClass,
  title,
  subtitle,
  aside,
}: {
  icon: React.ElementType;
  iconClass: string;
  title: string;
  subtitle: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <div
        className={`rounded-control flex h-10 w-10 shrink-0 items-center justify-center ${iconClass}`}
      >
        <Icon size={20} strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold text-gray-900">
          {title}
        </h3>
        <p className="truncate text-[11px] font-bold tracking-widest text-gray-400 uppercase">
          {subtitle}
        </p>
      </div>
      {aside}
    </div>
  );
}

// A card's headline figure, at the right of its header.
function HeaderTotal({
  value,
  label,
  title,
}: {
  value: number;
  label: string;
  title?: string;
}) {
  return (
    <div className="shrink-0 text-right" title={title}>
      <p className="text-xl leading-none font-bold text-slate-800 tabular-nums">
        {maxCount(value)}
      </p>
      <p className="mt-1 text-[11px] text-gray-400">{label}</p>
    </div>
  );
}

// One figure in a card. The label stays on one line (truncated with its
// full text as a tooltip if a narrow column ever squeezes it) and the
// number sits at the bottom, so tiles side by side always line up.
function Tile({
  label,
  value,
  tone = "neutral",
  icon: Icon,
  title,
}: {
  label: string;
  value: number;
  tone?: keyof typeof TONES;
  icon?: React.ElementType;
  title?: string;
}) {
  const styles = TONES[tone];
  return (
    <div
      title={title ?? label}
      className={`rounded-control flex min-w-0 flex-col justify-between gap-1 border p-2.5 ${styles.tile}`}
    >
      <div
        className={`flex min-w-0 items-center gap-1.5 text-xs font-bold tracking-wide ${styles.label}`}
      >
        {Icon && <Icon size={14} strokeWidth={2} className="shrink-0" />}
        <span className="truncate">{label}</span>
      </div>
      <span className={`text-xl font-bold tabular-nums ${styles.value}`}>
        {maxCount(value)}
      </span>
    </div>
  );
}

export default function SalaryAdvanceCards() {
  const {
    data: counts = DefaultCardCounts,
    isPending,
    refetch,
  } = useQuery({
    queryKey: ["SalaryAdvancesCounts"],
    queryFn: () => GetSalaryAdvanceCounts(),
  });

  if (isPending) {
    return (
      <div className="@container mb-6">
        <div className="rounded-surface mb-5.5 h-6 w-64 animate-pulse bg-neutral-100" />
        <div className={GRID}>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={`rounded-surface h-39 animate-pulse bg-neutral-100 shadow-[0_8px_16px_rgba(60,100,160,0.02)] ${i === 3 ? LAST_CARD_SPAN : ""}`}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="@container mb-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <span className="flex items-center gap-2 font-medium text-neutral-700">
          <BadgeCent className="h-5 w-5" />
          Salary Advances Overview
        </span>

        {/* Refetch button */}
        <button
          onClick={() => refetch()}
          title="Refresh the counts"
          aria-label="Refresh the counts"
          className="rounded-control bg-neutral-200/70 p-2 hover:bg-neutral-200"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <div className={GRID}>
        {/* Status, with the lifetime total */}
        <div className={CARD}>
          <CardHeader
            icon={Activity}
            iconClass="bg-blue-50 text-blue-600"
            title="Status Breakdown"
            subtitle="Workflow State"
            aside={<HeaderTotal value={counts.total} label="total" />}
          />
          <div className="mt-auto grid grid-cols-3 gap-2">
            <Tile label="Pending" value={counts.pending} tone="amber" />
            <Tile label="Approved" value={counts.approved} tone="emerald" />
            <Tile label="Declined" value={counts.declined} tone="red" />
          </div>
        </div>

        {/* Request types, and how many were changed after submission */}
        <div className={CARD}>
          <CardHeader
            icon={Layers}
            iconClass="bg-purple-50 text-purple-600"
            title="Requests"
            subtitle="Type & Changes"
          />
          <div className="mt-auto grid grid-cols-3 gap-2">
            <Tile label="One-Off" value={counts.oneoff} />
            <Tile label="Continuous" value={counts.continuous} />
            <Tile
              label="Altered"
              value={counts.altered}
              tone="violet"
              title="Requests with at least one alteration on record"
            />
          </div>
        </div>

        {/* What the next scheduled export sends. New and Standing never
            overlap, so they add up to the header total. */}
        <div className={`${CARD} ${LAST_CARD_SPAN}`}>
          <CardHeader
            icon={SendHorizontal}
            iconClass="bg-red-50 text-red-500"
            title="Next Export"
            subtitle="Reporting State"
            aside={
              <HeaderTotal
                value={counts.nextExport}
                label="in next export"
                title="Requests the next scheduled export will include"
              />
            }
          />
          <div className="mt-auto grid grid-cols-3 gap-2">
            <Tile
              label="New"
              value={counts.unexported}
              title="Requests not yet in any export or reviewed by HR"
            />
            <Tile
              label="Standing"
              value={counts.standing}
              title="Active continuous requests already exported, repeated in every export as a monthly deduction reminder"
            />
            <Tile
              label="Increases"
              value={counts.increasePending}
              tone={counts.increasePending > 0 ? "amber" : "neutral"}
              title="Continuous amount increases awaiting your review"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
