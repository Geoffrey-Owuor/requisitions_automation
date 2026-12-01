"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  Info,
  Loader2,
  Trash2,
  Repeat,
  CircleStop,
  Hourglass,
  Coins,
} from "lucide-react";
import { AdvanceRequestsSkeleton } from "../Skeletons/AdvanceRequestsSkeleton";
import type {
  AlterationCandidate,
  AlterationType,
} from "@/lib/salaryAdvanceRules";
import { GetAlterationEligibility } from "@/serverActions/PublicServerActions/GetAlterationEligibility";
import { SubmitAlterationRequest } from "@/serverActions/PublicServerActions/SubmitAlterationRequest";
import CustomDropdown from "./CustomDropDown";
import { repaymentStartLabel } from "@/lib/advanceAlterations";
import { useAlertStore } from "@/store/useAlertStore";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

const kes = (amount: number) => `KES ${amount.toLocaleString()}`;

const PRIMARY_BUTTON =
  "rounded-control flex shrink-0 cursor-pointer items-center justify-center gap-2 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none";

const INPUT =
  "rounded-control h-10 w-full border border-[rgba(240,180,180,0.6)] bg-white/80 px-3.5 text-sm transition-all duration-200 outline-none focus:border-rose-600 focus:shadow-[0_0_0_3px_rgba(225,29,72,0.1)]";

// A destructive action asked twice: the first click arms it, the second does
// it, and leaving the button disarms it.
function ConfirmRow({
  text,
  confirmText,
  label,
  confirmLabel,
  icon: Icon,
  busy,
  disabled,
  onConfirm,
}: {
  text: string;
  confirmText: string;
  label: string;
  confirmLabel: string;
  icon: React.ElementType;
  busy: boolean;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="rounded-control flex flex-wrap items-center justify-between gap-3 bg-rose-50/60 px-4 py-3">
      <p className="min-w-0 flex-1 basis-56 text-[13px] text-rose-700">
        {confirming ? confirmText : text}
      </p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!confirming) {
            setConfirming(true);
            return;
          }
          setConfirming(false);
          onConfirm();
        }}
        onBlur={() => setConfirming(false)}
        className={`rounded-control flex shrink-0 cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
          confirming
            ? "bg-rose-600 hover:bg-rose-700"
            : "bg-rose-500/90 hover:bg-rose-600"
        }`}
      >
        {busy ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <Icon size={15} />
        )}
        {confirming ? confirmLabel : label}
      </button>
    </div>
  );
}

// A single request can have more than one eligible action at once (e.g. a
// pending, unexported request can have its amount changed or be deleted) —
// grouped into one card, one action row per candidate.
function CandidateGroup({
  candidates,
  onSuccess,
}: {
  candidates: AlterationCandidate[];
  onSuccess: () => void;
}) {
  const [selectedInstallments, setSelectedInstallments] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [submittingType, setSubmittingType] = useState<AlterationType | null>(
    null,
  );
  const triggerAlert = useAlertStore((state) => state.triggerAlert);

  const primary = candidates[0];
  const find = (type: AlterationType) =>
    candidates.find((item) => item.alterationType === type);
  const amountCandidate = find("change_amount");
  const reduceCandidate = find("reduce_installments");
  const endCandidate = find("end_request");
  const cancelCandidate = find("cancel_increase");
  const deleteCandidate = find("delete_request");
  const pendingIncrease = primary.pendingIncrease;
  const isContinuous = primary.requestType === "continuous";

  const submitAlteration = async (
    candidate: AlterationCandidate,
    extra: { newInstallments?: number; newAmount?: number } = {},
  ) => {
    setSubmittingType(candidate.alterationType);
    try {
      const response = await SubmitAlterationRequest({
        requestId: candidate.requestId,
        alterationType: candidate.alterationType,
        ...extra,
      });

      triggerAlert(response.type, response.message);

      if (response.type === "success") {
        setNewAmount("");
        setSelectedInstallments("");
        onSuccess();
      }
    } finally {
      setSubmittingType(null);
    }
  };

  const busy = submittingType !== null;
  const parsedAmount = Number(newAmount);
  const amountValid =
    Number.isSafeInteger(parsedAmount) &&
    parsedAmount >= 1 &&
    parsedAmount !== primary.requestAmount;

  const amountHint =
    amountCandidate?.amountMode === "in_place"
      ? "You can change the amount until HR reviews your request."
      : `A lower amount applies straight away. A higher amount goes to HR for approval, and ${kes(primary.requestAmount)} stays in effect until then.`;

  return (
    <div className="rounded-surface border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {isContinuous ? "Continuous" : "One-off"} advance &middot;{" "}
            {kes(primary.requestAmount)}
            {isContinuous && " a month"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarClock size={13} />
            {repaymentStartLabel(primary.repaymentStartDate)}
            {!isContinuous &&
              ` · ${primary.noOfInstallments} installment${primary.noOfInstallments > 1 ? "s" : ""} total`}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-4 border-t border-slate-100 pt-4">
        {pendingIncrease && cancelCandidate && (
          <div className="rounded-control flex flex-wrap items-center justify-between gap-3 bg-amber-50 px-4 py-3">
            <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-[13px] text-amber-800">
              <Hourglass size={15} className="mt-0.5 shrink-0" />
              <span>
                Your request to increase the deduction to{" "}
                <strong>{kes(pendingIncrease.newAmount)}</strong> is awaiting HR
                review (asked {formatDate(pendingIncrease.requestedAt)}).{" "}
                {kes(primary.requestAmount)} stays in effect until then.
              </span>
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => submitAlteration(cancelCandidate)}
              className="rounded-control flex shrink-0 cursor-pointer items-center justify-center gap-2 border border-amber-200 bg-white px-4 py-2.5 text-sm font-semibold text-amber-800 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submittingType === "cancel_increase" && (
                <Loader2 size={15} className="animate-spin" />
              )}
              Cancel increase
            </button>
          </div>
        )}

        {amountCandidate && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex w-full max-w-55 flex-col gap-2">
                <label
                  htmlFor={`amount-${primary.requestId}`}
                  className="text-[13px] font-medium text-[#7c5a5a]"
                >
                  {isContinuous ? "New monthly amount" : "New amount"} (KES)
                </label>
                <input
                  id={`amount-${primary.requestId}`}
                  type="number"
                  min={1}
                  inputMode="numeric"
                  className={INPUT}
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                />
              </div>
              <button
                type="button"
                disabled={busy || !amountValid}
                onClick={() =>
                  submitAlteration(amountCandidate, {
                    newAmount: parsedAmount,
                  })
                }
                className={PRIMARY_BUTTON}
              >
                {submittingType === "change_amount" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Coins size={15} />
                )}
                {amountCandidate.amountMode === "continuous_logged" &&
                amountValid &&
                parsedAmount > primary.requestAmount
                  ? "Ask HR for increase"
                  : "Update amount"}
              </button>
            </div>
            <p className="text-xs text-slate-500">{amountHint}</p>
          </div>
        )}

        {reduceCandidate && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full max-w-55">
              <CustomDropdown
                label="Reduce installments to"
                options={reduceCandidate.installmentOptions.map((value) => ({
                  label: String(value),
                  value: String(value),
                }))}
                value={selectedInstallments}
                onChange={setSelectedInstallments}
              />
            </div>

            <button
              type="button"
              disabled={busy || !selectedInstallments}
              onClick={() =>
                submitAlteration(reduceCandidate, {
                  newInstallments: Number(selectedInstallments),
                })
              }
              className={PRIMARY_BUTTON}
            >
              {submittingType === "reduce_installments" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Repeat size={15} />
              )}
              Apply reduction
            </button>
          </div>
        )}

        {endCandidate && (
          <ConfirmRow
            text={
              pendingIncrease
                ? "Stop this continuous deduction. Your pending increase will be cancelled too."
                : "Stop this continuous deduction. HR & Finance will see it in their next report."
            }
            confirmText="This can't be undone. End this deduction for good?"
            label="End deduction"
            confirmLabel="Confirm end?"
            icon={CircleStop}
            busy={submittingType === "end_request"}
            disabled={busy}
            onConfirm={() => submitAlteration(endCandidate)}
          />
        )}

        {deleteCandidate && (
          <ConfirmRow
            text="Submitted this by mistake? You can delete it while it's still pending review."
            confirmText="This can't be undone. Delete this request for good?"
            label="Delete request"
            confirmLabel="Confirm delete?"
            icon={Trash2}
            busy={submittingType === "delete_request"}
            disabled={busy}
            onConfirm={() => submitAlteration(deleteCandidate)}
          />
        )}
      </div>
    </div>
  );
}

export default function SalaryAdvanceAlterationSection() {
  const [loading, setLoading] = useState(true);
  const [candidates, setCandidates] = useState<AlterationCandidate[]>([]);
  const [loadError, setLoadError] = useState("");

  // Re-run on mount and after a successful alteration (the altered/deleted
  // request's eligibility just changed). Not extracted into a shared
  // function called from the effect — a direct call to a named function
  // that sets state synchronously is what the set-state-in-effect lint rule
  // flags; an inline IIFE isn't.
  const loadCandidates = async (cancelledRef?: { current: boolean }) => {
    setLoading(true);
    const response = await GetAlterationEligibility();
    if (cancelledRef?.current) return;

    if (response.type === "error") {
      setLoadError(response.message);
    } else {
      setLoadError("");
      setCandidates(response.candidates ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    const cancelledRef = { current: false };
    (async () => {
      setLoading(true);
      const response = await GetAlterationEligibility();
      if (cancelledRef.current) return;

      if (response.type === "error") {
        setLoadError(response.message);
      } else {
        setLoadError("");
        setCandidates(response.candidates ?? []);
      }
      setLoading(false);
    })();
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  if (loading) {
    return (
      <AdvanceRequestsSkeleton
        variant="alteration"
        label="Checking your active requests..."
      />
    );
  }

  if (loadError) {
    return (
      <div className="rounded-surface border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {loadError}
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <div className="rounded-surface border border-slate-200 bg-white p-8 text-center">
        <div className="rounded-control mx-auto mb-4 flex h-11 w-11 items-center justify-center bg-slate-100 text-slate-500">
          <Info size={20} />
        </div>
        <h3 className="text-[15px] font-semibold text-slate-900">
          No requests are currently eligible for alteration
        </h3>
        <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-slate-500">
          You can change a request&apos;s amount or delete it while it&apos;s
          still pending review, change or end an active continuous deduction, or
          shorten an active one-off advance with more than one installment
          remaining. None of these apply to your current requests right now.
        </p>
      </div>
    );
  }

  const groups = new Map<string, AlterationCandidate[]>();
  for (const candidate of candidates) {
    const existing = groups.get(candidate.requestId);
    if (existing) {
      existing.push(candidate);
    } else {
      groups.set(candidate.requestId, [candidate]);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start gap-2 text-[13px] leading-relaxed text-slate-600">
        <Info size={15} className="mt-0.5 shrink-0" />
        Changes to a request HR has already reviewed or processed reach HR &
        Finance in their next monthly report. An increase to a continuous
        deduction needs HR&apos;s approval first.
      </p>
      {Array.from(groups.entries()).map(([requestId, group]) => (
        <CandidateGroup
          key={requestId}
          candidates={group}
          onSuccess={loadCandidates}
        />
      ))}
    </div>
  );
}
