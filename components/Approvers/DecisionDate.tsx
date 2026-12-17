import { decisionDateLabel } from "@/lib/approvalDecision";

/**
 * The muted "Approved on 12 Dec 2026, 14:05" line under an approval chain
 * card's status pill. Renders nothing for a pending or N/A stage.
 */
const DecisionDate = ({
  status,
  decidedAt,
  className = "mt-1.5",
}: {
  status: string | null | undefined;
  decidedAt: string | null | undefined;
  className?: string;
}) => {
  const label = decisionDateLabel(status, decidedAt);
  if (!label) return null;
  return <p className={`text-[11px] text-[#a18080] ${className}`}>{label}</p>;
};

export default DecisionDate;
