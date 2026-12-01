"use client";

import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  FileText,
  Check,
  UserRound,
  CircleDollarSign,
  Lightbulb,
  Mail,
  ShieldCheck,
  CircleAlert,
  RotateCw,
  PencilLine,
  CalendarClock,
  UserRoundX,
} from "lucide-react";
import SubmittingOverlay from "../SubmittingOverlay";
import { useAlertStore } from "@/store/useAlertStore";
import { scrollPageToTop } from "@/utils/scrollPageToTop";
import SalaryAdvanceConfirmationModal from "./SalaryAdvanceConfirmationModal";
import { FormBanner } from "@/components/FormBanner";
import { SelectOption } from "@/components/Select";
import CustomDropdown from "./CustomDropDown";
import { RequestVerificationCode } from "@/serverActions/PublicServerActions/RequestVerificationCode";
import { VerifyAdvanceCode } from "@/serverActions/PublicServerActions/VerifyAdvanceCode";
import { GetAdvanceFormSession } from "@/serverActions/GetAdvanceFormSession";
import { EndAdvanceFormSession } from "@/serverActions/EndAdvanceFormSession";
import { SubmitAdvanceForm } from "@/serverActions/PublicServerActions/SubmitAdvanceForm";
import { GetAdvanceSubmissionWindow } from "@/serverActions/PublicServerActions/GetAdvanceSubmissionWindow";
import type { AdvanceSubmissionWindow } from "@/lib/salaryAdvanceWindow";
import SalaryAdvanceFormSkeleton from "../Skeletons/SalaryAdvanceFormSkeleton";
import SalaryAdvanceAlterationSection from "./SalaryAdvanceAlterationSection";
import SalaryAdvanceHistorySection from "./SalaryAdvanceHistorySection";
import EmailChangeRequestModal from "./EmailChangeRequestModal";
import { isAdvancePhoneRequired, isValidKenyanPhone } from "@/public/assets";

export interface SalaryAdvanceFormData {
  staffNumber: string;
  staffName: string;
  staffEmail: string;
  department: string;
  location: string;
  phoneNumber: string;
  requestAmount: string;
  installments: string;
  repaymentStartDate: string;
  requestType: string;
}

const InitialFormState: SalaryAdvanceFormData = {
  staffNumber: "",
  staffName: "",
  staffEmail: "",
  department: "",
  location: "",
  phoneNumber: "",
  requestAmount: "",
  installments: "",
  repaymentStartDate: "",
  requestType: "",
};

// Define these arrays
const INSTALLMENT_OPTIONS: SelectOption[] = [
  { label: "One", value: "1" },
  { label: "Two", value: "2" },
  { label: "Three", value: "3" },
];

const REQUEST_TYPE_OPTIONS: SelectOption[] = [
  { label: "One-off", value: "oneoff" },
  { label: "Continuous", value: "continuous" },
];

const RESEND_COOLDOWN_SECONDS = 60;
const CODE_LENGTH = 6;
const CODE_SLOTS = Array.from({ length: CODE_LENGTH }, (_, index) => index);

const VERIFICATION_STEPS = [
  {
    title: "Verify your email",
    detail: "We send a 6-digit code to the address on your staff record.",
  },
  {
    title: "Submit or modify a request",
    detail:
      "Apply for a new advance, or adjust an eligible existing one — no need to verify twice.",
  },
  {
    title: "HR & Finance review",
    detail: "You'll be notified by email as your request is processed.",
  },
];

// shortLabel is shown on phones, where the full labels would wrap
const MODE_OPTIONS: {
  value: "submit" | "alter" | "history";
  label: string;
  shortLabel: string;
}[] = [
  { value: "submit", label: "Submit New Request", shortLabel: "New" },
  { value: "alter", label: "Modify Existing Request", shortLabel: "Modify" },
  { value: "history", label: "My Request History", shortLabel: "History" },
];

function applyStaffSession(
  staff: {
    staffNumber: string;
    staffName: string;
    staffEmail: string;
    department: string;
    location: string;
  },
  updateField: <K extends keyof SalaryAdvanceFormData>(
    field: K,
    value: SalaryAdvanceFormData[K],
  ) => void,
) {
  updateField("staffNumber", staff.staffNumber);
  updateField("staffName", staff.staffName);
  updateField("staffEmail", staff.staffEmail);
  updateField("department", staff.department);
  updateField("location", staff.location);
}

// Shown in place of the form outside the monthly submission window, or if
// the window couldn't be loaded. Never mentions extensions.
function SubmissionsClosedNotice({
  reopensOn,
  loadFailed,
  onShowHistory,
  onShowAlter,
}: {
  reopensOn?: string;
  loadFailed: boolean;
  onShowHistory: () => void;
  onShowAlter: () => void;
}) {
  if (loadFailed) {
    return (
      <div className="rounded-surface flex items-start gap-3 border border-rose-200 bg-rose-50 px-6 py-6 text-rose-700">
        <CircleAlert size={18} className="mt-0.5 shrink-0" />
        <p className="text-sm leading-relaxed">
          We couldn&apos;t load the request form. Refresh the page to try again,
          or contact HR if this keeps happening.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-surface border border-white/85 bg-white/65 px-6 py-10 text-center shadow-[0_24px_48px_rgba(160,60,60,0.10)] sm:px-8">
      <div className="rounded-surface mx-auto mb-4 flex h-12 w-12 items-center justify-center bg-rose-50 text-rose-600">
        <CalendarClock size={22} />
      </div>
      <h2 className="mb-2 text-lg font-semibold text-slate-900">
        Submissions for this month have closed
      </h2>
      <p className="mx-auto mb-6 max-w-md text-sm leading-relaxed text-slate-500">
        New salary advance requests can be submitted from the 1st to the 10th of
        each month.
        {reopensOn && (
          <>
            {" "}
            You can submit your next request from{" "}
            <span className="font-semibold text-slate-800">{reopensOn}</span>.
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onShowHistory}
          className="rounded-control cursor-pointer bg-slate-900 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800"
        >
          View my request history
        </button>
        <button
          type="button"
          onClick={onShowAlter}
          className="rounded-control cursor-pointer border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          Modify an existing request
        </button>
      </div>
    </div>
  );
}

function StaffInfoField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[13px] font-medium text-[#7c5a5a]">
        {label} <span className="text-red-500">*</span>
      </label>
      <div className="rounded-control flex h-10 w-full cursor-not-allowed items-center border border-[rgba(240,180,180,0.6)] bg-gray-100 px-3.5 text-sm text-slate-700 select-none">
        {value}
      </div>
    </div>
  );
}

export default function SalaryAdvanceClient() {
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState<"submit" | "alter" | "history">("submit");
  const [checkingSession, setCheckingSession] = useState(true);
  const [verifyStage, setVerifyStage] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [verifyError, setVerifyError] = useState("");
  const [resendSecondsLeft, setResendSecondsLeft] = useState(0);
  const [formData, setFormData] =
    useState<SalaryAdvanceFormData>(InitialFormState);
  const [submitting, setSubmitting] = useState(false);
  const [phoneNumberConfirm, setPhoneNumberConfirm] = useState("");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [confirmingEndSession, setConfirmingEndSession] = useState(false);
  const [emailChangeOpen, setEmailChangeOpen] = useState(false);
  const triggerAlert = useAlertStore((state) => state.triggerAlert);

  const codeInputsRef = useRef<(HTMLInputElement | null)[]>([]);
  // Tracks the last complete code we auto-submitted, so a failed attempt
  // isn't retried on every render.
  const autoSubmittedCodeRef = useRef("");
  // Mirrors `code` synchronously (state updates apply on next render), so
  // handlers that fire focus events right after setCode see the current
  // value instead of a stale closure.
  const codeRef = useRef("");

  const updateCode = (next: string) => {
    codeRef.current = next;
    setCode(next);
  };

  // Whether new requests are open this month, and the allowed repayment
  // start dates — both decided on the server in Nairobi time and re-checked
  // by SubmitAdvanceForm. null until loaded, or if loading failed.
  const [submissionWindow, setSubmissionWindow] =
    useState<AdvanceSubmissionWindow | null>(null);
  const [windowLoadFailed, setWindowLoadFailed] = useState(false);

  const loadSubmissionWindow = async () => {
    try {
      setSubmissionWindow(await GetAdvanceSubmissionWindow());
      setWindowLoadFailed(false);
    } catch (error) {
      console.error("Error loading the salary advance window:", error);
      setSubmissionWindow(null);
      setWindowLoadFailed(true);
    }
  };

  const updateField = <K extends keyof SalaryAdvanceFormData>(
    field: K,
    value: SalaryAdvanceFormData[K],
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Continuous requests are always repaid in a single installment, so the
  // installments field is locked to "1" and hidden as soon as this is chosen;
  // switching back to one-off clears it so the user picks explicitly again.
  // Either way the phone fields hide, so they're cleared too.
  // A continuous request has no start date to pick: it starts on the next
  // 25th (the server decides that too), so it's set here only to show it.
  const handleRequestTypeChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      requestType: value,
      installments: value === "continuous" ? "1" : "",
      repaymentStartDate:
        value === "continuous"
          ? (submissionWindow?.repaymentStartOptions[0]?.value ?? "")
          : "",
      phoneNumber: "",
    }));
    setPhoneNumberConfirm("");
  };

  // The phone fields only show for multi-installment requests; clear them
  // when they hide so a stale, unconfirmed number never lingers in the form.
  const handleInstallmentsChange = (value: string) => {
    const keepPhone = isAdvancePhoneRequired(value);
    setFormData((prev) => ({
      ...prev,
      installments: value,
      phoneNumber: keepPhone ? prev.phoneNumber : "",
    }));
    if (!keepPhone) setPhoneNumberConfirm("");
  };

  const phoneRequired = isAdvancePhoneRequired(formData.installments);

  // On mount, check whether the user already has a valid verified form session,
  // so they don't have to re-verify their email if they refresh mid-form.
  useEffect(() => {
    (async () => {
      const [session] = await Promise.all([
        GetAdvanceFormSession(),
        loadSubmissionWindow(),
      ]);
      if (session) {
        applyStaffSession(session, updateField);
        setStep(2);
      }
      setCheckingSession(false);
    })();
  }, []);

  // Resend cooldown countdown
  useEffect(() => {
    if (resendSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setResendSecondsLeft((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSecondsLeft]);

  const requiredFields: (keyof SalaryAdvanceFormData)[] = [
    "staffNumber",
    "staffName",
    "staffEmail",
    "department",
    "location",
    "requestAmount",
    "installments",
    "repaymentStartDate",
    "requestType",
  ];
  const isFormValid =
    requiredFields.every((field) => formData[field]) &&
    (!phoneRequired ||
      (isValidKenyanPhone(formData.phoneNumber) &&
        formData.phoneNumber === phoneNumberConfirm)) &&
    policyAccepted;

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setVerifyError("");

    try {
      const response = await RequestVerificationCode(email);

      if (response.type === "error") throw new Error(response.message);

      updateCode("");
      autoSubmittedCodeRef.current = "";
      setVerifyStage("code");
      setResendSecondsLeft(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      if (error instanceof Error) setVerifyError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (resendSecondsLeft > 0 || submitting) return;
    setSubmitting(true);
    setVerifyError("");

    try {
      const response = await RequestVerificationCode(email);
      if (response.type === "error") throw new Error(response.message);
      updateCode("");
      autoSubmittedCodeRef.current = "";
      setResendSecondsLeft(RESEND_COOLDOWN_SECONDS);
      focusCodeInput(0);
    } catch (error) {
      if (error instanceof Error) setVerifyError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const verifyCode = async (submittedCode: string) => {
    if (submitting) return;
    setSubmitting(true);
    setVerifyError("");

    try {
      const response = await VerifyAdvanceCode(email, submittedCode);

      if (response.type === "error") throw new Error(response.message);

      if (response.staff) {
        applyStaffSession(response.staff, updateField);
      }

      setStep(2);
    } catch (error) {
      if (error instanceof Error) setVerifyError(error.message);
      // Clear the boxes so the next attempt starts from a clean slate.
      updateCode("");
      autoSubmittedCodeRef.current = "";
      codeInputsRef.current[0]?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < CODE_LENGTH) return;
    autoSubmittedCodeRef.current = code;
    verifyCode(code);
  };

  const focusCodeInput = (index: number) => {
    const clamped = Math.min(Math.max(index, 0), CODE_LENGTH - 1);
    const target = codeInputsRef.current[clamped];
    target?.focus();
    target?.select();
  };

  // The code is always filled left to right, so it never has gaps — clicking
  // ahead of the next empty box just lands on that box instead. Reads from
  // codeRef (not the `code` state) because this can fire synchronously right
  // after updateCode(), before the component has re-rendered with the new
  // value.
  const handleDigitFocus = (index: number) => {
    if (index > codeRef.current.length) focusCodeInput(codeRef.current.length);
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const digits = rawValue.replace(/\D/g, "");

    if (!digits) {
      updateCode(
        codeRef.current.slice(0, index) + codeRef.current.slice(index + 1),
      );
      return;
    }

    updateCode(
      (
        codeRef.current.slice(0, index) +
        digits +
        codeRef.current.slice(index + digits.length)
      ).slice(0, CODE_LENGTH),
    );

    focusCodeInput(index + digits.length);
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      e.preventDefault();
      updateCode(
        codeRef.current.slice(0, index - 1) + codeRef.current.slice(index),
      );
      focusCodeInput(index - 1);
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusCodeInput(index - 1);
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      focusCodeInput(index + 1);
    }
  };

  const handleCodePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH);
    if (!digits) return;
    e.preventDefault();
    updateCode(digits);
    focusCodeInput(digits.length);
  };

  // Submit as soon as the last digit lands — typing or pasting.
  useEffect(() => {
    if (step !== 1 || verifyStage !== "code") return;
    if (code.length !== CODE_LENGTH) return;
    if (autoSubmittedCodeRef.current === code) return;
    autoSubmittedCodeRef.current = code;
    verifyCode(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step, verifyStage]);

  // Drop the caret into the first box when the code stage opens.
  useEffect(() => {
    if (step !== 1 || verifyStage !== "code") return;
    codeInputsRef.current[0]?.focus();
  }, [step, verifyStage]);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const response = await SubmitAdvanceForm(formData);

      triggerAlert(response.type, response.message);

      if (response.type === "success") {
        // Keep the staff info pulled from the session (staff number, name,
        // email, department, location) so it stays visible for the next
        // request; only the fields the staff member actually filled in
        // reset. Phone number is re-entered (and re-confirmed) every time
        // rather than carried over, since a stale or mistyped number here
        // would misdirect repayment follow-up.
        setFormData((prev) => ({
          ...InitialFormState,
          staffNumber: prev.staffNumber,
          staffName: prev.staffName,
          staffEmail: prev.staffEmail,
          department: prev.department,
          location: prev.location,
        }));
        setPhoneNumberConfirm("");
      } else {
        // The deadline may have passed since the form loaded; swap the form
        // for the closed notice if so
        await loadSubmissionWindow();
      }

      setStep(2);
    } catch (error) {
      if (error instanceof Error) {
        console.error("Error while trying to submit a salary advance:", error);
        triggerAlert("error", error.toString());
        setStep(2);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Ends the short-lived verification session (not the portal login) and
  // returns to step 1, e.g. so a different staff member can verify on a
  // shared device.
  const handleEndSession = async () => {
    await EndAdvanceFormSession();
    setFormData(InitialFormState);
    setPhoneNumberConfirm("");
    setMode("submit");
    setEmail("");
    updateCode("");
    autoSubmittedCodeRef.current = "";
    setVerifyStage("email");
    setVerifyError("");
    setPolicyAccepted(false);
    setConfirmingEndSession(false);
    setStep(1);
  };

  return (
    <div className="relative flex-1 p-4">
      {submitting && <SubmittingOverlay />}

      {emailChangeOpen && (
        <EmailChangeRequestModal
          isOpen={emailChangeOpen}
          onClose={() => setEmailChangeOpen(false)}
          defaults={{
            staffNumber: formData.staffNumber,
            staffName: formData.staffName,
            department: formData.department,
          }}
        />
      )}

      {step === 3 && (
        <SalaryAdvanceConfirmationModal
          formData={formData}
          onBack={() => {
            setStep(2);
            scrollPageToTop();
          }}
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      )}

      {/* STEP 1: Email + Code Verification */}
      {step === 1 && checkingSession && <SalaryAdvanceFormSkeleton />}

      {step === 1 && !checkingSession && (
        <div className="animate-rise mx-auto flex min-h-[70vh] w-full max-w-5xl items-center py-6 sm:py-10">
          <div className="w-full">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
              {/* ── Context panel ── */}
              <div className="order-2 lg:order-1">
                <div className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-rose-700 uppercase">
                  <ShieldCheck size={13} />
                  Secure verification
                </div>

                <h1 className="mb-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.1]">
                  Salary Advance <span className="text-rose-700">Request</span>
                </h1>

                <p className="mb-7 max-w-md text-[15px] leading-relaxed text-slate-500">
                  Before you fill in the form, we need to confirm it&apos;s
                  really you. Verification uses the personal email address HR
                  registered during your onboarding.
                </p>

                <ol className="mb-7 flex flex-col gap-4">
                  {VERIFICATION_STEPS.map((item, index) => (
                    <li key={item.title} className="flex items-start gap-3.5">
                      <span
                        className={`rounded-compact flex h-7 w-7 shrink-0 items-center justify-center text-[11px] font-bold ring-1 ${
                          index === 0
                            ? "bg-rose-600 text-white ring-rose-300"
                            : "bg-white text-slate-400 ring-slate-200"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {item.title}
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-slate-500">
                          {item.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="rounded-surface flex max-w-md items-start gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                  <Lightbulb size={16} className="mt-0.5 shrink-0" />
                  <p className="text-xs leading-relaxed">
                    Verification requires access to that mailbox. If you no
                    longer have access to it, contact HR to update your records
                    before requesting a salary advance.
                  </p>
                </div>

                {submissionWindow && !submissionWindow.isOpen && (
                  <div className="rounded-surface mt-3 flex max-w-md items-start gap-3 border border-slate-200 bg-white px-4 py-3 text-slate-700">
                    <CalendarClock size={16} className="mt-0.5 shrink-0" />
                    <p className="text-xs leading-relaxed">
                      New requests can be submitted from the 1st to the 10th of
                      each month, and open again on {submissionWindow.reopensOn}
                      . You can still verify to view your request history or
                      modify an existing request.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setEmailChangeOpen(true)}
                  className="rounded-compact mt-4 flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                >
                  <Mail size={13} />
                  Need to change your email on record?
                </button>
              </div>

              {/* ── Verification card ── */}
              <div className="relative order-1 lg:order-2">
                <div className="rounded-surface border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                  {/* Stage progress */}
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex flex-1 gap-1.5">
                      <span className="h-1 flex-1 rounded-full bg-rose-600" />
                      <span
                        className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                          verifyStage === "code"
                            ? "bg-rose-600"
                            : "bg-slate-200"
                        }`}
                      />
                    </div>
                    <span className="shrink-0 text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">
                      Step {verifyStage === "code" ? 2 : 1} of 2
                    </span>
                  </div>

                  <div className="rounded-control mb-5 flex h-11 w-11 items-center justify-center bg-rose-600 text-white">
                    {verifyStage === "code" ? (
                      <ShieldCheck size={20} />
                    ) : (
                      <Mail size={20} />
                    )}
                  </div>

                  {verifyStage === "email" ? (
                    <>
                      <h2 className="mb-2 text-2xl font-semibold tracking-tight text-slate-900">
                        Verify your identity
                      </h2>
                      <p className="mb-6 text-sm leading-relaxed text-slate-500">
                        Enter the email address registered by HR during your
                        onboarding and we&apos;ll send you a 6-digit code.
                      </p>

                      {verifyError && (
                        <div
                          role="alert"
                          className="rounded-surface mb-5 flex items-start gap-2.5 border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700"
                        >
                          <CircleAlert size={16} className="mt-0.5 shrink-0" />
                          <p className="text-[13px] leading-relaxed">
                            {verifyError}
                          </p>
                        </div>
                      )}

                      <form
                        onSubmit={handleRequestCode}
                        className="flex flex-col gap-5"
                      >
                        <div>
                          <label
                            htmlFor="advance-email"
                            className="mb-2 block text-[13px] font-medium text-slate-600"
                          >
                            Email address{" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Mail
                              size={18}
                              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              id="advance-email"
                              type="email"
                              required
                              autoFocus
                              autoComplete="email"
                              className="rounded-surface h-13 w-full border border-slate-200 bg-white pr-4 pl-11 text-sm text-slate-900 transition-all duration-200 outline-none placeholder:text-slate-400 focus:border-rose-400 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.12)]"
                              placeholder="you@example.com"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                            />
                          </div>
                          <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-slate-400">
                            <Lightbulb size={13} className="mt-0.5 shrink-0" />
                            This is likely the address where you receive your
                            payslips.
                          </p>
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className="group rounded-surface flex w-full cursor-pointer items-center justify-center gap-2 bg-rose-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-rose-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {submitting ? "Sending code..." : "Send my code"}
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        </button>
                      </form>
                    </>
                  ) : (
                    <>
                      <h2 className="mb-2 text-2xl font-semibold tracking-tight text-slate-900">
                        Enter your code
                      </h2>
                      <p className="mb-6 text-sm leading-relaxed text-slate-500">
                        If{" "}
                        <span className="font-semibold text-slate-800">
                          {email}
                        </span>{" "}
                        is in our records, a 6-digit code is on its way. It
                        expires in 10 minutes.
                      </p>

                      {verifyError && (
                        <div
                          role="alert"
                          className="rounded-surface mb-5 flex items-start gap-2.5 border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700"
                        >
                          <CircleAlert size={16} className="mt-0.5 shrink-0" />
                          <p className="text-[13px] leading-relaxed">
                            {verifyError}
                          </p>
                        </div>
                      )}

                      <form
                        onSubmit={handleVerifyCode}
                        className="flex flex-col gap-5"
                      >
                        <div className="flex items-center gap-2 sm:gap-2.5">
                          {CODE_SLOTS.map((slot) => (
                            <input
                              key={slot}
                              ref={(el) => {
                                codeInputsRef.current[slot] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              autoComplete={
                                slot === 0 ? "one-time-code" : "off"
                              }
                              maxLength={1}
                              aria-label={`Verification code digit ${slot + 1}`}
                              value={code[slot] ?? ""}
                              onChange={(e) =>
                                handleDigitChange(slot, e.target.value)
                              }
                              onKeyDown={(e) => handleDigitKeyDown(slot, e)}
                              onFocus={() => handleDigitFocus(slot)}
                              onPaste={handleCodePaste}
                              className={`rounded-surface h-14 w-full min-w-0 border bg-white text-center text-xl font-semibold text-slate-900 transition-all duration-200 outline-none focus:border-rose-400 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.12)] ${
                                code[slot]
                                  ? "border-rose-300"
                                  : "border-slate-200"
                              }`}
                            />
                          ))}
                        </div>

                        <button
                          type="submit"
                          disabled={submitting || code.length < CODE_LENGTH}
                          className="group rounded-surface flex w-full cursor-pointer items-center justify-center gap-2 bg-rose-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-rose-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {submitting ? "Verifying..." : "Verify & proceed"}
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        </button>
                      </form>

                      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyStage("email");
                            updateCode("");
                            autoSubmittedCodeRef.current = "";
                            setVerifyError("");
                          }}
                          className="rounded-compact flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                        >
                          <PencilLine size={13} />
                          Change email
                        </button>
                        <button
                          type="button"
                          onClick={handleResendCode}
                          disabled={resendSecondsLeft > 0 || submitting}
                          className="rounded-compact flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
                        >
                          <RotateCw size={13} />
                          {resendSecondsLeft > 0
                            ? `Resend in ${resendSecondsLeft}s`
                            : "Resend code"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-10 text-center text-xs text-slate-400">
              Having trouble? Contact the HR Department for assistance.
            </p>
          </div>
        </div>
      )}

      {/* STEP 2: Main Form */}
      {step === 2 && (
        <div className="relative z-10 mx-auto max-w-225">
          <FormBanner type="advance" />
          <header className="mb-6">
            <h1 className="m-0 text-2xl font-semibold tracking-[-0.5px] text-[#1e1b1b]">
              Salary Advance Request
            </h1>
            <p className="mt-1 text-[14px] text-[#7c5a5a]">
              {mode === "submit" && "Enter your salary advance details below."}
              {mode === "alter" &&
                "Adjust an eligible, active salary advance request."}
              {mode === "history" &&
                "Review your past and current salary advance requests."}
            </p>
          </header>

          <button
            type="button"
            onClick={() => setEmailChangeOpen(true)}
            className="rounded-compact mb-4 flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          >
            <Mail size={13} />
            Request an email change
          </button>

          <div
            role="tablist"
            aria-label="Salary advance action"
            className="rounded-surface mb-6 flex border border-slate-200 bg-slate-100 p-1 sm:inline-flex"
          >
            {MODE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={mode === option.value}
                onClick={() => setMode(option.value)}
                className={`rounded-control flex-1 cursor-pointer px-3 py-2 text-[13px] font-semibold whitespace-nowrap transition-all sm:flex-none sm:px-4 ${
                  mode === option.value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span className="sm:hidden">{option.shortLabel}</span>
                <span className="hidden sm:inline">{option.label}</span>
              </button>
            ))}
          </div>

          {mode === "alter" && <SalaryAdvanceAlterationSection />}

          {mode === "history" && <SalaryAdvanceHistorySection />}

          {mode === "submit" && !submissionWindow?.isOpen && (
            <SubmissionsClosedNotice
              reopensOn={submissionWindow?.reopensOn}
              loadFailed={windowLoadFailed}
              onShowHistory={() => setMode("history")}
              onShowAlter={() => setMode("alter")}
            />
          )}

          {mode === "submit" && submissionWindow?.isOpen && (
            <div className="rounded-surface border border-white/85 bg-white/65 px-6 py-8 shadow-[0_24px_48px_rgba(160,60,60,0.10)] sm:px-8">
              <form
                className="flex flex-col gap-8"
                onSubmit={(e) => {
                  e.preventDefault();
                  setStep(3);
                  scrollPageToTop();
                }}
              >
                {/* Employee Information */}
                <div>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                      <UserRound size={16} /> Staff Information
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        if (!confirmingEndSession) {
                          setConfirmingEndSession(true);
                          return;
                        }
                        handleEndSession();
                      }}
                      onBlur={() => setConfirmingEndSession(false)}
                      className={`rounded-compact flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        confirmingEndSession
                          ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                          : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      }`}
                    >
                      <UserRoundX size={13} />
                      {confirmingEndSession
                        ? "End session and start over?"
                        : "Not you?"}
                    </button>
                  </div>
                  <p className="mb-4 text-xs text-slate-500">
                    Your staff details were verified against your record and
                    can&apos;t be edited here. Contact HR if anything is
                    incorrect.
                  </p>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <StaffInfoField
                      label="Staff Number"
                      value={formData.staffNumber}
                    />
                    <StaffInfoField
                      label="Staff Name"
                      value={formData.staffName}
                    />
                    <StaffInfoField
                      label="Staff Email"
                      value={formData.staffEmail}
                    />
                    <StaffInfoField
                      label="Department"
                      value={formData.department}
                    />
                    <StaffInfoField
                      label="Location"
                      value={formData.location}
                    />
                  </div>
                </div>

                <hr className="border-[rgba(240,180,180,0.6)]" />

                {/* Advance Details */}
                <div>
                  <h2 className="mb-5 flex items-center gap-2 text-[13px] font-semibold tracking-[0.5px] text-rose-600 uppercase">
                    <CircleDollarSign size={16} /> Advance Details
                  </h2>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <label className="text-[13px] font-medium text-[#7c5a5a]">
                        Request Amount <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        className="rounded-control h-10 border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
                        value={formData.requestAmount}
                        onChange={(e) =>
                          updateField("requestAmount", e.target.value)
                        }
                      />
                    </div>

                    {/* Request Type Dropdown */}
                    <CustomDropdown
                      label="Request Type"
                      options={REQUEST_TYPE_OPTIONS}
                      value={formData.requestType}
                      onChange={handleRequestTypeChange}
                    />

                    {/* Repayment always starts on a 25th: a one-off picks one
                      of the next two, a continuous request takes the next. */}
                    {formData.requestType === "continuous" ? (
                      <div className="flex flex-col gap-2">
                        <label className="text-[13px] font-medium text-[#7c5a5a]">
                          Repayment Starts
                        </label>
                        <div className="rounded-control flex h-10 items-center border border-[rgba(240,180,180,0.6)] bg-gray-100 px-3.5 text-[13px] text-slate-600">
                          Deductions start on{" "}
                          {submissionWindow?.repaymentStartOptions[0]?.label}.
                        </div>
                      </div>
                    ) : (
                      formData.requestType === "oneoff" && (
                        <CustomDropdown
                          label="Repayment Start Date"
                          options={(
                            submissionWindow?.repaymentStartOptions ?? []
                          ).map((option) => ({
                            label: option.label,
                            value: option.value,
                          }))}
                          value={formData.repaymentStartDate}
                          onChange={(v) => updateField("repaymentStartDate", v)}
                        />
                      )
                    )}

                    {/* Installments: only shown once a request type is chosen;
                      continuous requests skip straight to a locked-at-one note. */}
                    {formData.requestType === "continuous" ? (
                      <div className="flex flex-col gap-2">
                        <label className="text-[13px] font-medium text-[#7c5a5a]">
                          No. of Installments
                        </label>
                        <div className="rounded-control flex h-10 items-center border border-[rgba(240,180,180,0.6)] bg-gray-100 px-3.5 text-[13px] text-slate-600">
                          Continuous requests are repaid in a single
                          installment.
                        </div>
                      </div>
                    ) : (
                      formData.requestType === "oneoff" && (
                        <CustomDropdown
                          label="No. of Installments"
                          options={INSTALLMENT_OPTIONS}
                          value={formData.installments}
                          onChange={handleInstallmentsChange}
                        />
                      )
                    )}
                  </div>
                  {/* Phone number: only collected for multi-installment
                    requests, so HR/Finance can follow up on repayment. */}
                  {phoneRequired && (
                    <>
                      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                        <div className="flex flex-col gap-2">
                          <label className="text-[13px] font-medium text-[#7c5a5a]">
                            Phone Number <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="tel"
                            inputMode="tel"
                            required
                            placeholder="07XX XXX XXX"
                            className="rounded-control h-10 border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
                            value={formData.phoneNumber}
                            onChange={(e) =>
                              updateField("phoneNumber", e.target.value)
                            }
                          />
                          {formData.phoneNumber &&
                            !isValidKenyanPhone(formData.phoneNumber) && (
                              <p className="text-[11.5px] text-rose-600">
                                Enter a valid Kenyan number, e.g. 07XXXXXXXX or
                                +2547XXXXXXXX.
                              </p>
                            )}
                        </div>
                        <div className="flex flex-col gap-2">
                          <label className="text-[13px] font-medium text-[#7c5a5a]">
                            Confirm Phone Number{" "}
                            <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="tel"
                            inputMode="tel"
                            required
                            placeholder="Re-enter your phone number"
                            className="rounded-control h-10 border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]"
                            value={phoneNumberConfirm}
                            onChange={(e) =>
                              setPhoneNumberConfirm(e.target.value)
                            }
                          />
                          {phoneNumberConfirm &&
                            formData.phoneNumber !== phoneNumberConfirm && (
                              <p className="text-[11.5px] text-rose-600">
                                Phone numbers don&apos;t match.
                              </p>
                            )}
                        </div>
                      </div>
                      <div className="rounded-surface mt-4 flex items-start gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                        <Lightbulb size={16} className="mt-0.5 shrink-0" />
                        <p className="text-xs leading-relaxed">
                          Make sure the above number is correct and belongs to
                          you - HR and Finance may use it if salary advance
                          disbursement to the phone number via M-PESA is
                          applicable. An incorrect or third-party number may
                          delay or invalidate your advance.
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {/* Policy & Disclaimer */}
                <div className="rounded-surface mt-4 bg-red-50/30 p-6 text-sm text-slate-700 shadow-inner">
                  <h4 className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
                    <FileText size={18} /> Salary Advance Policy Guidelines
                  </h4>
                  <p className="mb-3">
                    To ensure efficient financial management and compliance, all
                    requests for salary advances will be required to adhere to
                    the following guidelines:
                  </p>
                  <ul className="mb-5 list-inside list-disc space-y-1.5 pl-2 text-[13px]">
                    <li>
                      <strong>Processing Schedule:</strong> Salary advance
                      requests will be processed once per month, specifically by
                      the 15th of each month. Repayment deductions are made on
                      the 25th.
                    </li>
                    <li>
                      <strong>Submission Deadline:</strong> Requests must be
                      submitted between the 1st and the 10th of the month.
                      Submissions close after the 10th and reopen on the 1st of
                      the following month.
                    </li>
                    <li>
                      <strong>Repayment Start:</strong> Deductions are made on
                      the 25th. A one-off request starts on either of the next
                      two 25ths; a continuous request starts on the next one.
                    </li>
                    <li>
                      <strong>Legal Compliance:</strong> All salary advances
                      must be processed in strict alignment with the one-third
                      (1/3) rule.
                    </li>
                    <li>
                      <strong>Repayment Terms:</strong> The maximum repayment
                      period for any salary advance is three(3) months, also
                      subject to the strict adherence of the one-third (1/3)
                      rule.
                    </li>
                    <li>
                      <strong>Limitation:</strong> A new request cannot be
                      submitted until the repayment installments of any active
                      advance are fully complete, or an active continuous
                      deduction has been ended.
                    </li>
                    <li>
                      <strong>Alterations:</strong> From &quot;Modify Existing
                      Request&quot; above, a request&apos;s amount can be
                      changed while it&apos;s pending review, an active one-off
                      request&apos;s remaining installments reduced, and an
                      active continuous deduction lowered, raised (with HR
                      approval) or ended - no new submission needed.
                    </li>
                    {phoneRequired && (
                      <li>
                        <strong>Contact Number:</strong> For advances repaid
                        over more than one installment, you must provide a valid
                        phone number that belongs to you, hereby authorizing
                        Hotpoint Appliances Limited to use it solely for the
                        processing and disbursement of your salary advance
                        request via M-Pesa in accordance with the salary advance
                        policy.
                      </li>
                    )}
                  </ul>

                  <label className="rounded-control flex cursor-pointer items-start gap-3 p-4 transition-all hover:bg-red-50">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${policyAccepted ? "border-rose-500 bg-rose-500 text-white" : "border-slate-300 bg-white"}`}
                    >
                      {policyAccepted && (
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      )}
                    </span>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={policyAccepted}
                      onChange={(e) => setPolicyAccepted(e.target.checked)}
                    />
                    <span className="text-[13px] leading-tight font-medium">
                      I hereby acknowledge that I have read and fully understood
                      the Salary Advance Policy and agree to comply with all
                      provisions contained therein.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={!isFormValid}
                  className="rounded-control flex w-full cursor-pointer items-center justify-center gap-2 bg-slate-900 py-4 font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Proceed to Confirmation
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
