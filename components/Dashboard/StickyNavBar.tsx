"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// A page's sticky link bar, passed as RequisitionPagesWrapper's `header`
// (after anything that should scroll away, such as the page title) so it
// spans the full page width. Opaque on purpose: backdrop-blur made the page
// scroll lag on 4K screens.
export function StickyNavBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-20 border-b border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-2 py-2">
        {children}
      </div>
    </div>
  );
}

// The bar's row of links. When it doesn't fit it scrolls sideways - by
// swipe, trackpad, mouse wheel or the chevron buttons that show at an edge
// with more beyond it (that edge also fades out) - and brings the current
// link (aria-current) into view, again whenever the row's width changes
// (late styles or fonts, rotation) or `activeKey` changes.
export function ScrollingNav({
  label,
  activeKey,
  keepContentInView = false,
  className = "",
  children,
}: {
  label: string;
  activeKey: string;
  // Clicking a link while the bar is stuck scrolls back up to where the
  // page content starts, so a link that keeps the scroll position (a ?tab=
  // change) doesn't leave the viewer partway down the new content
  keepContentInView?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const navRef = useRef<HTMLElement>(null);
  // Whether there's more of the row hidden off each edge
  const [overflow, setOverflow] = useState({ start: false, end: false });

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const start = nav.scrollLeft > 1;
      const end = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
      setOverflow((previous) =>
        previous.start === start && previous.end === end
          ? previous
          : { start, end },
      );
    };
    const reveal = () => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (
        active &&
        (active.offsetLeft < nav.scrollLeft ||
          active.offsetLeft + active.offsetWidth >
            nav.scrollLeft + nav.clientWidth)
      ) {
        // Clear of the start chevron, which shows once the row has scrolled
        nav.scrollLeft = active.offsetLeft - 40;
      }
      measure();
    };
    // A mouse wheel only scrolls vertically, which a sideways row ignores:
    // turn it into a sideways scroll while the row can still move that way,
    // and let the page scroll once it reaches an end
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
        return;
      }
      const max = nav.scrollWidth - nav.clientWidth;
      if (max <= 0) return;
      if (
        (event.deltaY < 0 && nav.scrollLeft <= 0) ||
        (event.deltaY > 0 && nav.scrollLeft >= max - 1)
      ) {
        return;
      }
      event.preventDefault();
      // deltaMode 1 is lines (Firefox with some mice), not pixels
      nav.scrollLeft +=
        event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(nav);
    nav.addEventListener("scroll", measure, { passive: true });
    nav.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      nav.removeEventListener("scroll", measure);
      nav.removeEventListener("wheel", onWheel);
    };
  }, [activeKey]);

  const scrollByPage = (direction: 1 | -1) => {
    const nav = navRef.current;
    if (!nav) return;
    nav.scrollBy({
      left: direction * nav.clientWidth * 0.7,
      behavior: "smooth",
    });
  };

  const scrollToContent = (event: React.MouseEvent) => {
    if (!(event.target as HTMLElement).closest("a")) return;
    const bar = navRef.current?.closest(".sticky");
    const content = bar?.nextElementSibling;
    const scroller = bar?.closest(".layout-scrollbar");
    if (!(bar instanceof HTMLElement) || !content || !scroller) return;
    const contentTop =
      scroller.scrollTop +
      content.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      bar.offsetHeight;
    if (scroller.scrollTop > contentTop) {
      scroller.scrollTo({ top: contentTop, behavior: "instant" });
    }
  };

  // Each edge fades out only while there's more of the row beyond it
  const fade = (more: boolean) => (more ? "2.5rem" : "0px");

  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <nav
        ref={navRef}
        aria-label={label}
        onClick={keepContentInView ? scrollToContent : undefined}
        style={{
          maskImage: `linear-gradient(to right, transparent, black ${fade(overflow.start)}, black calc(100% - ${fade(overflow.end)}), transparent)`,
        }}
        className={`relative flex min-w-0 flex-1 scrollbar-none items-center overflow-x-auto ${className}`}
      >
        {children}
      </nav>
      {/* Keyboard users reach every link by tabbing, so these are for the
          pointer only */}
      <ScrollButton
        side="start"
        visible={overflow.start}
        onClick={() => scrollByPage(-1)}
      />
      <ScrollButton
        side="end"
        visible={overflow.end}
        onClick={() => scrollByPage(1)}
      />
    </div>
  );
}

function ScrollButton({
  side,
  visible,
  onClick,
}: {
  side: "start" | "end";
  visible: boolean;
  onClick: () => void;
}) {
  const Icon = side === "start" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={onClick}
      className={`rounded-compact absolute top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center border border-neutral-200 bg-white text-neutral-600 shadow-sm transition-opacity duration-150 hover:bg-neutral-50 hover:text-neutral-900 ${
        side === "start" ? "left-0" : "right-0"
      } ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
