"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteFeedback,
  getFeedbackPage,
  markFeedbackRead,
  type AdminFeedbackRow,
} from "@/app/lib/actions/admin";
import { refreshAdminBadges } from "@/components/admin/admin-tabs";
import { formatRelativeTime } from "@/app/lib/relativeTime";
import { Spinner } from "@/components/spinner";
import { Pagination } from "@/components/Pagination";

const PAGE_SIZE = 10;

export function FeedbackTable({
  initialItems,
  initialTotalCount,
  initialUnread = 0,
}: {
  initialItems: AdminFeedbackRow[];
  initialTotalCount: number;
  initialUnread?: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [unread, setUnread] = useState(initialUnread);
  const [markingId, setMarkingId] = useState<string | "all" | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  /** One item, or every unread one (id "all"). */
  async function handleMarkRead(id: string | "all") {
    setMarkingId(id);
    const result = await markFeedbackRead(id === "all" ? undefined : [id]);
    setMarkingId(null);
    if (!result.success) return alert(result.error);
    const { readAt } = result.data;
    setItems((prev) => prev.map((f) => (!f.read_at && (id === "all" || f.id === id) ? { ...f, read_at: readAt } : f)));
    setUnread((n) => (id === "all" ? 0 : Math.max(0, n - 1)));
    refreshAdminBadges();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this feedback?")) return;
    setDeletingId(id);
    const wasUnread = items.some((f) => f.id === id && !f.read_at);
    const result = await deleteFeedback(id);
    if (result.success) {
      setItems((prev) => prev.filter((f) => f.id !== id));
      setTotalCount((prev) => prev - 1);
      if (wasUnread) {
        setUnread((n) => Math.max(0, n - 1));
        refreshAdminBadges();
      }
    } else {
      alert(result.error);
      setDeletingId(null);
    }
  }

  // Same debounced-fetch shape as the public resource/article/discussion
  // grids — see resources-grid.tsx for why this is debounced rather than
  // cancelled via AbortController (Server Actions expose no signal).
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    let cancelled = false;
    const timeoutId = setTimeout(() => {
      async function fetchPage() {
        setLoading(true);
        const result = await getFeedbackPage({
          search,
          page,
          pageSize: PAGE_SIZE,
        });
        if (cancelled) return;
        if (result.success) {
          setItems(result.data.items);
          setTotalCount(result.data.totalCount);
          setUnread(result.data.unreadCount);
        }
        setLoading(false);
      }
      fetchPage();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [search, page]);

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap items-center gap-md">
        <input
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search feedback..."
          className="border rounded-lg px-md py-sm w-full max-w-100"
        />
        {unread > 0 && (
          <>
            <span className="text-label-md font-semibold text-primary">{unread} unread</span>
            <button
              type="button"
              onClick={() => handleMarkRead("all")}
              disabled={markingId !== null}
              className="rounded-lg border border-outline-variant px-sm py-xs text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary disabled:opacity-60 cursor-pointer inline-flex items-center gap-xs"
            >
              {markingId === "all" && <Spinner size={14} />}
              Mark all as read
            </button>
          </>
        )}
      </div>

      {!loading && items.length === 0 && (
        <p className="text-on-surface-variant">No feedback yet.</p>
      )}

      <div
        className={`flex flex-col gap-md transition-opacity ${loading ? "opacity-50" : ""}`}
      >
        {items.map((f) => (
          <div
            key={f.id}
            className={`bg-surface-container-lowest border-1 rounded-xl p-lg flex flex-col gap-sm ${f.read_at ? "border-outline-variant" : "border-primary"}`}
          >
            <div className="flex flex-row flex-wrap justify-between items-center gap-sm">
              <p className="font-bold text-body-md text-primary inline-flex items-center gap-sm">
                {!f.read_at && (
                  <span className="inline-flex items-center gap-xs rounded-full bg-error px-sm text-label-sm font-semibold text-on-error">
                    New
                  </span>
                )}
                {f.author_display_name ?? "Anonymous"}
              </p>
              <div className="flex flex-row items-center gap-md">
                <p className="text-on-surface-variant text-label-md">
                  {formatRelativeTime(f.created_at)}
                </p>
                {!f.read_at && (
                  <button
                    onClick={() => handleMarkRead(f.id)}
                    disabled={markingId !== null}
                    className="font-semibold text-on-surface cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
                  >
                    {markingId === f.id && <Spinner size={14} />}
                    Mark as read
                  </button>
                )}
                <button
                  onClick={() => handleDelete(f.id)}
                  disabled={deletingId === f.id}
                  className="text-error font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
                >
                  {deletingId === f.id && <Spinner size={14} />}
                  Delete
                </button>
              </div>
            </div>
            <p className="text-body-lg whitespace-pre-wrap">{f.content}</p>
          </div>
        ))}
      </div>
      <Pagination
        page={page}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
}
