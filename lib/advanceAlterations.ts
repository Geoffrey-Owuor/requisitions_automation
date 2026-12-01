// Client-safe shapes and labels for salary advance alterations, shared by the
// staff history modal, the HR modal/table and the exports. The rows come from
// alterationsJsonLateral (lib/salaryAdvanceRules.ts).

export type AlterationStatus =
  | "applied"
  | "pending"
  | "approved"
  | "declined"
  | "cancelled";

export interface AdvanceAlteration {
  alterationId: string;
  alterationType: string;
  previousRequestType: string | null;
  newRequestType: string | null;
  previousInstallments: number | null;
  newInstallments: number | null;
  previousAmount: number | null;
  newAmount: number | null;
  status: AlterationStatus;
  decisionComments: string | null;
  decidedAt: string | null;
  exported: boolean;
  createdAt: string;
}

export const ALTERATION_TYPE_LABELS: Record<string, string> = {
  // Before migration 046; ending replaced it
  switch_to_oneoff: "Switched to one-off",
  reduce_installments: "Installments reduced",
  decrease_amount: "Amount decreased",
  increase_amount: "Amount increase",
  end_request: "Deduction ended",
  delete_request: "Deleted",
};

// Only increases go through HR, so only they show a status other than applied
export const ALTERATION_STATUS_LABELS: Record<AlterationStatus, string> = {
  applied: "Applied",
  pending: "Awaiting HR",
  approved: "Approved by HR",
  declined: "Declined by HR",
  cancelled: "Cancelled",
};

// The alterations that change what HR/Finance deduct, and so go out in the
// monthly export: everything but an increase still waiting for HR or
// withdrawn before HR decided. SQL twin for the export queries.
export const EXPORTABLE_ALTERATION_STATUSES_SQL = `('applied', 'approved', 'declined')`;

const kes = (amount: number) => `KES ${Number(amount).toLocaleString()}`;

// "3 → 2 installments", "KES 5,000 → KES 4,000", "was KES 5,000/month"
export function describeAlteration(alteration: AdvanceAlteration): string {
  const {
    previousInstallments,
    newInstallments,
    previousAmount,
    newAmount,
    alterationType,
  } = alteration;
  if (previousInstallments != null && newInstallments != null) {
    return `${previousInstallments} → ${newInstallments} installments`;
  }
  if (previousAmount != null && newAmount != null) {
    return `${kes(previousAmount)} → ${kes(newAmount)}`;
  }
  if (alterationType === "end_request" && previousAmount != null) {
    return `was ${kes(previousAmount)} a month`;
  }
  return "";
}

// "Repayment started 25 January 2027" once the date has come, "starts"
// before it (repayment can start up to two months after submission)
export function repaymentStartLabel(value: string): string {
  const start = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = start.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return `Repayment ${start <= today ? "started" : "starts"} ${date}`;
}
