import { decisionDateLabel } from "@/lib/approvalDecision";

/**
 * The muted "Approved on 12 Dec 2026, 14:05" line under an approval chain
 * card's status pill. Renders nothing for a pending or N/A stage.
 */
const DecisionDate = ({
  status,
  decidedAt,
  className = "mt-1.5 text-[#a18080]",
  as: Tag = "p",
}: {
  status: string | null | undefined;
  decidedAt: string | null | undefined;
  className?: string;
  // "span" inside phrasing content, such as a <span> wrapper
  as?: "p" | "span";
}) => {
  const label = decisionDateLabel(status, decidedAt);
  if (!label) return null;
  return <Tag className={`block text-[11px] ${className}`}>{label}</Tag>;
};

export default DecisionDate;
