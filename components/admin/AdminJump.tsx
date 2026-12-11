"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, UserSearch } from "lucide-react";
import { ADMIN_GROUPS, ADMIN_SUBPAGES } from "@/components/admin/admin-tabs";

type Option = { href: string; label: string; Icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" }>; hint?: string };

const PAGES = [...ADMIN_GROUPS.flatMap((g) => g.tabs.map((t) => ({ ...t, hint: g.label }))), ...ADMIN_SUBPAGES];

/** Quick jump (⌘K, Ctrl+K or "/"): any admin page, or straight to a user search. */
export function AdminJump() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      setQuery("");
      setActive(0);
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const options = useMemo<Option[]>(() => {
    const q = query.trim().toLowerCase();
    const pages = q ? PAGES.filter((p) => `${p.label} ${p.keywords ?? ""}`.toLowerCase().includes(q)) : PAGES;
    const out: Option[] = pages.map((p) => ({ href: p.href, label: p.label, Icon: p.Icon, hint: "hint" in p ? (p.hint as string) : undefined }));
    if (q) out.push({ href: `/admin/users?q=${encodeURIComponent(query.trim())}`, label: `Find user “${query.trim()}”`, Icon: UserSearch, hint: "Name or email" });
    return out;
  }, [query]);

  function go(o: Option | undefined) {
    if (!o) return;
    setOpen(false);
    router.push(o.href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-sm rounded-full border border-outline-variant bg-surface-container-lowest px-md py-sm text-body-md text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
      >
        <Search size={16} aria-hidden="true" />
        Jump to a page or user
        <kbd className="hidden sm:inline rounded border border-outline-variant px-1.5 text-label-sm font-semibold">⌘K</kbd>
      </button>

      <dialog
        ref={dialog}
        aria-label="Jump to"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="m-auto mt-[12vh] w-[min(560px,calc(100vw-2rem))] rounded-2xl border border-outline-variant bg-surface-container-lowest p-0 text-on-surface shadow-xl backdrop:bg-black/40"
      >
        <div className="flex items-center gap-sm border-b border-outline-variant px-md">
          <Search size={18} aria-hidden="true" className="text-on-surface-variant" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(options.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(options[active]);
              }
            }}
            placeholder="Page name, or a user's name or email…"
            aria-label="Search admin pages and users"
            aria-controls="admin-jump-list"
            aria-activedescendant={options[active] ? `admin-jump-${active}` : undefined}
            className="w-full bg-transparent py-md text-body-lg outline-none"
          />
        </div>
        <ul id="admin-jump-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-xs">
          {options.map((o, i) => (
            <li
              key={o.href}
              id={`admin-jump-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(o)}
              className={`flex cursor-pointer items-center gap-sm rounded-xl px-md py-sm text-body-md ${i === active ? "bg-primary text-on-primary" : "text-on-surface"}`}
            >
              <o.Icon size={16} aria-hidden="true" />
              <span className="flex-1 font-semibold">{o.label}</span>
              {o.hint && <span className={`text-label-sm ${i === active ? "text-on-primary/80" : "text-on-surface-variant"}`}>{o.hint}</span>}
            </li>
          ))}
        </ul>
        <p className="border-t border-outline-variant px-md py-xs text-label-sm text-on-surface-variant">↑ ↓ to move · Enter to open · Esc to close · “/” opens this from anywhere in Admin</p>
      </dialog>
    </>
  );
}
