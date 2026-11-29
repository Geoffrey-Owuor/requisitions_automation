"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { saveSidebarExpanded } from "@/lib/sidebarState";

type SidebarState = {
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
};

const SidebarStateContext = createContext<SidebarState | null>(null);

export const useSidebarState = () => {
  const state = useContext(SidebarStateContext);
  if (!state) {
    throw new Error("useSidebarState must be used within SidebarFrame");
  }
  return state;
};

// The dashboard's red frame. It holds whether the desktop sidebar is expanded
// and sets --spacing-dashboard-sidebar to match (16rem in css/globals.css,
// 4.75rem collapsed), so the page area, its corner overlays and the
// watermarks, which all size themselves from it, follow the sidebar.
// Shift+S toggles it, as in HelpDesk.
export const SidebarFrame = ({
  initialExpanded,
  children,
}: {
  // From the cookie (lib/sidebarState.ts), read by AuthenticatedShell
  initialExpanded: boolean;
  children: React.ReactNode;
}) => {
  const [expanded, setExpandedState] = useState(initialExpanded);

  const setExpanded = (next: boolean) => {
    setExpandedState(next);
    saveSidebarExpanded(next);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() !== "s" || e.repeat) return;
      // Not while typing, or while a modal or the drawer is open
      const target = e.target as HTMLElement;
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.isContentEditable ||
        target.closest("dialog")
      ) {
        return;
      }
      // The sidebar only exists from the custom breakpoint up
      if (!window.matchMedia("(width >= 1200px)").matches) return;
      e.preventDefault();
      setExpandedState((previous) => {
        saveSidebarExpanded(!previous);
        return !previous;
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <SidebarStateContext value={{ expanded, setExpanded }}>
      <div
        className={`min-h-screen bg-red-950 ${expanded ? "" : "[--spacing-dashboard-sidebar:4.75rem]"}`}
      >
        {children}
      </div>
    </SidebarStateContext>
  );
};
