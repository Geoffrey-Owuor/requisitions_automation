"use client";
import type { CasualRequisitionDataProps } from "@/serverActions/GetCasualRequisitionData";
import { fetchDashboardTable } from "@/lib/dashboardApi";
import type { QueryResultRow } from "pg";
import { HardHat, Info } from "lucide-react";
import RequisitionTable, { EMERALD_THEME } from "../RequisitionTable";
import { CasualDetailsModal } from "./CasualDetailsModal";
import StatusFormatter from "../StatusFormatter";
import { newRequisitionHref } from "@/lib/dashboardTables";

const dynamicTitles: Record<CasualRequisitionDataProps["dataFlag"], string> = {
  userData: "Your Submitted Casual Requisitions",
  hodPending: "Casual Requisitions Pending Your Approval (HOD)",
  hrPending: "Casual Requisitions Pending Your Approval (HR)",
  history: "Casual Requisitions Approval History",
};

// Shared with the analytics Records view (components/Analytics/records/)
export const CASUAL_COLUMNS = [
  { key: "sectionNames", label: "Sections / Locations" },
  { key: "department", label: "Department" },
  { key: "sections", label: "Sections" },
  { key: "casuals", label: "Casuals" },
  { key: "amount", label: "Total Amount" },
  { key: "hod", label: "HOD Status" },
  { key: "hr", label: "HR Status" },
];

export default function CasualRequisitionsTable({
  dataFlag,
}: CasualRequisitionDataProps) {
  return (
    <RequisitionTable
      tableKey={`casual-${dataFlag}`}
      title={dynamicTitles[dataFlag]}
      Icon={HardHat}
      theme={EMERALD_THEME}
      searchPlaceholder="Search section, location, department or status..."
      columns={CASUAL_COLUMNS}
      queryKey={["CasualRequisitionsData"]}
      params={{ dataFlag }}
      queryFn={({ params, page, pageSize, searchTerm }) =>
        fetchDashboardTable("casual", { ...params, page, pageSize, searchTerm })
      }
      emptyState={{
        Icon: HardHat,
        newRequisitionHref:
          dataFlag === "userData" ? newRequisitionHref("casual") : undefined,
      }}
      renderRow={(req) => <CasualRequisitionRow req={req} />}
      renderModal={(data, isOpen, close) => (
        <CasualDetailsModal
          isOpen={isOpen}
          data={data}
          dataFlag={dataFlag}
          onClose={close}
        />
      )}
    />
  );
}

// How many section names the table shows before a "+n" chip
const SHOWN_SECTIONS = 2;

// One table row's cells, shared with the analytics Records view
export function CasualRequisitionRow({ req }: { req: QueryResultRow }) {
  const sectionNames: string[] = req.section_name_list ?? [];
  const hiddenSections = sectionNames.length - SHOWN_SECTIONS;

  return (
    <>
      <td className="px-6 py-5">
        {/* The first two sections in full, then a count of the rest; the
            whole list is in the tooltip and the details modal */}
        <div
          className="flex items-center gap-2"
          title={req.section_names ?? undefined}
        >
          <span className="max-w-64 truncate text-sm font-medium text-[#1e1b1b]">
            {sectionNames.slice(0, SHOWN_SECTIONS).join(", ")}
          </span>
          {hiddenSections > 0 && (
            <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-neutral-600">
              +{hiddenSections}
              <span className="sr-only">
                {" "}
                more: {sectionNames.slice(SHOWN_SECTIONS).join(", ")}
              </span>
            </span>
          )}
          {req.amendment_count > 0 && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-amber-700">
              Amended ×{req.amendment_count}
            </span>
          )}
        </div>
      </td>
      <td className="px-6 py-5">
        <span className="text-sm text-[#1e1b1b]">
          {req.employee_department}
        </span>
      </td>
      <td className="px-6 py-5">
        <span className="text-sm text-[#a18080]">{req.section_count ?? 0}</span>
      </td>
      <td className="px-6 py-5">
        <span className="text-sm text-[#1e1b1b]">{req.total_casuals ?? 0}</span>
      </td>
      <td className="px-6 py-5">
        <span className="text-sm font-semibold">
          KES {req.total_amount ?? 0}
        </span>
      </td>
      <td className="px-6 py-5">
        <StatusFormatter status={req.casual_hod_approval_status} />
      </td>
      <td className="px-6 py-5">
        <div className="flex items-center justify-between gap-4">
          <StatusFormatter status={req.casual_hr_approval_status} />
          <Info
            size={14}
            className="text-emerald-200 transition-colors group-hover:text-emerald-400"
          />
        </div>
      </td>
    </>
  );
}
