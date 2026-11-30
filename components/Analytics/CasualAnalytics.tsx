"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CircleCheck,
  CircleX,
  Hourglass,
  Timer,
  UsersRound,
} from "lucide-react";
import { analyticsQueryKey, fetchAnalytics } from "@/lib/analytics/api";
import type { AnalyticsFilters } from "@/lib/analytics/definitions";
import type { CasualStage } from "@/lib/analytics/types";
import AnalyticsSkeleton from "@/components/Skeletons/AnalyticsSkeleton";
import { DetailsLoadError } from "@/components/Dashboard/DetailsLoadError";
import {
  BarList,
  ChartCard,
  SERIES,
  StatTile,
  formatCompact,
  formatCount,
  formatKes,
  formatKesExact,
  formatMonth,
  percent,
} from "./AnalyticsPrimitives";
import { DepartmentBars, MonthlyBars } from "./Charts";

const STAGE_LABELS: Record<CasualStage, string> = { hod: "HOD", hr: "HR" };

const plural = (count: number, word: string) =>
  `${formatCount(count)} ${word}${count === 1 ? "" : "s"}`;

export default function CasualAnalytics({
  filters,
}: {
  filters: AnalyticsFilters;
}) {
  const { data, isPending, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: analyticsQueryKey("casual", filters),
    queryFn: () => fetchAnalytics("casual", filters),
    placeholderData: keepPreviousData,
  });

  if (isPending) return <AnalyticsSkeleton />;
  if (isError) {
    return (
      <DetailsLoadError
        message="The Casual Requisition analytics could not be loaded."
        onRetry={() => refetch()}
      />
    );
  }

  const { totals } = data;
  const decided = totals.approvedRequisitions + totals.declinedRequisitions;

  return (
    <div className="space-y-4">
      <div
        aria-busy={isPlaceholderData}
        className={`space-y-4 transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
      >
        {/* Headline figures */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatTile
            Icon={UsersRound}
            label="Casuals requested"
            value={formatCount(totals.casualsRequested)}
            detail={`${plural(totals.requisitions, "requisition")} · ${formatKes(totals.requestedAmount)}`}
          />
          <StatTile
            Icon={CircleCheck}
            label="Approved amount"
            value={formatKes(totals.approvedAmount)}
            detail={`${plural(totals.approvedCasuals, "casual")} · ${plural(totals.approvedRequisitions, "requisition")}`}
          />
          <StatTile
            Icon={Hourglass}
            label="Awaiting approval"
            value={formatKes(totals.pendingAmount)}
            detail={`${plural(totals.pendingRequisitions, "requisition")} in progress`}
          />
          <StatTile
            Icon={CircleX}
            label="Requisitions declined"
            value={formatCount(totals.declinedRequisitions)}
            detail={`${percent(totals.declinedRequisitions, decided)} of decided requisitions`}
          />
          <StatTile
            Icon={CalendarDays}
            label="Approved casual-days"
            value={formatCount(totals.approvedCasualDays)}
            detail={
              totals.avgDailyRate === null
                ? "Casuals times engagement days"
                : `Average ${formatKesExact(Math.round(totals.avgDailyRate))} per casual-day`
            }
          />
          <StatTile
            Icon={Timer}
            label="Average days to decision"
            value={
              totals.avgDaysToDecision === null
                ? "—"
                : totals.avgDaysToDecision.toFixed(1)
            }
            detail={`${plural(totals.amendedRequisitions, "requisition")} amended`}
          />
        </div>

        {/* Trend */}
        <ChartCard
          title="Amount by month"
          subtitle="By submission month: everything requested, and what has been fully approved (KES, before statutory costs)"
          legend={[
            { label: "Requested", color: SERIES.requested },
            { label: "Approved", color: SERIES.approved },
          ]}
          isEmpty={totals.requisitions === 0}
          table={{
            columns: ["Month", "Requested (KES)", "Approved (KES)"],
            rows: data.monthly.map((row) => [
              formatMonth(row.month),
              row.requestedAmount,
              row.approvedAmount,
            ]),
          }}
        >
          <MonthlyBars
            data={data.monthly}
            series={[
              {
                key: "requestedAmount",
                label: "Requested",
                color: SERIES.requested,
              },
              {
                key: "approvedAmount",
                label: "Approved",
                color: SERIES.approved,
              },
            ]}
            formatValue={formatKesExact}
            formatAxis={formatCompact}
          />
        </ChartCard>

        <div className="grid gap-4 lg:grid-cols-2">
          {!filters.department && (
            <ChartCard
              className="lg:col-span-2"
              title="Amount by department"
              subtitle="Approved, and still awaiting approval (KES)"
              legend={[
                { label: "Approved", color: SERIES.approved },
                { label: "Awaiting approval", color: SERIES.pending },
              ]}
              isEmpty={data.byDepartment.length === 0}
              table={{
                columns: [
                  "Department",
                  "Approved (KES)",
                  "Awaiting approval (KES)",
                ],
                rows: data.byDepartment.map((row) => [
                  row.department,
                  row.approvedAmount,
                  row.pendingAmount,
                ]),
              }}
            >
              <DepartmentBars
                data={data.byDepartment}
                series={[
                  {
                    key: "approvedAmount",
                    label: "Approved",
                    color: SERIES.approved,
                  },
                  {
                    key: "pendingAmount",
                    label: "Awaiting approval",
                    color: SERIES.pending,
                  },
                ]}
                formatValue={formatKesExact}
                formatAxis={formatCompact}
              />
            </ChartCard>
          )}

          <ChartCard
            title="Approved amount by area"
            subtitle="With the casual-days behind it"
            isEmpty={data.byArea.length === 0}
            emptyText="No approved requisitions for these filters"
            table={{
              columns: ["Area", "Casual-days", "Amount (KES)"],
              rows: data.byArea.map((row) => [
                row.area,
                row.casualDays,
                row.amount,
              ]),
            }}
          >
            <BarList
              color={SERIES.approved}
              formatValue={formatKes}
              items={data.byArea.map((row) => ({
                label: row.area,
                value: row.amount,
                detail: `(${plural(row.casualDays, "casual-day")})`,
              }))}
            />
          </ChartCard>

          <ChartCard
            title="Approved amount by category"
            subtitle="Departments that don't ask for a category show as No category"
            isEmpty={data.byCategory.length === 0}
            emptyText="No approved requisitions for these filters"
            table={{
              columns: ["Category", "Casual-days", "Amount (KES)"],
              rows: data.byCategory.map((row) => [
                row.category,
                row.casualDays,
                row.amount,
              ]),
            }}
          >
            <BarList
              color={SERIES.approved}
              formatValue={formatKes}
              items={data.byCategory.map((row) => ({
                label: row.category,
                value: row.amount,
                detail: `(${plural(row.casualDays, "casual-day")})`,
              }))}
            />
          </ChartCard>

          <ChartCard
            title="Top sections"
            subtitle="Approved amount by section"
            isEmpty={data.topSections.length === 0}
            emptyText="No approved requisitions for these filters"
            table={{
              columns: ["Section", "Department", "Casual-days", "Amount (KES)"],
              rows: data.topSections.map((row) => [
                row.section,
                row.department,
                row.casualDays,
                row.amount,
              ]),
            }}
          >
            <BarList
              color={SERIES.approved}
              formatValue={formatKes}
              items={data.topSections.map((row) => ({
                key: `${row.department}\u0000${row.section}`,
                // Section names are unique only within a department
                label: data.topSections.some(
                  (other) =>
                    other.section === row.section &&
                    other.department !== row.department,
                )
                  ? `${row.section} (${row.department})`
                  : row.section,
                value: row.amount,
                detail: `(${plural(row.casualDays, "casual-day")})`,
              }))}
            />
          </ChartCard>

          <ChartCard
            title="Awaiting approval, by stage"
            subtitle="Requisitions in progress and the stage each waits on"
            isEmpty={data.pipeline.length === 0}
            emptyText="Nothing is awaiting approval"
            table={{
              columns: ["Stage", "Requisitions", "Amount (KES)"],
              rows: data.pipeline.map((row) => [
                STAGE_LABELS[row.stage],
                row.requisitions,
                row.amount,
              ]),
            }}
          >
            <BarList
              color={SERIES.pending}
              items={data.pipeline.map((row) => ({
                label: STAGE_LABELS[row.stage],
                value: row.requisitions,
                detail: `(${formatKes(row.amount)})`,
              }))}
            />
          </ChartCard>

          <ChartCard
            title="Declines, by stage"
            subtitle="The stage that declined each requisition"
            isEmpty={data.declines.length === 0}
            emptyText="No declined requisitions for these filters"
            table={{
              columns: ["Stage", "Requisitions"],
              rows: data.declines.map((row) => [
                STAGE_LABELS[row.stage],
                row.requisitions,
              ]),
            }}
          >
            <BarList
              color={SERIES.declined}
              items={data.declines.map((row) => ({
                label: STAGE_LABELS[row.stage],
                value: row.requisitions,
              }))}
            />
          </ChartCard>
        </div>
      </div>
    </div>
  );
}
