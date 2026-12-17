import { Workflow } from "lucide-react";
import StatusFormatter from "@/components/Dashboard/StatusFormatter";
import DecisionDate from "@/components/Approvers/DecisionDate";

export interface ApprovalChainStep {
  label: string;
  // Who acted (for the HOD stage, the assigned HOD until someone acts)
  approver: string | null | undefined;
  status: string;
  // Nairobi text from decidedAtSql, null until the stage is decided
  decidedAt: string | null | undefined;
}

/**
 * The details modals' Approval Chain: each stage with who acted, its status
 * and when it was decided.
 */
const ApprovalChainList = ({ steps }: { steps: ApprovalChainStep[] }) => (
  <div>
    <div className="mb-4 flex items-center gap-1 text-sm font-semibold text-slate-800">
      <Workflow size={16} />
      Approval Chain
    </div>
    <div className="space-y-3">
      {steps.map((step) => {
        const approver =
          step.approver ||
          (step.status === "pending" ? "Awaiting approval" : null);
        return (
          <div
            key={step.label}
            className="rounded-control flex items-start justify-between gap-3 bg-neutral-50 p-3"
          >
            <div className="min-w-0">
              <p className="text-sm text-[#1e1b1b]">{step.label}</p>
              {approver && (
                <p className="truncate text-xs text-gray-500">{approver}</p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <StatusFormatter status={step.status} />
              <DecisionDate
                status={step.status}
                decidedAt={step.decidedAt}
                className="mt-1.5 text-right text-gray-500"
              />
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export default ApprovalChainList;
