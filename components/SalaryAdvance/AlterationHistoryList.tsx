import {
  ALTERATION_STATUS_LABELS,
  ALTERATION_TYPE_LABELS,
  AdvanceAlteration,
  describeAlteration,
} from "@/lib/advanceAlterations";
import { dateFormatter } from "@/public/assets";

const STATUS_TONES: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  declined: "bg-red-50 text-red-700",
  cancelled: "bg-slate-100 text-slate-500",
};

// A request's alterations, oldest first. HR also sees whether each has gone
// out in an export.
export function AlterationHistoryList({
  alterations,
  showExported = false,
}: {
  alterations: AdvanceAlteration[];
  showExported?: boolean;
}) {
  return (
    <div className="space-y-2">
      {alterations.map((alteration, idx) => {
        const detail = describeAlteration(alteration);
        const tone = STATUS_TONES[alteration.status];
        return (
          <div
            key={alteration.alterationId ?? idx}
            className="rounded-control bg-slate-50 p-3 text-[13px] text-slate-700"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-[#1e1b1b]">
                {ALTERATION_TYPE_LABELS[alteration.alterationType] ??
                  alteration.alterationType}
              </p>
              <div className="flex items-center gap-1.5">
                {tone && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}
                  >
                    {ALTERATION_STATUS_LABELS[alteration.status]}
                  </span>
                )}
                {showExported &&
                  alteration.status !== "pending" &&
                  alteration.status !== "cancelled" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                        alteration.exported
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {alteration.exported ? "Exported" : "Not exported"}
                    </span>
                  )}
              </div>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {dateFormatter(alteration.createdAt)}
              {detail && ` · ${detail}`}
            </p>
            {alteration.decisionComments && (
              <p className="mt-1 text-[12px] text-slate-600">
                HR: {alteration.decisionComments}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
