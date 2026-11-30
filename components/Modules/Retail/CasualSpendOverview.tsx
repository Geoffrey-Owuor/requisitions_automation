"use client";

import { useQuery } from "@tanstack/react-query";
import { Info, Wallet } from "lucide-react";
import {
  getCasualSpendOverview,
  CasualSpendSectionInput,
} from "@/serverActions/GetCasualSpendOverview";
import { SummaryRow } from "@/components/SummaryStat";

// Shared between the submission confirmation step and the approver modal so
// both show the same picture: the department's already-approved casual
// spend beside what this request adds, per financial year.

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatKES(amount: number) {
  return `KES ${Math.round(amount).toLocaleString()}`;
}

export default function CasualSpendOverview({
  department,
  sections,
}: {
  department: string;
  sections: CasualSpendSectionInput[];
}) {
  const validSections = sections.filter(
    (section) => section.totalAmount > 0 && section.periodFrom,
  );

  const {
    data: years = [],
    isPending,
    isError,
  } = useQuery({
    queryKey: ["CasualSpendOverview", department, validSections],
    queryFn: () =>
      getCasualSpendOverview({ department, sections: validSections }),
    enabled: !!department && validSections.length > 0,
  });

  // An overview is a nice-to-have: never block the review over it
  if (!department || validSections.length === 0 || isError) return null;

  return (
    <div className="mb-6 border-t border-[rgba(240,180,180,0.4)] pt-5">
      <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.4px] text-[#b0a0a0] uppercase">
        <Wallet className="h-3.5 w-3.5 text-rose-400" />
        Spend Overview
      </p>

      <div className="rounded-control mb-3 flex items-start gap-2 border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p className="text-[11.5px] leading-relaxed">
          Based only on {department}&apos;s fully approved casual requisitions,
          counted in the month each engagement starts. Requisitions still
          awaiting approval and changes after approval (e.g. sickness, absences,
          or emergencies affecting headcount) aren&apos;t reflected.
          Finance&apos;s records remain the source of truth for actual spend.
        </p>
      </div>

      {isPending ? (
        <div
          className="rounded-surface h-40 animate-pulse border border-neutral-200 bg-neutral-50"
          aria-busy="true"
        >
          <span className="sr-only">Loading the spend overview</span>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {years.map((year) => (
            <div
              key={year.financialYear}
              className="rounded-surface border border-neutral-200 bg-white p-5"
            >
              <p className="mb-3 text-[11px] font-medium text-neutral-500">
                FY {year.financialYear} (April to March)
              </p>

              <div className="mb-3 flex flex-col divide-y divide-neutral-100">
                {year.months.map((month) => (
                  <div
                    key={`${month.calendarYear}-${month.calendarMonth}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 text-[13px]"
                  >
                    <span className="font-medium text-neutral-800">
                      {MONTH_NAMES[month.calendarMonth - 1]}{" "}
                      {month.calendarYear}
                    </span>
                    <span className="text-neutral-600">
                      {formatKES(month.approved)} approved
                      <span className="text-neutral-400"> · </span>
                      <span className="font-medium text-neutral-900">
                        + {formatKES(month.thisRequest)}
                      </span>{" "}
                      this request
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <SummaryRow
                  label="Approved this financial year"
                  value={formatKES(year.yearApproved)}
                />
                <SummaryRow
                  label="Including this request"
                  value={formatKES(year.yearApproved + year.yearThisRequest)}
                  emphasis
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
