import {
  CheckCircle2,
  CalendarClock,
  Scale,
  UserCircle,
  FileText,
  CircleDollarSign,
} from "lucide-react";
import {
  GeneralNote,
  GuidelineActionCard,
  GuidelineHeading,
  InfoCard,
  SectionTitle,
} from "./GuidelinePrimitives";

export default function SalaryAdvanceGuideline() {
  return (
    <div className="max-w-4xl space-y-7 pb-10">
      <GuidelineHeading
        slug="advance"
        icon={<CircleDollarSign size={13} />}
        title="Salary Advance"
      >
        Policies and procedures governing the request, processing, and repayment
        of employee salary advances to ensure compliance and efficient financial
        management.
      </GuidelineHeading>

      <GeneralNote />

      {/* Policy Provisions Section */}
      <section className="space-y-4">
        <SectionTitle icon={<Scale size={17} />}>
          Policy Provisions
        </SectionTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <InfoCard
            icon={<CalendarClock size={18} />}
            title="Schedules & Deadlines"
            items={[
              "Submission Deadline: Requests must be submitted between the 1st and the 10th of the month. Submissions close after the 10th and reopen on the 1st of the following month.",
              "Processing Schedule: Advances are processed once per month, specifically by the 15th. Repayment deductions are made on the 25th.",
              "Repayment Start: Deductions are made on the 25th. A one-off request starts on either of the next two 25ths; a continuous request starts on the next one.",
            ]}
          />
          <InfoCard
            icon={<Scale size={18} />}
            title="Terms & Compliance"
            items={[
              "Legal Compliance: All advances must strictly align with the one-third (1/3) rule.",
              "Repayment Terms: The maximum repayment period for any advance is three (3) months.",
              "Limitation: A new request cannot be submitted until any active advance's repayment installments are fully complete, or an active continuous deduction has been ended.",
              "Alterations: From the \"Modify Existing Request\" option, a request's amount can be changed while it's pending review, an active one-off request's remaining installments reduced, and an active continuous deduction lowered or ended — all applied immediately. Raising a continuous deduction needs HR's approval, and the current amount stays in effect until then.",
            ]}
          />
        </div>
      </section>

      {/* Required Fields Section */}
      <section className="space-y-4">
        <SectionTitle icon={<CheckCircle2 size={17} />}>
          Required Submission Fields
        </SectionTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <InfoCard
            icon={<UserCircle size={18} />}
            title="Employee Information"
            items={[
              "Staff Number (automatically retrieves your associated Name and Email).",
              "Current Department and specific Location are also retrieved automatically from the staff number.",
              "Phone Number (only when repaying over more than one installment): entered and confirmed by you — HR and Finance use it to follow up on your repayments and may use it to disburse your advance via M-Pesa, so it must be correct and belong to you.",
            ]}
          />
          <InfoCard
            icon={<FileText size={18} />}
            title="Advance Details"
            items={[
              "The specific Request Amount you are applying for.",
              "Number of repayment installments (maximum of 3).",
              "Repayment Start Date and Request Type (One-off or Continuous).",
            ]}
          />
        </div>
      </section>

      <GuidelineActionCard slug="advance" />
    </div>
  );
}
