"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import SortDropdown from "../articles/drop-down";
import Panel from "../home/article-section/article-panel";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import type { Resource } from "@/app/lib/types";
import {
  getResourcesPage,
  type ResourceSort,
} from "@/app/lib/actions/resources";
import { ResourceTypeTag, YEAR_OPTIONS } from "../pills";
import { SubjectFilterRow } from "@/components/shared/SubjectFilterRow";
import { pressQuiet, sm } from "@/components/design/kit";

export type FileType = "PDF" | "DOCX" | "PPTX" | "XLSX" | "Link" | "Other";

type Props = {
  initialItems: Resource[];
  initialTotalCount: number;
  // Lets a link like /resources?subject=Physics land already filtered —
  // the page itself resolves the query param server-side (see
  // app/resources/page.tsx) and hands it down as a plain prop rather than
  // this component reading the URL itself, so the first paint is already
  // correctly filtered instead of flashing "All" then re-fetching.
  initialSubject?: string;
  /** Published resources per subject (for the filter row); null = unknown. */
  subjectCounts?: Record<string, number> | null;
};

const PAGE_SIZE = 6;
const FILTERS_KEY = "dh-resources-filters";

const options = ["Newest", "Oldest", "Most Liked", "Most Downloaded"];
const SORT_MAP: Record<string, ResourceSort> = {
  Newest: "newest",
  Oldest: "oldest",
  "Most Liked": "most_liked",
  "Most Downloaded": "most_downloaded",
};
// "Exemplar" isn't a real type_tag value on its own (see resources.ts) —
// it's a browse-only filter that matches Exemplar - IA/EE/TOK together.
// Inserted right before the specific Exemplar - * entries.
const RESOURCE_TYPE_KEYS = Object.keys(ResourceTypeTag);
const exemplarIndex = RESOURCE_TYPE_KEYS.findIndex((t) =>
  t.startsWith("Exemplar"),
);
const opttionsType = [
  "All Types",
  ...RESOURCE_TYPE_KEYS.slice(0, exemplarIndex),
  "Exemplar",
  ...RESOURCE_TYPE_KEYS.slice(exemplarIndex),
];
const optionsYear = ["Any Year", ...YEAR_OPTIONS];

export default function ResourceGrid({ initialItems, initialTotalCount, initialSubject, subjectCounts = null }: Props) {
  const [type, setType] = useState("All Types");
  const [year, setYear] = useState("Any Year");
  const [selected, setSelected] = useState("Most Downloaded");
  const [active, setActive] = useState(initialSubject ?? "All");
  const [search, setSearch] = useState("");
  const [num, setNum] = useState(1);
  const [showEENotice, setShowEENotice] = useState(false);
  // Phones: Type, Year and Sort fold away behind "Filters" so the resources show sooner.
  const [showFilters, setShowFilters] = useState(false);

  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);

  const handleClick = (select: string) => {
    setSelected(select);
    setNum(1);
  };
  const handleClickT = (select: string) => {
    setType(select);
    setNum(1);
  };
  const handleClickY = (select: string) => {
    setYear(select);
    setNum(1);
  };

  // Back from a resource brings the search, filters and page back: they're
  // kept for this tab in sessionStorage (a ?subject= link starts fresh).
  // Storage is only readable after hydration, so restoring sets state here.
  /* eslint-disable react-hooks/set-state-in-effect */
  // Saving starts only once the saved filters are back, so the defaults
  // never overwrite them first.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    setRestored(true);
    if (initialSubject) return;
    try {
      const v = JSON.parse(sessionStorage.getItem(FILTERS_KEY) ?? "null");
      if (!v) return;
      if (typeof v.type === "string") setType(v.type);
      if (typeof v.year === "string") setYear(v.year);
      if (typeof v.selected === "string" && v.selected in SORT_MAP) setSelected(v.selected);
      if (typeof v.active === "string") setActive(v.active);
      if (typeof v.search === "string") setSearch(v.search);
      if (typeof v.num === "number" && v.num >= 1) setNum(v.num);
    } catch {
      // storage off: start fresh
    }
  }, [initialSubject]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ type, year, selected, active, search, num }));
    } catch {
      // not remembered; fine
    }
  }, [restored, type, year, selected, active, search, num]);

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      // Page 1 with default filters was already fetched server-side and
      // passed in as initialItems — skip the redundant duplicate fetch.
      isFirstRender.current = false;
      return;
    }

    let cancelled = false;

    // Server Actions called directly (not via <form action>) go through
    // Next's internal fetch with no way to pass/trigger an AbortSignal —
    // there's no public API for it. So rapid filter/sort/page changes were
    // each firing their own concurrent POST with nothing to stop them
    // piling up (the `cancelled` flag only ignores a stale *response*, it
    // never touches the in-flight request). Debouncing the trigger instead
    // collapses a burst of rapid changes into a single request once the
    // user pauses, which is what actually prevents the pileup.
    const timeoutId = setTimeout(() => {
      async function fetchPage() {
        setLoading(true);
        const result = await getResourcesPage({
          subject: active === "All" ? undefined : active,
          type: type === opttionsType[0] ? undefined : type,
          year: year === optionsYear[0] ? undefined : year,
          search: search.trim() || undefined,
          sort: SORT_MAP[selected],
          page: num,
          pageSize: PAGE_SIZE,
        });
        if (cancelled) return;
        if (result.success) {
          setItems(result.data.items);
          setTotalCount(result.data.totalCount);
        }
        setLoading(false);
      }

      fetchPage();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [active, type, year, search, selected, num]);

  const numButtons = Math.ceil(totalCount / PAGE_SIZE);
  const buttons: React.ReactNode[] = [];

  for (let i = 1; i <= numButtons; i++) {
    const isActive = num === i;
    const showPage = i <= 3 || i === numButtons || Math.abs(i - num) <= 1;

    if (showPage) {
      buttons.push(
        <button
          onClick={() => setNum(i)}
          className={`border-1 border-outline-variant h-10 w-9 items-center rounded cursor-pointer ${isActive ? "bg-primary text-on-primary" : "hover:bg-surface-container-high transition"}`}
          key={i}
        >
          {i}
        </button>,
      );
    } else if (
      (i === 4 && num > 4) ||
      (i === numButtons - 1 && Math.abs(i - num) > 1)
    ) {
      buttons.push(<span key={`ellipsis-${i}`}>...</span>);
    }
  }

  return (
    <div className="flex flex-col gap-gutter">
      {showEENotice &&
        createPortal(
          <span className="fixed bottom-[calc(var(--tabbar-h)+2rem)] left-1/2 -translate-x-1/2 z-100 whitespace-nowrap bg-secondary-container text-secondary text-label-md font-semibold px-lg py-sm rounded-full shadow-lg">
            EE exemplars are now organized under their subject
          </span>,
          document.body,
        )}
      <div className="flex flex-col bg-surface-container-lowest border-1 border-outline-variant p-md sm:p-lg rounded-xl gap-md sm:gap-margin">
        <div className="flex flex-row items-center gap-sm border-1 border-outline-variant rounded-lg px-3 py-2">
          <Search size={18} className="text-on-surface-variant shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setNum(1);
            }}
            className="w-full outline-none text-body-md"
            placeholder="Search resources by title..."
          />
        </div>
        <div className="flex flex-col gap-sm sm:gap-md">
          <h2 className="text-label-md sm:text-body-md text-on-surface-variant sm:text-on-surface">Subject Areas</h2>
          <div className="flex flex-row gap-sm flex-wrap">
            <SubjectFilterRow
              counts={subjectCounts}
              active={active}
              onSelect={(pill) => {
                setActive(pill);
                setNum(1);
                if (pill === "EE") {
                  setShowEENotice(true);
                  setTimeout(() => setShowEENotice(false), 4000);
                }
              }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className={`${pressQuiet} ${sm} sm:hidden self-start cursor-pointer`}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          {showFilters ? "Hide filters" : "Type, year and sort"}
          {!showFilters && (type !== opttionsType[0] ? 1 : 0) + (year !== optionsYear[0] ? 1 : 0) + (selected !== "Most Downloaded" ? 1 : 0) > 0 && (
            <span className="rounded-full bg-primary text-on-primary px-1.5 text-label-sm tabular-nums">{(type !== opttionsType[0] ? 1 : 0) + (year !== optionsYear[0] ? 1 : 0) + (selected !== "Most Downloaded" ? 1 : 0)}</span>
          )}
        </button>

        <div className={`${showFilters ? "flex" : "hidden"} sm:flex flex-col sm:flex-row gap-md sm:gap-margin w-full`}>
          <div className="flex flex-col gap-sm sm:basis-1/3">
            <p className="text-on-surface-variant">Resource Type</p>
            <div>
              <SortDropdown
                options={opttionsType}
                selected={type}
                handleClick={handleClickT}
                placeholder="Select Type"
              />
            </div>
          </div>
          <div className="flex flex-col gap-sm sm:basis-1/3">
            <p className="text-on-surface-variant">Year</p>
            <div>
              <SortDropdown
                options={optionsYear}
                selected={year}
                handleClick={handleClickY}
                placeholder="Select Year"
              />
            </div>
          </div>

          <div className="flex flex-col gap-sm sm:basis-1/3">
            <p className="text-on-surface-variant">Sort by</p>
            <div>
              <SortDropdown
                options={options}
                selected={selected}
                handleClick={handleClick}
                placeholder="Sort by"
              />
            </div>
          </div>
          <button
            type="button"
            className={`${pressQuiet} ${sm} self-end`}
            onClick={() => {
              setType(opttionsType[0]);
              setYear(optionsYear[0]);
              setNum(1);
            }}
          >
            Clear
          </button>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter transition-opacity ${loading ? "opacity-50" : ""}`}
      >
        {items.map((resource) => (
          <div key={resource.id}>
            <Panel resource={resource} />
          </div>
        ))}
        {!loading && items.length === 0 && (
          <p className="text-on-surface-variant text-body-md">
            No resources match these filters yet.
          </p>
        )}
      </div>

      {numButtons > 1 && (
        <div className="flex flex-row gap-sm items-center justify-content-center place-content-center">
          <button
            onClick={() => {
              if (num !== 1) setNum(num - 1);
            }}
          >
            <div className="p-sm rounded border-outline-variant border-1 h-10 hover:bg-surface-container-high transition cursor-pointer">
              <ChevronLeft />
            </div>
          </button>
          {buttons.map((button) => button)}
          <button
            onClick={() => {
              if (num < numButtons) setNum(num + 1);
            }}
          >
            <div className="p-sm rounded border-outline-variant border-1 h-10 hover:bg-surface-container-high transition cursor-pointer">
              <ChevronRight />
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
