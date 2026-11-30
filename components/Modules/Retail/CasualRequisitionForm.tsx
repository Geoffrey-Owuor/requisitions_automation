"use client";

import { useUser } from "@/context/UserContext";
import { useState, ChangeEvent, useId, useMemo } from "react";
import { DatePicker } from "@/components/DatePicker";
import { Select } from "@/components/Select";
import {
  UserRound,
  ArrowRight,
  HardHat,
  Wallet,
  Check,
  Trash2,
  Info,
  History,
  Search,
} from "lucide-react";
import { RequisitionFormSkeleton } from "@/components/Skeletons/RequisitionFormSkeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DASHBOARD_SUMMARY_KEY } from "@/hooks/useDashboardSummary";
import {
  loadHodArray,
  loadBaseDepartments,
  loadCasualConfig,
  HodApproversObject,
} from "@/lib/loadAppDataV2";
import {
  getActiveCasualCategories,
  getActiveCasualSections,
  type CasualSection,
  nairobiToday,
  resolveCasualSectionRate,
} from "@/lib/casualConfig";
import { ApiHandler } from "@/utils/ApiHandler";
import SubmittingOverlay from "@/components/SubmittingOverlay";
import AlertModal from "@/components/AlertModal";
import { AlertInfo } from "@/components/TravelRequisitionPage";
import CasualConfirmationModal from "./CasualConfirmationModal";
import { FormBanner } from "@/components/FormBanner";
import { getCasualAmendmentContext } from "@/serverActions/GetCasualAmendmentContext";
import CasualAmendmentHistory from "@/components/Approvers/CasualApprovers/CasualAmendmentHistory";
import { useRouter } from "next/navigation";
import { useReportUnsavedChanges } from "@/components/Dashboard/UnsavedChangesGuard";
import { scrollPageToTop } from "@/utils/scrollPageToTop";
import { myRequisitionsHref } from "@/lib/dashboardTables";
import { isSameFormValue } from "@/lib/formChanges";
import { SummaryStat } from "@/components/SummaryStat";

// ---- Types ----
export interface CasualSectionFormData {
  sectionName: string;
  justification: string;
  numberOfCasuals: number;
  ppesRequired: string;
  periodFrom: string;
  periodTo: string;
}

export interface CasualFormData {
  department: string;
  hodApprover: string;
  sections: CasualSectionFormData[];
  casualCategory?: string;
}

const CASUAL_CONFIG_KEY = ["CasualConfigData"];

const InitialFormState: CasualFormData = {
  department: "",
  hodApprover: "",
  sections: [],
  casualCategory: undefined,
};

const EmptySection = (sectionName: string): CasualSectionFormData => ({
  sectionName,
  justification: "",
  numberOfCasuals: 0,
  ppesRequired: "",
  periodFrom: "",
  periodTo: "",
});

// ---- Derived helpers ----
export function computeEngagementDays(periodFrom: string, periodTo: string) {
  if (!periodFrom || !periodTo) return 0;

  const from = new Date(periodFrom + "T00:00:00");
  const to = new Date(periodTo + "T00:00:00");
  const diffDays =
    Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  return diffDays > 0 ? diffDays : 0;
}

// The HOD form field (hodApprover) holds the HOD's EMAIL - hod_email is
// unique, names are not - and the dropdown shows names via hodNameLabel.
// The submission routes resolve the stored name from hod_array.

// Looks up the HOD whose hod_department matches the selected department, so
// forms can auto-select a HOD instead of requiring a manual dropdown pick.
// Returns the HOD's email, or "" (not undefined) when there's no match, so
// it drops straight into a form field's string value.
export function findHodForDepartment(
  hodArray: HodApproversObject[],
  department: string,
): string {
  return hodArray.find((hod) => hod.department === department)?.email ?? "";
}

// Display label for a HOD email held in the form - falls back to the raw
// value if that HOD is no longer in the list.
export function hodNameLabel(
  hodArray: HodApproversObject[],
): (email: string) => string {
  return (email) => hodArray.find((hod) => hod.email === email)?.name ?? email;
}

// Removes the current submitter from the HOD list so an HOD submitting their
// own requisition can't auto-select or manually pick themselves as approver.
export function excludeSubmitterFromHodArray(
  hodArray: HodApproversObject[],
  submitterEmail: string,
): HodApproversObject[] {
  const submitter = submitterEmail.toLowerCase();
  return hodArray.filter((hod) => hod.email.toLowerCase() !== submitter);
}

// ---- Sub-component prop types ----
interface FormSelectProps {
  label: string;
  options: string[];
  value: string;
  loading?: boolean;
  onChange: (value: string) => void;
  optionLabel?: (option: string) => string;
  // Not required: the label says so and the list offers an empty choice
  optional?: boolean;
}

// ---- Main Page ----
export default function CasualRequisitionForm({
  amendRequestId,
}: {
  amendRequestId?: string | null;
}) {
  const { email } = useUser();
  const queryClient = useQueryClient();
  const router = useRouter();

  // Load departments
  const { data: departments = [], isLoading: departmentsLoading } = useQuery({
    queryKey: ["BaseDepartmentsData"],
    queryFn: loadBaseDepartments,
  });
  const DEPARTMENTS = departments.map((department) => department.name);

  // Load HODS
  const { data: rawHodArray = [], isLoading: hodsLoading } = useQuery({
    queryKey: ["BaseHodArrayData"],
    queryFn: loadHodArray,
  });
  // Areas, sections, categories and rates (casual_* tables)
  const { data: casualConfig, isLoading: configLoading } = useQuery({
    queryKey: CASUAL_CONFIG_KEY,
    queryFn: loadCasualConfig,
  });

  const hodArray = excludeSubmitterFromHodArray(rawHodArray, email);
  const HOD_APPROVERS = hodArray.map((hod) => hod.email);
  const hodLabel = hodNameLabel(hodArray);

  // Amend mode: fetch the eligibility check + pre-fill data for this
  // requisition. Re-checked server-side every time the amend page mounts.
  const { data: amendmentContext, isLoading: amendmentLoading } = useQuery({
    queryKey: ["CasualAmendmentContext", amendRequestId],
    queryFn: () => getCasualAmendmentContext(amendRequestId!),
    enabled: !!amendRequestId,
    // Never seed the form from a cached copy - it could predate an
    // amendment made since
    staleTime: 0,
    gcTime: 0,
  });
  const amendmentNotEligible =
    !!amendRequestId && !amendmentLoading && !amendmentContext;

  const [formData, setFormData] = useState<CasualFormData>(InitialFormState);
  const [reason, setReason] = useState("");
  const [step, setStep] = useState(1);
  const [alertInfo, setAlertInfo] = useState<AlertInfo>({
    alertType: "",
    alertMessage: "",
  });
  const [submitting, setSubmitting] = useState(false);

  // Leaving the page asks first while there's input it would lose: anything
  // changed from the blank form - or, when amending, from the requisition as
  // loaded - until the amendment has gone through
  const savedFormData = amendRequestId
    ? amendmentContext?.initialData
    : InitialFormState;
  const amendmentSubmitted =
    !!amendRequestId && step === 3 && alertInfo.alertType === "success";
  useReportUnsavedChanges(
    !!savedFormData &&
      !amendmentSubmitted &&
      (reason.trim() !== "" || !isSameFormValue(formData, savedFormData)),
  );

  // Seed the form once the amendment context loads (runs at most once per
  // mount - the amend page mounts this component fresh for each requisition, so
  // there's no risk of clobbering later user edits).
  const [seededFromAmendment, setSeededFromAmendment] = useState(false);
  if (!seededFromAmendment && amendmentContext?.initialData) {
    setSeededFromAmendment(true);
    setFormData(amendmentContext.initialData);
  }

  // Once seeded, if the pre-filled HOD approver has since left hod_array, or
  // the submitter has since become that HOD (and is now filtered out by
  // excludeSubmitterFromHodArray), force a re-pick rather than silently
  // submitting a stale/self-defeating approver. Runs at most once per mount.
  const [hodValidityChecked, setHodValidityChecked] = useState(false);
  if (
    amendRequestId &&
    seededFromAmendment &&
    !hodValidityChecked &&
    !hodsLoading
  ) {
    setHodValidityChecked(true);
    if (formData.hodApprover && !HOD_APPROVERS.includes(formData.hodApprover)) {
      setFormData((prev) => ({ ...prev, hodApprover: "" }));
    }
  }

  // An amendment's department may have been made inactive since, and so be
  // missing from the list - it keeps the category it already has then
  const selectedDepartment = departments.find(
    (department) => department.name === formData.department,
  );
  const categoryRequired = selectedDepartment
    ? selectedDepartment.casualCategoryRequired
    : !!formData.casualCategory;
  const categoryOptions = casualConfig
    ? getActiveCasualCategories(casualConfig)
    : [];

  // Sections are open to every department, grouped by area in the picker
  const availableSections = useMemo(
    () => (casualConfig ? getActiveCasualSections(casualConfig) : []),
    [casualConfig],
  );

  // Each section is priced at its area's rate today (Africa/Nairobi); the
  // server re-prices and rejects the submission if a rate it gets differs
  // from the one shown here. A null rate (no rule matches) blocks submitting.
  const rateCategory = categoryRequired
    ? (formData.casualCategory ?? null)
    : null;
  const sectionDerived = useMemo(
    () =>
      formData.sections.map((section) => {
        const rate = casualConfig
          ? resolveCasualSectionRate(casualConfig, {
              department: formData.department,
              sectionName: section.sectionName,
              category: rateCategory,
              date: nairobiToday(),
            })
          : null;
        const ratePerDay = rate ?? 0;
        const engagementDays = computeEngagementDays(
          section.periodFrom,
          section.periodTo,
        );
        const totalAmount =
          section.numberOfCasuals * ratePerDay * engagementDays;
        return {
          ratePerDay,
          rateMissing: !!casualConfig && rate === null,
          engagementDays,
          totalAmount,
        };
      }),
    [casualConfig, formData.department, formData.sections, rateCategory],
  );
  const rateMissing = sectionDerived.some((section) => section.rateMissing);

  const overallTotalAmount = sectionDerived.reduce(
    (sum, s) => sum + s.totalAmount,
    0,
  );
  const overallTotalCasuals = formData.sections.reduce(
    (sum, s) => sum + s.numberOfCasuals,
    0,
  );

  const isEmpty = (val: unknown) =>
    val === null || val === undefined || val === "";

  const sectionsInvalid =
    formData.sections.length === 0 ||
    formData.sections.some((section, index) => {
      const invalidDateRange =
        !!section.periodFrom &&
        !!section.periodTo &&
        section.periodTo < section.periodFrom;

      return (
        isEmpty(section.justification) ||
        isEmpty(section.ppesRequired) ||
        isEmpty(section.periodFrom) ||
        isEmpty(section.periodTo) ||
        section.numberOfCasuals <= 0 ||
        invalidDateRange ||
        sectionDerived[index] === undefined
      );
    });

  const buttonDisabled =
    isEmpty(formData.department) ||
    isEmpty(formData.hodApprover) ||
    (categoryRequired && isEmpty(formData.casualCategory)) ||
    rateMissing ||
    sectionsInvalid ||
    (!!amendRequestId && isEmpty(reason));

  const updateField = <K extends keyof CasualFormData>(
    field: K,
    value: CasualFormData[K],
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleDepartmentChange = (department: string) => {
    const requiresCategory = !!departments.find(
      (option) => option.name === department,
    )?.casualCategoryRequired;

    setFormData((prev) => ({
      ...prev,
      department,
      // Auto-select the HOD mapped to this department; falls back to "" so
      // the user can still pick manually when no HOD covers it
      hodApprover: findHodForDepartment(hodArray, department),
      // Sections are open to every department, so they stay; their rates
      // follow the new department
      casualCategory: requiresCategory ? categoryOptions[0] : undefined,
    }));
  };

  const toggleSection = (sectionName: string) => {
    setFormData((prev) => {
      const exists = prev.sections.some((s) => s.sectionName === sectionName);

      return {
        ...prev,
        sections: exists
          ? prev.sections.filter((s) => s.sectionName !== sectionName)
          : [...prev.sections, EmptySection(sectionName)],
      };
    });
  };

  const updateSectionField = <K extends keyof CasualSectionFormData>(
    sectionName: string,
    field: K,
    value: CasualSectionFormData[K],
  ) => {
    setFormData((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.sectionName === sectionName ? { ...s, [field]: value } : s,
      ),
    }));
  };

  const isAmendment = !!amendRequestId;

  const handleSubmit = async () => {
    // Each section carries the rate shown for it
    const pricedFormData = {
      ...formData,
      sections: formData.sections.map((section, index) => ({
        ...section,
        expectedRatePerDay: sectionDerived[index]?.ratePerDay,
      })),
    };
    const payload = isAmendment
      ? {
          requestId: amendRequestId,
          expectedAmendmentCount: amendmentContext?.expectedAmendmentCount,
          reason,
          formData: pricedFormData,
        }
      : { formData: pricedFormData };

    setSubmitting(true);

    try {
      const response = await ApiHandler(
        isAmendment
          ? "/api/casualrequisition/submitamendment"
          : "/api/casualrequisition/submitrequisition",
        "POST",
        payload,
      );

      const data = await response.json();

      if (!response.ok)
        throw new Error(
          data.message ||
            "An error occurred while trying to submit your Casual requisition",
        );

      setAlertInfo({
        alertType: "success",
        alertMessage:
          data.message ||
          "Your Casual requisition has been submitted successfully, you will receive a confirmation email shortly",
      });

      // Home page and tab counts
      queryClient.invalidateQueries({ queryKey: DASHBOARD_SUMMARY_KEY });

      if (isAmendment) {
        queryClient.invalidateQueries({ queryKey: ["CasualRequisitionsData"] });
      } else {
        setFormData(InitialFormState);
      }
      setStep(3);
    } catch (error) {
      if (error instanceof Error) {
        console.error("Error while trying to submit Casual requisition", error);
        // Rates may have changed since the form loaded - refetch so the
        // totals shown are the ones the server will use
        queryClient.invalidateQueries({ queryKey: CASUAL_CONFIG_KEY });
        setAlertInfo({ alertType: "error", alertMessage: error.toString() });
        setStep(3);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (amendRequestId && amendmentLoading) {
    return (
      <RequisitionFormSkeleton
        banner="casual"
        title="Amend Casual Requisition"
        subtitle="Update this requisition - the approval workflow will restart from HOD."
        sections={[3, 4]}
      />
    );
  }

  if (amendmentNotEligible) {
    return (
      <div className="rounded-surface mx-auto max-w-md border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        This requisition can no longer be amended. It may have already been
        approved by HR, or you may not be its original submitter.
      </div>
    );
  }

  return (
    <div className="relative p-2">
      {submitting && <SubmittingOverlay />}

      {step === 3 && (
        <AlertModal
          alertInfo={alertInfo}
          successLink={
            isAmendment
              ? undefined
              : {
                  href: myRequisitionsHref("casual"),
                  label: "View my requisitions",
                }
          }
          heading={
            isAmendment
              ? { success: "Amendment submitted!", error: "Amendment failed" }
              : undefined
          }
          buttonLabel={
            isAmendment
              ? { success: "View my requisitions", error: "Try again" }
              : undefined
          }
          onBack={() => {
            if (isAmendment && alertInfo.alertType === "success") {
              router.push(myRequisitionsHref("casual"));
            } else {
              setStep(1);
            }
          }}
        />
      )}

      {step === 2 && (
        <CasualConfirmationModal
          formData={formData}
          hodApproverName={hodLabel(formData.hodApprover)}
          sectionDerived={sectionDerived}
          overallTotalAmount={overallTotalAmount}
          overallTotalCasuals={overallTotalCasuals}
          isAmendment={isAmendment}
          reason={reason}
          onBack={() => {
            setStep(1);
            scrollPageToTop();
          }}
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      )}

      {step === 1 && (
        <div className="relative z-10 mx-auto max-w-225">
          <FormBanner type="casual" />
          {/* Header */}
          <header className="mb-8 flex items-end justify-between max-sm:flex-col max-sm:items-start max-sm:gap-5">
            <div>
              <h1 className="m-0 text-2xl font-semibold tracking-[-0.5px] text-[#1e1b1b]">
                {isAmendment
                  ? "Amend Casual Requisition"
                  : "Casual Requisition"}
              </h1>
              <p className="mt-1 text-[14px] text-[#7c5a5a]">
                {isAmendment
                  ? "Update this requisition - the approval workflow will restart from HOD."
                  : "Submit your request for casual staff engagement."}
              </p>
            </div>
          </header>

          {isAmendment && (
            <div className="rounded-surface mb-6 flex items-start gap-2.5 border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] text-amber-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Amendments are only possible until HR approves this requisition.
                Submitting this amendment resets both the HOD and HR approval
                stages, so this requisition will need to be re-approved from the
                HOD stage onward.
              </p>
            </div>
          )}

          {isAmendment && !!amendmentContext?.history.length && (
            <div className="rounded-surface mb-6 border border-white/85 bg-white/65 px-6 py-6 shadow-[0_24px_48px_rgba(160,60,60,0.10)] sm:px-8">
              <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                <History size={16} /> Previous Amendments
              </h2>
              <CasualAmendmentHistory amendments={amendmentContext.history} />
            </div>
          )}

          {/* Form Card */}
          <div className="rounded-surface border border-white/85 bg-white/65 px-6 py-8 shadow-[0_24px_48px_rgba(160,60,60,0.10)] sm:px-8">
            <form
              className="flex flex-col gap-10"
              onSubmit={(e) => {
                e.preventDefault();
                setStep(2);
                scrollPageToTop();
              }}
            >
              {/* Section 1: Requisition Details */}
              <div>
                <h2 className="mb-5 flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                  <UserRound size={16} /> Requisition Details
                </h2>
                <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
                  <FormSelect
                    label="Department"
                    options={DEPARTMENTS}
                    value={formData.department}
                    loading={departmentsLoading}
                    onChange={handleDepartmentChange}
                  />
                  <FormSelect
                    label="HOD Approver"
                    options={HOD_APPROVERS}
                    optionLabel={hodLabel}
                    value={formData.hodApprover}
                    loading={hodsLoading}
                    onChange={(v) => updateField("hodApprover", v)}
                  />
                  {categoryRequired && (
                    <FormSelect
                      label="Casual Category"
                      options={categoryOptions}
                      value={formData.casualCategory ?? ""}
                      loading={configLoading}
                      onChange={(v) => updateField("casualCategory", v)}
                    />
                  )}
                </div>
              </div>

              {/* Section 2: Sections / Locations */}
              {formData.department && (
                <div>
                  <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                    <HardHat size={16} /> Sections / Locations
                  </h2>
                  <p className="mb-4 text-[13px] text-[#a18080]">
                    Select every section or location you&apos;re requesting
                    casuals for - they can be in different places.
                  </p>

                  <SectionPicker
                    sections={availableSections}
                    loading={configLoading}
                    selected={formData.sections.map((s) => s.sectionName)}
                    onToggle={toggleSection}
                  />

                  {formData.sections.length === 0 && !configLoading && (
                    <p className="mt-4 text-[13px] text-[#a18080]">
                      Select at least one section or location above to continue.
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-6">
                    {formData.sections.map((section, index) => (
                      <SectionFieldset
                        key={section.sectionName}
                        section={section}
                        engagementDays={
                          sectionDerived[index]?.engagementDays ?? 0
                        }
                        totalAmount={sectionDerived[index]?.totalAmount ?? 0}
                        ratePerDay={sectionDerived[index]?.ratePerDay ?? 0}
                        rateMissing={!!sectionDerived[index]?.rateMissing}
                        onRemove={() => toggleSection(section.sectionName)}
                        onChange={(field, value) =>
                          updateSectionField(section.sectionName, field, value)
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Section 3: Overall Summary */}
              {formData.sections.length > 0 && (
                <div className="col-span-full">
                  <h2 className="mb-5 flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                    <Wallet size={16} /> Overall Summary
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <SummaryStat
                      label="Total Casuals"
                      value={overallTotalCasuals}
                    />
                    <SummaryStat
                      label="Total (KES)"
                      value={overallTotalAmount.toLocaleString()}
                      emphasis
                    />
                  </div>
                </div>
              )}

              {/* Reason for Amendment */}
              {isAmendment && (
                <div>
                  <h2 className="mb-4 flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                    <History size={16} /> Reason for Amendment
                  </h2>
                  <textarea
                    className="rounded-control h-20 w-full resize-none border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 py-3 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
                    placeholder="Explain what changed and why..."
                    value={reason}
                    required
                    onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                      setReason(e.target.value)
                    }
                  />
                </div>
              )}

              {/* Submit Button */}
              <div className="mt-4">
                <button
                  type="submit"
                  disabled={buttonDisabled}
                  className="rounded-control flex w-full cursor-pointer items-center justify-center gap-2 border-none bg-slate-900 py-4 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(225,29,72,0.3)] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Proceed to Review
                  <ArrowRight className="h-4 w-4" />
                </button>
                <p className="mt-3 text-center text-xs text-[#7c5a5a]">
                  All fields are required to proceed.
                </p>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Helper Components ----

// The sections to pick from, grouped by area: an area with sections of its
// own (Ruiru) gets a heading, and areas that are a single place (Imaara,
// Galleria, ...) share one "Other locations" group. Searchable once the
// list is long.
function SectionPicker({
  sections,
  loading,
  selected,
  onToggle,
}: {
  sections: CasualSection[];
  loading: boolean;
  selected: string[];
  onToggle: (sectionName: string) => void;
}) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const matches = term
    ? sections.filter(
        (section) =>
          section.name.toLowerCase().includes(term) ||
          section.area.toLowerCase().includes(term),
      )
    : sections;

  const byArea = new Map<string, CasualSection[]>();
  for (const section of sections) {
    byArea.set(section.area, [...(byArea.get(section.area) ?? []), section]);
  }
  const isSinglePlace = (area: string) => {
    const inArea = byArea.get(area) ?? [];
    return inArea.length === 1 && inArea[0].name === area;
  };
  const groups: { label: string; sections: CasualSection[] }[] = [];
  const others: CasualSection[] = [];
  for (const section of matches) {
    if (isSinglePlace(section.area)) {
      others.push(section);
      continue;
    }
    const group = groups.find((entry) => entry.label === section.area);
    if (group) group.sections.push(section);
    else groups.push({ label: section.area, sections: [section] });
  }
  if (others.length > 0) {
    groups.push({
      label: groups.length > 0 ? "Other locations" : "Locations",
      sections: others,
    });
  }

  // A bordered card that scrolls on its own once the list is long, so the
  // form doesn't grow by a screen of chips. The search stays at its top.
  const card =
    "rounded-surface max-h-[22rem] overflow-y-auto border border-[rgba(240,180,180,0.6)]";

  if (loading) {
    return (
      <div className={`${card} p-4`}>
        <div className="flex animate-pulse flex-wrap gap-2" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="rounded-control h-9 w-24 bg-rose-50" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={card}>
      {sections.length > 8 && (
        // Opaque so the chips scroll under it
        <div className="sticky top-0 z-10 bg-white px-4 pt-4 pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#a18080]" />
            <input
              type="search"
              aria-label="Search sections and locations"
              placeholder="Search sections and locations..."
              className="rounded-control h-10 w-full border border-[rgba(240,180,180,0.6)] bg-white/80 pr-3.5 pl-10 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      )}

      <div
        className={`flex flex-col gap-4 px-4 pb-4 ${sections.length > 8 ? "pt-1" : "pt-4"}`}
      >
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label}>
            <p className="mb-2 text-[11px] font-semibold tracking-[0.5px] text-[#a18080] uppercase">
              {group.label}
            </p>
            <div className="flex flex-wrap gap-2">
              {group.sections.map((section) => {
                const active = selected.includes(section.name);
                return (
                  <button
                    key={section.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggle(section.name)}
                    className={`rounded-control flex cursor-pointer items-center gap-1.5 border px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                      active
                        ? "border-rose-600 bg-rose-600 text-white"
                        : "border-[rgba(240,180,180,0.6)] bg-white/80 text-[#7c5a5a] hover:border-rose-300"
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {section.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {groups.length === 0 && (
          <p className="text-[13px] text-[#a18080]">
            {term
              ? `No section or location matches "${search.trim()}".`
              : "No sections or locations are set up yet - contact the admin for support."}
          </p>
        )}
      </div>
    </div>
  );
}

function SectionFieldset({
  section,
  engagementDays,
  totalAmount,
  ratePerDay,
  rateMissing,
  onRemove,
  onChange,
}: {
  section: CasualSectionFormData;
  engagementDays: number;
  totalAmount: number;
  ratePerDay: number;
  rateMissing: boolean;
  onRemove: () => void;
  onChange: <K extends keyof CasualSectionFormData>(
    field: K,
    value: CasualSectionFormData[K],
  ) => void;
}) {
  const invalidDateRange =
    !!section.periodFrom &&
    !!section.periodTo &&
    section.periodTo < section.periodFrom;

  return (
    <div className="rounded-surface border border-[rgba(240,180,180,0.5)] bg-white/70 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-[#1e1b1b]">
          {section.sectionName}
        </h3>
        <button
          type="button"
          onClick={onRemove}
          className="flex cursor-pointer items-center gap-1 text-[12px] font-medium text-rose-600 hover:text-rose-700"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </button>
      </div>
      {rateMissing && (
        <p className="mb-4 text-[13px] text-rose-600">
          No daily rate is set up for this section/location and department yet -
          contact the admin for support, or remove it.
        </p>
      )}

      <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
        <div className="flex flex-col gap-2">
          <label className="text-[13px] font-medium text-[#7c5a5a]">
            Number of Casuals <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min={1}
            className="rounded-control h-10 border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
            value={section.numberOfCasuals || ""}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              onChange("numberOfCasuals", Number(e.target.value))
            }
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-[13px] font-medium text-[#7c5a5a]">
            Period From <span className="text-red-500">*</span>
          </label>
          <DatePicker
            tone="rose"
            value={section.periodFrom}
            onChange={(v) => onChange("periodFrom", v)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-[13px] font-medium text-[#7c5a5a]">
            Period To <span className="text-red-500">*</span>
          </label>
          <DatePicker
            tone="rose"
            value={section.periodTo}
            onChange={(v) => onChange("periodTo", v)}
            minDate={section.periodFrom || undefined}
          />
        </div>
      </div>
      {invalidDateRange && (
        <p className="mt-2 text-xs font-medium text-red-500">
          Period To cannot be earlier than Period From.
        </p>
      )}

      <div className="mt-5 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label className="text-[13px] font-medium text-[#7c5a5a]">
            Justification <span className="text-red-500">*</span>
          </label>
          <textarea
            className="rounded-control h-20 resize-none border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 py-3 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
            placeholder="State the reason casual staff are required..."
            value={section.justification}
            required
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
              onChange("justification", e.target.value)
            }
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-[13px] font-medium text-[#7c5a5a]">
            PPEs Required <span className="text-red-500">*</span>
          </label>
          <textarea
            className="rounded-control h-20 resize-none border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 py-3 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
            placeholder="List the personal protective equipment required..."
            value={section.ppesRequired}
            required
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
              onChange("ppesRequired", e.target.value)
            }
          />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 max-sm:grid-cols-1">
        <div className="rounded-control border border-gray-100 bg-gray-50 px-3 py-3 text-center">
          <p className="text-[11px] text-[#7c5a5a]">Rate / Day</p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#1e1b1b]">
            KES {ratePerDay.toLocaleString()}
          </p>
        </div>
        <div className="rounded-control border border-gray-100 bg-gray-50 px-3 py-3 text-center">
          <p className="text-[11px] text-[#7c5a5a]">Engagement Days</p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#1e1b1b]">
            {engagementDays}
          </p>
        </div>
        <div className="rounded-control border border-l-[3px] border-gray-100 border-l-rose-700 bg-gray-50 px-3 py-3 text-center">
          <p className="text-[11px] text-[#7c5a5a]">Total (KES)</p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#1e1b1b] tabular-nums">
            {totalAmount.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}

// What an optional FormSelect shows, and offers, for no choice
const OPTIONAL_EMPTY_LABEL = "Not specified";

// The requisition forms' dropdown: the shared Select in the forms' rose tone,
// under a visible label
export function FormSelect({
  label,
  options,
  value,
  onChange,
  loading,
  optionLabel,
  optional = false,
}: FormSelectProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-medium text-[#7c5a5a]">
        {label}{" "}
        {optional ? (
          <span className="font-normal text-[#a18080]">(optional)</span>
        ) : (
          <span className="text-red-500">*</span>
        )}
      </label>
      <Select
        id={id}
        tone="rose"
        value={value}
        onChange={onChange}
        busy={loading}
        unlistedLabel={optionLabel ? optionLabel(value) : value}
        options={[
          ...(optional ? [{ value: "", label: OPTIONAL_EMPTY_LABEL }] : []),
          ...options.map((option) => ({
            value: option,
            label: optionLabel ? optionLabel(option) : option,
          })),
        ]}
      />
    </div>
  );
}
