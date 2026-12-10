"use client";

import { useState, useRef, useEffect, useId } from "react";
import { usePathname } from "next/navigation";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { initialsHelper } from "@/public/assets";
import { getUserRoleGroups } from "@/lib/userRoleGroups";
import LogoutOverlay from "./Modules/LogoutOverlay";

type UserDropdownProps = {
  // sidebar: the desktop sidebar's footer, a full row while expanded and the
  // avatar alone on the collapsed rail; header: the phone header's avatar
  variant: "sidebar" | "header";
  expanded?: boolean;
};

// Where the panel opens: above the expanded sidebar's row, beside the
// collapsed rail's avatar, below the phone header's
const PANEL_POSITION = {
  expanded: "bottom-full left-0 mb-2 origin-bottom-left",
  rail: "bottom-0 left-full ml-3 origin-bottom-left",
  header: "top-full right-0 mt-2 origin-top-right",
};

const Avatar = ({
  initials,
  size = "sm",
}: {
  initials: string;
  size?: "sm" | "lg";
}) => (
  <span
    aria-hidden="true"
    className={`flex shrink-0 items-center justify-center rounded-full bg-linear-to-br from-slate-50 to-rose-100 font-semibold text-red-950 ${
      size === "lg" ? "h-10 w-10 text-[13px]" : "h-8 w-8 text-[11px]"
    }`}
  >
    {initials}
  </span>
);

export default function UserDropdown({
  variant,
  expanded = false,
}: UserDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const pathname = usePathname();

  const { username, email, roles, memberships } = useUser();
  const roleGroups = getUserRoleGroups(roles, memberships);
  const initials = initialsHelper(username) || "NA";

  // Close on navigation, however it started
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }

  // Close when pressing anywhere outside the trigger + panel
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

  const handleLogout = async () => {
    setShowOverlay(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });

      if (!response.ok)
        throw new Error("Error occurred while trying to logout");

      // Notify other tabs to redirect to homepage
      const authChannel = new BroadcastChannel("auth_session_sync");
      authChannel.postMessage({ action: "LOGOUT" });
      authChannel.close();

      window.location.href = "/login";
    } catch (error) {
      console.error("Error while trying to log out:", error);
      setShowOverlay(false);
    }
  };

  const isRow = variant === "sidebar" && expanded;
  const position =
    variant === "header"
      ? PANEL_POSITION.header
      : expanded
        ? PANEL_POSITION.expanded
        : PANEL_POSITION.rail;

  return (
    <>
      {showOverlay && <LogoutOverlay />}
      <div
        ref={containerRef}
        className={`relative z-50 ${isRow ? "w-full" : "inline-block"}`}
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
          aria-label={isRow ? undefined : `Account: ${username}`}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          className={
            isRow
              ? `rounded-control flex w-full min-w-0 items-center gap-2.5 px-2 py-1.5 text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/80 ${isOpen ? "bg-white/10" : ""}`
              : "flex rounded-full outline-none hover:shadow-sm focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-red-950 active:scale-95"
          }
        >
          <Avatar initials={initials} />
          {isRow && (
            <>
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate text-[13px] font-semibold text-white">
                  {username}
                </span>
                <span className="truncate text-[11px] text-white/55">
                  {email}
                </span>
              </span>
              <ChevronsUpDown
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-white/50"
              />
            </>
          )}
        </button>

        {isOpen && (
          <div
            id={panelId}
            role="group"
            aria-label="Account"
            className={`absolute ${position} rounded-surface w-72 overflow-hidden border border-slate-200/80 bg-white text-left shadow-2xl transition-[opacity,scale] duration-150 starting:scale-95 starting:opacity-0`}
          >
            {/* Who is signed in */}
            <div className="flex items-center gap-3 p-4">
              <Avatar initials={initials} size="lg" />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[14px] font-semibold text-slate-900">
                  {username}
                </span>
                <span className="truncate text-[12px] text-slate-500">
                  {email}
                </span>
              </div>
            </div>

            {/* Their roles and approver memberships, grouped */}
            <div className="border-t border-slate-100 px-4 pt-3 pb-4">
              <span className="mb-2 block text-[10px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                Roles &amp; access
              </span>
              {roleGroups.length > 0 ? (
                <dl className="small-scrollbar flex max-h-56 flex-col gap-2.5 overflow-y-auto">
                  {roleGroups.map((group) => (
                    <div key={group.key}>
                      <dt className="mb-1 text-[11px] font-semibold text-slate-700">
                        {group.label}
                      </dt>
                      <dd>
                        <ul className="flex flex-wrap gap-1">
                          {group.items.map((item) => (
                            <li
                              key={item}
                              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-[12px] text-slate-500">Standard access</p>
              )}
            </div>

            <div className="border-t border-slate-100 p-1.5">
              <button
                type="button"
                onClick={handleLogout}
                className="group rounded-control flex w-full items-center gap-3 px-3 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors outline-none hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-red-950/40"
              >
                <LogOut
                  aria-hidden="true"
                  className="h-4 w-4 text-slate-400 transition-colors group-hover:text-red-600"
                />
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
