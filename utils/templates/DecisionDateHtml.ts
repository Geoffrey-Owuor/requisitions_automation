import { decisionDateLabel } from "@/lib/approvalDecision";
import { escapeHtml } from "@/utils/escapeHtml";

/**
 * The muted "Approved on 12 Dec 2026, 14:05" line under an email approval
 * card's status pill, or "" for a pending or N/A stage.
 */
export function decisionDateHtml(
  status: string | null | undefined,
  decidedAt: string | null | undefined,
  align: "left" | "right" = "left",
) {
  const label = decisionDateLabel(status, decidedAt);
  if (!label) return "";
  return `<p style="margin: 8px 0 0; font-size: 11px; color: #8c7474; text-align: ${align};">${escapeHtml(label)}</p>`;
}
