"use client";
import { EmailDataValues as TravelPdfValues } from "@/services/EmailSender";
import { Printer } from "lucide-react";
import StatusFormatter from "@/components/Dashboard/StatusFormatter";
import DecisionDate from "@/components/Approvers/DecisionDate";
import { dateFormatter } from "@/public/assets";
import EngineeringJobSummaryCard from "./EngineeringJobSummaryCard";
import TravelPushbackHistory from "./TravelPushbackHistory";
import TravelAmendmentHistory from "./TravelAmendmentHistory";

import { PDFDownloadLink } from "@react-pdf/renderer";
import { TravelRequisitionPdf } from "./pdf/TravelRequisitionPdf";
import { useEffect, useState } from "react";

const Field = ({ label, value }: { label: string; value: string | number }) => (
  <div className="flex flex-col gap-1">
    <span className="text-[11px] font-medium tracking-[0.4px] text-[#b0a0a0] uppercase">
      {label}
    </span>
    <span className="text-[14px] font-medium text-[#1e1b1b]">
      {value || "—"}
    </span>
  </div>
);

const SectionHeading = ({ title }: { title: string }) => (
  <h2 className="mb-5 text-[11px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
    {title}
  </h2>
);

const approvalStages = [
  {
    role: "HOD Approval",
    approverKey: "hodapprover" as const,
    emailKey: "hodemail" as const,
    statusKey: "hodapprovalstatus" as const,
    commentsKey: "hodcomments" as const,
    decidedKey: "hoddecidedat" as const,
  },
  {
    role: "HR Approval",
    approverKey: "hrapprover" as const,
    emailKey: "hremail" as const,
    statusKey: "hrapprovalstatus" as const,
    commentsKey: "hrcomments" as const,
    decidedKey: "hrdecidedat" as const,
  },
  {
    role: "Director Approval",
    approverKey: "directorapprover" as const,
    emailKey: "directoremail" as const,
    statusKey: "directorapprovalstatus" as const,
    commentsKey: "directorcomments" as const,
    decidedKey: "directordecidedat" as const,
  },
];

// Gives us the slice numbers
const tierStageCount: Record<string, number> = {
  "Tier 1": 2,
  "Tier 2": 2,
  "Tier 3": 3,
};

const RequisitionPdfModal = ({ pdfData }: { pdfData: TravelPdfValues }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => setMounted(true));
  }, []);
  const formatCost = (val: string | number) =>
    `KES ${Number(val).toLocaleString()}`;

  const visibleStages = approvalStages.slice(
    0,
    tierStageCount[pdfData.approvaltier] ?? 1,
  );

  return (
    <div className="relative p-4 font-sans">
      <div className="relative z-10 mx-auto max-w-3xl">
        {/* Toolbar — hidden in print */}
        <div className="rounded-surface mb-6 flex flex-wrap items-center justify-between gap-4 border border-gray-100 bg-white/70 px-6 py-4 shadow-[0_8px_16px_rgba(160,60,60,0.06)]">
          <span className="text-[13px] font-medium text-[#7c5a5a]">
            Travel Requisition - {pdfData.employeename}
          </span>
          {/* 2. Replace the window.print() button with the PDFDownloadLink */}
          {mounted ? (
            <PDFDownloadLink
              document={<TravelRequisitionPdf pdfData={pdfData} />}
              fileName={`Travel_Requisition_${pdfData.employeename.replace(/\s+/g, "_")}_${new Date().toLocaleDateString("en-GB")}.pdf`}
              className="rounded-control flex cursor-pointer items-center gap-2 border-none bg-slate-900 px-5 py-2.5 text-[13px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(225,29,72,0.3)]"
            >
              <Printer size={14} />
              <span>Download PDF</span>
            </PDFDownloadLink>
          ) : (
            // 5. Provide a fallback button that looks identical while the server is rendering
            <button
              disabled
              className="rounded-control flex cursor-not-allowed items-center gap-2 border-none bg-slate-700 px-5 py-2.5 text-[13px] font-semibold text-white/70"
            >
              <Printer size={14} />
              Download PDF
            </button>
          )}
        </div>

        {/* Document */}
        <div
          id="printable-area"
          className="rounded-surface border border-white/85 bg-white/65 px-6 py-8 shadow-[0_24px_48px_rgba(160,60,60,0.10)] sm:px-8"
        >
          {/* Doc header */}

          <div className="mb-8 border-b border-[rgba(240,180,180,0.4)] pb-6">
            <h1 className="text-[26px] font-semibold tracking-[-0.5px] text-[#1e1b1b]">
              Travel Requisition Form
            </h1>
            <p className="mt-1 text-[13px] text-[#7c5a5a]">
              Reference: {pdfData.emailaddress} - {pdfData.travelcategory}{" "}
              travel to {pdfData.destination}
            </p>
          </div>

          {/* Section 1: Employee */}
          <div className="mb-8">
            <SectionHeading title="Employee Details" />
            <div className="grid grid-cols-3 gap-x-6 gap-y-5 max-sm:grid-cols-1">
              <Field label="Employee Name" value={pdfData.employeename} />
              <Field label="Submitter Email" value={pdfData.emailaddress} />
              <Field label="Department" value={pdfData.department} />
              <Field label="Designation" value={pdfData.designation} />
              <Field label="Cost Centre" value={pdfData.costcentre} />
              <Field label="HOD Approver" value={pdfData.hodapprover} />
            </div>
          </div>

          {/* Section 2: Trip */}
          <div className="mb-8 border-t border-[rgba(240,180,180,0.4)] pt-8">
            <SectionHeading title="Trip Information" />
            <div className="grid grid-cols-3 gap-x-6 gap-y-5 max-sm:grid-cols-1">
              <Field label="Destination" value={pdfData.destination} />
              <Field
                label="Departure Date"
                value={dateFormatter(pdfData.departuredate)}
              />
              <Field
                label="Return Date"
                value={dateFormatter(pdfData.returndate)}
              />
              <Field label="Travel Category" value={pdfData.travelcategory} />
              <Field
                label="Mode of Transport"
                value={pdfData.modeoftransport}
              />
              <Field label="Within Budget?" value={pdfData.withinbudget} />
            </div>

            {/* Justification */}
            <div className="mt-5">
              <span className="text-[11px] font-medium tracking-[0.4px] text-[#b0a0a0] uppercase">
                Business Justification
              </span>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#1e1b1b]">
                {pdfData.businessjustification}
              </p>
            </div>
          </div>

          {/* Section 3: Costs */}
          <div className="mb-8 border-t border-[rgba(240,180,180,0.4)] pt-8">
            <SectionHeading title="Estimated Costs (KES)" />

            {/* Engineering Job Summary Card */}
            {/* Stored only for departments flagged requires_engineering_jobs */}
            {!!pdfData.engineeringjobs && (
              <EngineeringJobSummaryCard
                jobDetailsString={pdfData.engineeringjobs}
              />
            )}

            <div className="rounded-surface my-6 border border-[rgba(240,180,180,0.5)] bg-white/60 p-6">
              <p className="mb-4 text-[11px] font-bold tracking-[2px] text-rose-600 uppercase">
                Budget Summary
              </p>

              <div className="flex flex-col gap-3">
                {[
                  {
                    label: "Transport Cost (2-way)",
                    value: pdfData.twowaytransportcost,
                  },
                  { label: "Other Costs", value: pdfData.othercosts },
                  {
                    label: "Per Diem Entitlement",
                    value: pdfData.perdiempolicy,
                  },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between"
                  >
                    <span className="text-sm text-[#7c5a5a]">{label}</span>
                    <span className="text-sm font-semibold text-[#1e1b1b]">
                      {formatCost(value)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Divider + Total */}
              <div className="mt-4 border-t border-[rgba(240,180,180,0.4)] pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1e1b1b]">
                    Total Cost
                  </span>
                  <span className="text-lg font-bold text-rose-700">
                    {formatCost(pdfData.estimatedcost)}
                  </span>
                </div>
              </div>
            </div>

            {/* Approval tier */}
            <div className="rounded-surface mt-3 flex items-center justify-between border border-[rgba(240,180,180,0.5)] bg-white/60 px-5 py-4">
              <span className="text-[13px] text-[#7c5a5a]">Approval Tier</span>
              <span className="text-[16px] font-semibold text-[#1e1b1b]">
                {pdfData.approvaltier}
              </span>
            </div>
          </div>

          {/* Section 4: Approval Chain */}
          <div className="mb-8 border-t border-[rgba(240,180,180,0.4)] pt-8">
            <SectionHeading title="Approval Chain" />
            <div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">
              {visibleStages.map(
                ({
                  role,
                  approverKey,
                  emailKey,
                  statusKey,
                  commentsKey,
                  decidedKey,
                }) => (
                  <div
                    key={role}
                    className="rounded-surface border border-[rgba(240,180,180,0.4)] bg-white/60 px-5 py-5"
                  >
                    <p className="mb-3 text-[11px] font-semibold tracking-[0.4px] text-[#b0a0a0] uppercase">
                      {role}
                    </p>
                    <p className="text-[14px] font-semibold text-wrap text-[#1e1b1b]">
                      {pdfData[approverKey] || "—"}
                    </p>
                    <p className="mb-3 max-w-50 truncate text-[12px] text-[#7c5a5a]">
                      {pdfData[emailKey] || "—"}
                    </p>
                    <StatusFormatter status={pdfData[statusKey]} />
                    <DecisionDate
                      status={pdfData[statusKey]}
                      decidedAt={pdfData[decidedKey]}
                    />
                    {pdfData[commentsKey] && (
                      <p className="mt-3 text-[12px] leading-relaxed text-wrap text-[#7c5a5a]">
                        &ldquo;{pdfData[commentsKey]}&rdquo;
                      </p>
                    )}
                  </div>
                ),
              )}
            </div>
          </div>

          <TravelAmendmentHistory amendments={pdfData.amendments} />

          <TravelPushbackHistory pushbacks={pdfData.pushbacks} />

          {/* Footer */}
          <div className="border-t border-[rgba(240,180,180,0.4)] pt-6 text-center">
            <p className="mt-0.5 text-[11px] text-[#b0a0a0]">
              This document is automatically generated. Unauthorized alterations
              are not permitted.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RequisitionPdfModal;
