"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, ExternalLink, Search, X } from "lucide-react";
import { useModalDialog } from "@/components/Modal";
import { useUser } from "@/context/UserContext";
import { useConfirmLeave } from "./UnsavedChangesGuard";
import {
  getSearchItems,
  searchItems,
  type SearchItem,
} from "@/lib/searchPalette";

// The dashboard's search palette: the Hub's pages and the views inside them
// (lib/searchPalette.ts), opened from the desktop top bar, the mobile
// header's search button, Ctrl/⌘+K anywhere, or / when not typing. A native
// modal <dialog> (.modal-palette in css/globals.css): full screen on phones,
// a card near the top from sm up.

const SearchPaletteContext = createContext<(() => void) | null>(null);

// Opens the palette
export function useOpenSearch() {
  const open = useContext(SearchPaletteContext);
  if (!open) {
    throw new Error("useOpenSearch must be used within SearchPaletteProvider");
  }
  return open;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.isContentEditable);

export function SearchPaletteProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat) return;
      const isShortcut =
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "k";
      const isSlash =
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isTyping(e.target);
      if (!isShortcut && !isSlash) return;

      const palette = document.querySelector("dialog.modal-palette[open]");
      if (palette) {
        // Ctrl/⌘+K again closes it (and never reaches the browser's own
        // search shortcut)
        if (isShortcut) {
          e.preventDefault();
          setOpen(false);
        }
        return;
      }
      // Not over another modal or the mobile drawer
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <SearchPaletteContext value={() => setOpen(true)}>
      {children}
      <SearchPalette open={open} onClose={() => setOpen(false)} />
    </SearchPaletteContext>
  );
}

// "⌘" on Apple devices, "Ctrl" elsewhere (and on the server)
export function useShortcutModifier() {
  return useSyncExternalStore(
    noopSubscribe,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}
const noopSubscribe = () => () => {};

function SearchPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { roles, memberships } = useUser();
  const router = useRouter();
  const confirmLeave = useConfirmLeave();
  const ref = useModalDialog(open, false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // Start empty each time it opens
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }

  const allItems = useMemo(
    () => getSearchItems({ roles, memberships }),
    [roles, memberships],
  );
  const results = useMemo(
    () => searchItems(allItems, query),
    [allItems, query],
  );
  const searching = query.trim() !== "";

  // showModal() focuses the dialog's first focusable control, which is the
  // input, but only once it's displayed
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document
      .getElementById(optionId(activeIndex))
      ?.scrollIntoView({ block: "nearest" });
    // optionId only depends on listId, which never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeIndex, results]);

  const go = (item: SearchItem) => {
    onClose();
    if (item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    // Asks first if a form would lose input
    confirmLeave(() => router.push(item.href));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActiveIndex(
        (index) => (index + step + results.length) % results.length,
      );
    } else if (e.key === "Home" && e.ctrlKey) {
      setActiveIndex(0);
    } else if (e.key === "End" && e.ctrlKey) {
      setActiveIndex(Math.max(results.length - 1, 0));
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const item = results[activeIndex];
      if (item) go(item);
    }
  };

  // While browsing, items sit under their group's heading; while searching
  // they're one list in rank order, each tagged with its group
  const sections = groupResults(results, searching);

  return (
    <dialog
      ref={ref}
      aria-label="Search the Hub"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal modal-palette app-scrollbars"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-neutral-200 px-4">
        <Search
          aria-hidden="true"
          className="h-4.5 w-4.5 shrink-0 text-neutral-400"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            results.length > 0 ? optionId(activeIndex) : undefined
          }
          aria-label="Search pages and actions"
          placeholder="Search pages and actions…"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-neutral-900 outline-none placeholder:text-neutral-400"
        />
        <kbd className="rounded-compact hidden shrink-0 border border-neutral-200 px-1.5 py-0.5 font-sans text-[11px] text-neutral-500 sm:block">
          Esc
        </kbd>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="rounded-control -mr-2 p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 sm:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        id={listId}
        role="listbox"
        aria-label="Results"
        className="scrollbar-below-border sm:scrollbar-above-border min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white p-2"
      >
        {results.length === 0 && (
          <p className="px-3 py-10 text-center text-sm text-neutral-500">
            Nothing matches &ldquo;{query.trim()}&rdquo;.
          </p>
        )}

        {sections.map(({ group, items }) => (
          <div
            key={group ?? "results"}
            role={group ? "group" : undefined}
            aria-label={group ?? undefined}
            className="mb-1 last:mb-0"
          >
            {group && (
              <div
                aria-hidden="true"
                className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-[0.14em] text-neutral-400 uppercase"
              >
                {group}
              </div>
            )}
            {items.map(({ item, index }) => {
              const isActive = index === activeIndex;
              return (
                <div
                  key={item.key}
                  id={optionId(index)}
                  role="option"
                  aria-selected={isActive}
                  onMouseMove={() => {
                    if (!isActive) setActiveIndex(index);
                  }}
                  onClick={() => go(item)}
                  className={`rounded-control flex min-h-10 cursor-pointer items-center gap-3 px-3 py-2 text-sm ${
                    isActive ? "bg-red-50 text-red-950" : "text-neutral-700"
                  }`}
                >
                  <item.Icon
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 ${isActive ? "text-red-900" : "text-neutral-400"}`}
                  />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.external && (
                    <>
                      <ExternalLink
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-neutral-400"
                      />
                      <span className="sr-only">(opens in a new tab)</span>
                    </>
                  )}
                  {searching && (
                    <span className="shrink-0 text-[11px] text-neutral-400">
                      {item.group}
                    </span>
                  )}
                  {isActive && (
                    <CornerDownLeft
                      aria-hidden="true"
                      className="hidden h-3.5 w-3.5 shrink-0 text-red-900/60 sm:block"
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="hidden shrink-0 items-center gap-4 border-t border-neutral-100 bg-neutral-50 px-4 py-2 text-[11px] text-neutral-500 sm:flex">
        <span>
          <Key>↑</Key> <Key>↓</Key> to move
        </span>
        <span>
          <Key>Enter</Key> to open
        </span>
        <span>
          <Key>Esc</Key> to close
        </span>
      </div>
    </dialog>
  );
}

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="rounded-compact border border-neutral-200 bg-white px-1 py-px font-sans text-[10px] text-neutral-600">
    {children}
  </kbd>
);

// The results as rendered: one untitled section while searching, else one
// per group in the order groups first appear. Each item keeps its index in
// `results`, which the arrow keys and Enter go by.
function groupResults(results: SearchItem[], searching: boolean) {
  const sections: {
    group: string | null;
    items: { item: SearchItem; index: number }[];
  }[] = [];
  results.forEach((item, index) => {
    const group = searching ? null : item.group;
    const section = sections.find((entry) => entry.group === group);
    if (section) section.items.push({ item, index });
    else sections.push({ group, items: [{ item, index }] });
  });
  return sections;
}
