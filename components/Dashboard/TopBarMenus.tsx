"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  CircleQuestionMark,
  ExternalLink,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { getDashboardNavGroups } from "@/lib/dashboardNav";
import { appsByGroup } from "@/lib/appDirectory";
import { useShortcutModifier } from "./SearchPalette";

// The desktop top bar's icon menus (DashboardTopBar): New requisition on
// the left of Back, Help on the right beside the approvals chip. Each is
// an icon button with a tooltip opening a list of links, built like the
// approvals chip's (outside press and Escape close it, as does any
// navigation).

const ROW_CLASS =
  "rounded-control group flex items-center gap-3 px-2.5 py-2 text-sm text-neutral-700 outline-none hover:bg-red-50 hover:text-red-950 focus-visible:bg-red-50 focus-visible:text-red-950";
const ROW_ICON_CLASS =
  "h-4 w-4 shrink-0 text-neutral-400 group-hover:text-red-900 group-focus-visible:text-red-900";
const HEADING_CLASS =
  "px-4 pt-3 pb-1 text-[10px] font-bold tracking-[0.14em] text-neutral-400 uppercase";

type MenuProps = {
  label: string;
  // The tooltip; defaults to the label
  tooltip?: string;
  Icon: LucideIcon;
  align: "left" | "right";
  // The list's width class
  width?: string;
  children: (close: () => void) => ReactNode;
};

const TopBarMenu = ({
  label,
  tooltip,
  Icon,
  align,
  width = "w-72",
  children,
}: MenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const tooltipId = useId();
  const pathname = usePathname();

  // Closes however the navigation started
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  const close = () => setIsOpen(false);

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onKeyDown={(e) => {
        if (e.key === "Escape" && isOpen) {
          e.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={label}
        aria-describedby={tooltip ? tooltipId : undefined}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        className={`peer rounded-control inline-flex h-9 w-9 items-center justify-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-red-950/40 ${
          isOpen
            ? "bg-neutral-100 text-neutral-900"
            : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
        }`}
      >
        <Icon aria-hidden="true" className="h-4.5 w-4.5" />
      </button>

      {/* Below the button on hover or keyboard focus, after a short delay;
          not while its list is open */}
      {!isOpen && (
        <div
          id={tooltipId}
          role="tooltip"
          className={`pointer-events-none absolute top-full z-50 mt-1.5 opacity-0 transition-opacity duration-100 peer-hover:opacity-100 peer-hover:delay-300 peer-focus-visible:opacity-100 ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          <div className="rounded-compact bg-neutral-900 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-lg">
            {tooltip ?? label}
          </div>
        </div>
      )}

      {isOpen && (
        <div
          id={panelId}
          role="group"
          aria-label={label}
          className={`rounded-surface absolute top-full z-50 mt-2 flex max-h-[calc(100dvh-4.5rem)] ${width} flex-col overflow-hidden border border-slate-200/80 bg-white shadow-2xl transition-[opacity,scale] duration-150 starting:scale-95 starting:opacity-0 ${
            align === "left"
              ? "left-0 origin-top-left"
              : "right-0 origin-top-right"
          }`}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
};

// The five requisition forms, as the sidebar's Requisitions group lists them
export const NewRequisitionMenu = () => {
  const { roles } = useUser();
  const forms =
    getDashboardNavGroups(roles).find((group) => group.key === "requisitions")
      ?.items ?? [];

  return (
    <TopBarMenu label="New requisition" Icon={Plus} align="left">
      {(close) => (
        <>
          <div className={HEADING_CLASS}>New requisition</div>
          <ul className="p-1.5">
            {forms.map((item) => (
              <li key={item.key}>
                <Link href={item.href} onClick={close} className={ROW_CLASS}>
                  <item.Icon aria-hidden="true" className={ROW_ICON_CLASS} />
                  <span className="flex-1 truncate">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </TopBarMenu>
  );
};

// Every guideline (each opens in a new tab, as the sidebar's Guidelines
// does) and the dashboard's keyboard shortcuts
export const HelpMenu = () => {
  const modifier = useShortcutModifier();
  const shortcuts = [
    { label: "Search the Hub", keys: [[modifier, "K"], ["/"]] },
    { label: "Collapse or expand the sidebar", keys: [["Shift", "S"]] },
  ];

  return (
    <TopBarMenu
      label="Help"
      tooltip="Guidelines & shortcuts"
      Icon={CircleQuestionMark}
      align="right"
      width="w-80"
    >
      {(close) => (
        <>
          {/* The panel stops short of the window's bottom edge: the
              guidelines scroll and the shortcuts stay in view */}
          <div className="small-scrollbar scrollbar-above-border min-h-0 flex-1 overflow-y-auto overscroll-contain [--scrollbar-inset:var(--radius-surface)]">
            <div className={HEADING_CLASS}>Guidelines</div>
            <ul className="p-1.5">
              {[...appsByGroup("form"), ...appsByGroup("portal")].map((app) => (
                <li key={app.slug}>
                  <Link
                    href={`/guidelines/${app.slug}`}
                    target="_blank"
                    rel="noopener"
                    onClick={close}
                    className={ROW_CLASS}
                  >
                    <app.icon aria-hidden="true" className={ROW_ICON_CLASS} />
                    <span className="flex-1 truncate">{app.label}</span>
                    <ExternalLink
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-neutral-300 group-hover:text-red-900"
                    />
                    <span className="sr-only">(opens in a new tab)</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="shrink-0 border-t border-neutral-100 bg-neutral-50 pb-3">
            <div className={HEADING_CLASS}>Keyboard shortcuts</div>
            <dl className="flex flex-col gap-2 px-4 pt-1">
              {shortcuts.map((shortcut) => (
                <div
                  key={shortcut.label}
                  className="flex items-center justify-between gap-3 text-[12px] text-neutral-600"
                >
                  <dt>{shortcut.label}</dt>
                  <dd className="flex shrink-0 items-center gap-1 text-neutral-400">
                    {shortcut.keys.map((combo, i) => (
                      <span key={i} className="flex items-center gap-1">
                        {i > 0 && <span className="text-[11px]">or</span>}
                        {combo.map((key) => (
                          <kbd
                            key={key}
                            className="rounded-compact border border-neutral-200 bg-white px-1.5 py-px font-sans text-[11px] text-neutral-600"
                          >
                            {key}
                          </kbd>
                        ))}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}
    </TopBarMenu>
  );
};
