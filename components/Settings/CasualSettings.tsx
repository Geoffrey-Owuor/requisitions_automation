"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarClock,
  ChevronRight,
  MapPin,
  Plus,
  Search,
} from "lucide-react";
import {
  AddRow,
  Card,
  ChangesCard,
  ConfirmDialog,
  type Confirmation,
  Field,
  nextDay,
  inputClass,
  ListPagination,
  primaryButtonClass,
  smallButtonClass,
  StatusBadge,
  ToggleList,
  useListPage,
  useSettingsRunner,
} from "./SettingsPrimitives";
import { DatePicker } from "@/components/DatePicker";
import { Select } from "@/components/Select";
import { CasualSettingsSkeleton } from "@/components/Skeletons/SettingsSkeleton";
import {
  addCasualArea,
  addCasualCategory,
  addCasualRate,
  addCasualSection,
  CasualConfigAdminData,
  deleteCasualRate,
  getCasualConfigAdminData,
  setCasualAreaActive,
  setCasualCategoryActive,
  setCasualSectionActive,
} from "@/serverActions/CasualConfigAdmin";
import {
  currentCasualRates,
  describeCasualRateScope,
} from "@/lib/casualConfig";
import {
  BUDGET_UNIT_LABELS,
  type CasualBudgetUnit,
} from "@/lib/casualBudgetRules";
import type { ConfigActionResult } from "@/lib/configAdminAccess";

const ADMIN_KEY = ["CasualConfigAdmin"];
// The form and guideline caches of the same data, refreshed after a change
const RELATED_KEYS = [["CasualConfigData"], ["PublicCasualRates"]];

export default function CasualSettings() {
  const { busy, run } = useSettingsRunner(ADMIN_KEY, RELATED_KEYS);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ADMIN_KEY,
    queryFn: getCasualConfigAdminData,
  });

  if (isLoading) {
    return <CasualSettingsSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="rounded-surface border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        The casual settings could not be loaded.{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="font-semibold underline"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <RatesCard data={data} busy={busy} run={run} confirm={setConfirmation} />
      <SectionsCard
        data={data}
        busy={busy}
        run={run}
        confirm={setConfirmation}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <CategoriesCard
          data={data}
          busy={busy}
          run={run}
          confirm={setConfirmation}
        />
      </div>
      <ChangesCard changes={data.changes} />

      <ConfirmDialog
        confirmation={confirmation}
        busy={busy}
        onClose={() => setConfirmation(null)}
        onConfirm={async (action) => {
          if (await run(action)) setConfirmation(null);
        }}
      />
    </div>
  );
}

type CardProps = {
  data: CasualConfigAdminData;
  busy: boolean;
  run: (action: () => Promise<ConfigActionResult>) => Promise<boolean>;
  confirm: (confirmation: Confirmation) => void;
};

// ---- Rates ----

function RatesCard({ data, busy, run, confirm }: CardProps) {
  const [showSuperseded, setShowSuperseded] = useState(false);
  const [department, setDepartment] = useState("");
  const [areaId, setAreaId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [ratePerDay, setRatePerDay] = useState("");
  const tomorrow = nextDay(data.today);
  const [effectiveFrom, setEffectiveFrom] = useState(tomorrow);

  const rules = data.rates;
  // General first, most specific last - the order the guideline lists them
  const current = currentCasualRates(rules, data.today);
  const currentIds = new Set(current.map((rule) => rule.id));
  const scheduled = rules.filter((rate) => rate.effectiveFrom > data.today);
  const superseded = rules.filter(
    (rate) => rate.effectiveFrom <= data.today && !currentIds.has(rate.id),
  );
  const listed = [
    ...current.map((rate) => ({ rate, status: "current" as const })),
    ...scheduled.map((rate) => ({ rate, status: "scheduled" as const })),
    ...(showSuperseded
      ? superseded.map((rate) => ({ rate, status: "superseded" as const }))
      : []),
  ];
  const { pageItems, pagination } = useListPage(listed);

  const activeAreas = data.areas.filter((area) => area.isActive);
  const activeCategories = data.categories.filter(
    (category) => category.isActive,
  );
  const rateValue = Number(ratePerDay);
  const canAdd =
    Number.isInteger(rateValue) && rateValue > 0 && effectiveFrom >= tomorrow;

  const scopePreview = describeCasualRateScope({
    department: department || null,
    location: activeAreas.find((a) => String(a.id) === areaId)?.name ?? null,
    category:
      activeCategories.find((c) => String(c.id) === categoryId)?.name ?? null,
    ratePerDay: 0,
    effectiveFrom: "",
  });

  const addRate = async () => {
    const added = await run(() =>
      addCasualRate({
        department: department || null,
        locationId: areaId ? Number(areaId) : null,
        categoryId: categoryId ? Number(categoryId) : null,
        ratePerDay: rateValue,
        effectiveFrom,
      }),
    );
    if (added) setRatePerDay("");
  };

  const rateRow = (
    rate: (typeof rules)[number],
    status: "current" | "scheduled" | "superseded",
  ) => (
    <li
      key={rate.id}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-neutral-900">
          {describeCasualRateScope(rate)}
        </p>
        <p className="text-xs text-neutral-500">
          {/* The rates seeded by migration 025 are dated 2000-01-01 */}
          From{" "}
          {rate.effectiveFrom === "2000-01-01"
            ? "the start"
            : rate.effectiveFrom}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-neutral-900">
          KES {rate.ratePerDay.toLocaleString()}
        </span>
        {status === "current" && (
          <StatusBadge tone="green">In effect</StatusBadge>
        )}
        {status === "scheduled" && (
          <StatusBadge tone="amber">Scheduled</StatusBadge>
        )}
        {status === "superseded" && (
          <StatusBadge tone="grey">Superseded</StatusBadge>
        )}
        {status === "scheduled" && (
          <button
            type="button"
            disabled={busy}
            className={smallButtonClass}
            onClick={() =>
              confirm({
                title: "Delete this scheduled rate?",
                message: `KES ${rate.ratePerDay.toLocaleString()} for ${describeCasualRateScope(rate)} from ${rate.effectiveFrom} won't take effect.`,
                confirmLabel: "Delete rate",
                action: () => deleteCasualRate(rate.id),
              })
            }
          >
            Delete
          </button>
        )}
      </div>
    </li>
  );

  return (
    <Card
      title="Daily rates"
      description="Rates are set for an area, and price every section/location in it. Where more than one rate matches a section, the most specific wins: department, then area, then category. A change is a new rate from a future date - rates already in effect are never edited, and each section keeps the rate it was priced at."
    >
      <ul className="divide-y divide-neutral-100">
        {pageItems.map(({ rate, status }) => rateRow(rate, status))}
      </ul>
      <ListPagination pagination={pagination} />
      {superseded.length > 0 && (
        <button
          type="button"
          onClick={() => setShowSuperseded((shown) => !shown)}
          className="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
        >
          {showSuperseded ? "Hide" : "Show"} superseded rates (
          {superseded.length})
        </button>
      )}

      <div className="rounded-control space-y-3 bg-neutral-50 p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700">
          <CalendarClock className="h-3.5 w-3.5" /> Schedule a rate
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Department" htmlFor="rate-department">
            <Select
              id="rate-department"
              value={department}
              onChange={setDepartment}
              options={[
                { value: "", label: "Any department" },
                ...data.departments.map((name) => ({
                  value: name,
                  label: name,
                })),
              ]}
            />
          </Field>
          <Field label="Area" htmlFor="rate-area">
            <Select
              id="rate-area"
              value={areaId}
              onChange={setAreaId}
              options={[
                { value: "", label: "Any area" },
                ...activeAreas.map((area) => ({
                  value: String(area.id),
                  label: area.name,
                })),
              ]}
            />
          </Field>
          <Field label="Category" htmlFor="rate-category">
            <Select
              id="rate-category"
              value={categoryId}
              onChange={setCategoryId}
              options={[
                { value: "", label: "Any category" },
                ...activeCategories.map((category) => ({
                  value: String(category.id),
                  label: category.name,
                })),
              ]}
            />
          </Field>
          <Field label="Rate per day (KES)" htmlFor="rate-amount">
            <input
              id="rate-amount"
              className={inputClass}
              inputMode="numeric"
              placeholder="e.g. 850"
              value={ratePerDay}
              onChange={(e) => setRatePerDay(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <Field label="Takes effect from">
            <DatePicker
              value={effectiveFrom}
              onChange={setEffectiveFrom}
              minDate={tomorrow}
              placeholder="Pick a date"
              tone="slate"
            />
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-neutral-500">
            Applies to:{" "}
            <span className="font-medium text-neutral-800">{scopePreview}</span>
          </p>
          <button
            type="button"
            disabled={busy || !canAdd}
            onClick={addRate}
            className={primaryButtonClass}
          >
            <Plus className="h-4 w-4" /> Schedule rate
          </button>
        </div>
      </div>
    </Card>
  );
}

// ---- Sections / locations ----

// Every section/location, grouped by the area it's in and priced by. Open
// to every department. Searchable, since the list is long.
function SectionsCard({ data, busy, run, confirm }: CardProps) {
  const [search, setSearch] = useState("");
  const [areaName, setAreaName] = useState("");
  const term = search.trim().toLowerCase();

  const groups = data.areas
    .map((area) => {
      const sections = data.sections.filter(
        (section) => section.areaId === area.id,
      );
      const areaMatches = !term || area.name.toLowerCase().includes(term);
      return {
        area,
        sections: areaMatches
          ? sections
          : sections.filter((section) =>
              section.name.toLowerCase().includes(term),
            ),
        total: sections.length,
        visible:
          areaMatches ||
          sections.some((section) => section.name.toLowerCase().includes(term)),
      };
    })
    .filter((group) => group.visible);

  return (
    <Card
      title="Sections / locations"
      description={
        <>
          What a requisition picks from: one or more sections/locations, open to
          every department. Each belongs to an area, whose rates price it. A new
          area is also a section/location of its own; add sections under it
          (named &quot;Area-Section&quot;) where it has more than one place. A
          section&apos;s budget unit decides which casual budget its spend
          counts against, for departments with a budget in that unit, and
          can&apos;t be changed once added.
        </>
      }
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <input
          type="search"
          aria-label="Search areas and sections"
          placeholder="Search areas and sections..."
          className={`${inputClass} pl-9`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ul className="rounded-control divide-y divide-neutral-100 border border-neutral-200">
        {groups.map((group) => (
          <AreaGroup
            key={group.area.id}
            // Searching opens every match; clearing it collapses them again
            searchKey={term ? "search" : "browse"}
            open={!!term}
            area={group.area}
            sections={group.sections}
            total={group.total}
            busy={busy}
            run={run}
            confirm={confirm}
          />
        ))}
        {groups.length === 0 && (
          <li className="px-3 py-4 text-sm text-neutral-500">
            No area or section matches &quot;{search.trim()}&quot;.
          </li>
        )}
      </ul>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-neutral-700">Add an area</p>
        <AddRow
          placeholder="New area (e.g. a branch)"
          value={areaName}
          onChange={setAreaName}
          busy={busy}
          onAdd={async () => {
            if (await run(() => addCasualArea(areaName))) setAreaName("");
          }}
        />
      </div>
    </Card>
  );
}

function AreaGroup({
  searchKey,
  open,
  area,
  sections,
  total,
  busy,
  run,
  confirm,
}: Omit<CardProps, "data"> & {
  searchKey: string;
  open: boolean;
  area: CasualConfigAdminData["areas"][number];
  sections: CasualConfigAdminData["sections"];
  total: number;
}) {
  const [name, setName] = useState("");
  const [budgetUnit, setBudgetUnit] = useState<CasualBudgetUnit>("default");
  const activeCount = sections.filter((section) => section.isActive).length;

  return (
    // The hover background follows the list's rounded corners (the list
    // can't clip it: the add form's dropdown has to overflow it)
    <li className="last:[&_details:not([open])_summary]:rounded-b-[calc(var(--radius-control)-1px)] first:[&_summary]:rounded-t-[calc(var(--radius-control)-1px)]">
      <details key={searchKey} open={open || undefined} className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-2">
            <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-open:rotate-90" />
            <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
            <span
              className={`truncate text-sm font-medium ${area.isActive ? "text-neutral-900" : "text-neutral-400 line-through"}`}
            >
              {area.name}
            </span>
            <span className="shrink-0 text-xs text-neutral-500">
              {total === 1
                ? "1 section"
                : `${total} sections${activeCount < total ? `, ${activeCount} active` : ""}`}
            </span>
          </span>
          {!area.isActive && (
            <StatusBadge tone="grey">Inactive area</StatusBadge>
          )}
        </summary>

        <div className="space-y-3 px-3 pt-1 pb-3 sm:pl-9">
          <ToggleList
            items={sections.map((section) => ({
              ...section,
              detail: BUDGET_UNIT_LABELS[section.budgetUnit],
            }))}
            busy={busy}
            label="section/location"
            confirm={confirm}
            setActive={setCasualSectionActive}
            run={run}
          />

          <form
            className="rounded-control grid gap-2 bg-neutral-50 p-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                name.trim() &&
                (await run(() => addCasualSection(area.id, name, budgetUnit)))
              ) {
                setName("");
              }
            }}
          >
            <Field
              label={`New section in ${area.name}`}
              htmlFor={`section-${area.id}`}
            >
              <div className="flex items-center">
                <span className="rounded-l-control border border-r-0 border-neutral-200 bg-white px-2.5 py-2 text-sm text-neutral-500">
                  {area.name}-
                </span>
                <input
                  id={`section-${area.id}`}
                  className={`${inputClass} rounded-l-none`}
                  placeholder="e.g. Receiving"
                  value={name}
                  maxLength={100}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </Field>
            <Field label="Budget unit" htmlFor={`section-unit-${area.id}`}>
              <Select
                id={`section-unit-${area.id}`}
                value={budgetUnit}
                onChange={(next) => setBudgetUnit(next as CasualBudgetUnit)}
                options={Object.entries(BUDGET_UNIT_LABELS).map(
                  ([value, label]) => ({ value, label }),
                )}
              />
            </Field>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className={primaryButtonClass}
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
            <p className="text-xs text-neutral-500">
              {area.isActive
                ? "Deactivating the area stops offering every section in it."
                : "None of this area's sections are offered while it's inactive."}
            </p>
            <button
              type="button"
              disabled={busy}
              className={smallButtonClass}
              onClick={() =>
                area.isActive
                  ? confirm({
                      title: `Deactivate the area "${area.name}"?`,
                      message:
                        "None of its sections/locations will be offered on new requisitions. Requisitions that already use them keep them, its rates stay, and you can reactivate it later.",
                      confirmLabel: "Deactivate area",
                      action: () => setCasualAreaActive(area.id, false),
                    })
                  : run(() => setCasualAreaActive(area.id, true))
              }
            >
              {area.isActive ? "Deactivate area" : "Reactivate area"}
            </button>
          </div>
        </div>
      </details>
    </li>
  );
}

// ---- Categories ----

function CategoriesCard({ data, busy, run, confirm }: CardProps) {
  const [name, setName] = useState("");

  return (
    <Card
      title="Categories"
      description="Asked for by departments flagged to require a casual category (Engineering & HVAC). Rates can be set per category."
    >
      <ToggleList
        items={data.categories}
        busy={busy}
        label="category"
        confirm={confirm}
        setActive={setCasualCategoryActive}
        run={run}
      />
      <AddRow
        placeholder="New category"
        value={name}
        onChange={setName}
        busy={busy}
        onAdd={async () => {
          if (await run(() => addCasualCategory(name))) setName("");
        }}
      />
    </Card>
  );
}
