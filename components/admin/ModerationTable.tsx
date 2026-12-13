"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, EyeOff, Eye, Hourglass, Search, Trash2, X } from "lucide-react";
import {
  adminDeleteArticle,
  adminDeleteComment,
  adminDeleteDiscussion,
  adminDeleteResource,
  adminApproveMany,
  adminSetArticlePublished,
  adminSetResourcePublished,
  getAdminCommentsPage,
  getReviewPreview,
  type AdminCommentRow,
  type ModerationCounts,
  type ReviewPreview,
} from "@/app/lib/actions/admin-moderation";
import {
  getAdminArticlesPage,
  getAdminDiscussionsPage,
  getAdminResourcesPage,
  type AdminContentRow,
} from "@/app/lib/actions/admin";
import { Dialog } from "@/components/shared/Dialog";
import { Pagination } from "@/components/Pagination";
import { Spinner } from "@/components/spinner";

type Tab = "resources" | "articles" | "comments" | "discussions";
const PAGE_SIZE = 10;
const LABELS: Record<Tab, { plural: string; singular: string }> = {
  resources: { plural: "Resources", singular: "resource" },
  articles: { plural: "Articles", singular: "article" },
  comments: { plural: "Comments", singular: "comment" },
  discussions: { plural: "Discussions", singular: "discussion" },
};
const th = "px-md py-sm text-label-sm font-semibold text-on-surface-variant uppercase";

type Row = { id: string; kind: "content"; item: AdminContentRow } | { id: string; kind: "comment"; item: AdminCommentRow };

function contentLink(tab: Tab, item: AdminContentRow): string {
  if (tab === "resources") return `/resources/${item.id}`;
  if (tab === "articles") return `/articles/${item.slug}`;
  return `/profile/${item.author_id}`;
}

type ReviewTab = "resources" | "articles";
const PENDING_KEY = { resources: "pendingResources", articles: "pendingArticles" } as const;

async function fetchRows(tab: Tab, search: string, page: number, pendingOnly: boolean): Promise<{ rows: Row[]; total: number } | { error: string }> {
  if (tab === "comments") {
    const r = await getAdminCommentsPage({ search, page, pageSize: PAGE_SIZE });
    return r.success ? { rows: r.data.items.map((item) => ({ id: item.id, kind: "comment" as const, item })), total: r.data.totalCount } : { error: r.error };
  }
  const load = tab === "resources" ? getAdminResourcesPage : tab === "articles" ? getAdminArticlesPage : getAdminDiscussionsPage;
  const r = await load({ search, page, pageSize: PAGE_SIZE, pendingOnly: pendingOnly && tab !== "discussions" });
  return r.success ? { rows: r.data.items.map((item) => ({ id: item.id, kind: "content" as const, item })), total: r.data.totalCount } : { error: r.error };
}

/** Moderation: approve what students post, find user content, hide it, or delete it for good. */
export function ModerationTable({ initialCounts }: { initialCounts: ModerationCounts }) {
  // Open on the review queue when something is waiting.
  const [tab, setTab] = useState<Tab>(initialCounts.pendingResources === 0 && initialCounts.pendingArticles > 0 ? "articles" : "resources");
  const [pendingOnly, setPendingOnly] = useState(initialCounts.pendingResources + initialCounts.pendingArticles > 0);
  const [reviewing, setReviewing] = useState<{ row: Row & { kind: "content" }; preview: ReviewPreview | null; error: string | null } | null>(null);
  const [counts, setCounts] = useState(initialCounts);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Row | null>(null);
  // Waiting rows ticked for "Approve selected" (ids on the current page).
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  // Debounced fetch: Server Actions have no abort signal, so stale answers are dropped instead.
  const first = useRef(true);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(
      async () => {
        setLoading(true);
        const res = await fetchRows(tab, search, page, pendingOnly);
        if (cancelled) return;
        if ("error" in res) setError(res.error);
        else {
          setError(null);
          setRows(res.rows);
          setTotal(res.total);
          setSelected(new Set());
        }
        setLoading(false);
      },
      first.current ? 0 : 300,
    );
    first.current = false;
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [tab, search, page, pendingOnly, reloadKey]);

  const waitingOnPage = rows.filter((r) => r.kind === "content" && r.item.pending_review).map((r) => r.id);
  const allWaitingTicked = waitingOnPage.length > 0 && waitingOnPage.every((id) => selected.has(id));

  function toggleSelected(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function approveSelected() {
    if (tab !== "resources" && tab !== "articles") return;
    const ids = [...selected];
    if (ids.length === 0) return;
    setBusy("batch");
    const res = await adminApproveMany(tab, ids);
    setBusy(null);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setError(null);
    setNotice(`Approved and published ${res.data.approved} ${res.data.approved === 1 ? LABELS[tab].singular : LABELS[tab].plural.toLowerCase()}.`);
    setCounts((c) => ({ ...c, [PENDING_KEY[tab]]: Math.max(0, c[PENDING_KEY[tab]] - res.data.approved) }));
    setSelected(new Set());
    // Reload the page: in the waiting list the next ones move up.
    setReloadKey((k) => k + 1);
  }

  async function setPublished(row: Row & { kind: "content" }, next: boolean) {
    setBusy(row.id);
    const res = tab === "resources" ? await adminSetResourcePublished(row.id, next) : await adminSetArticlePublished(row.id, next);
    if (res.success) {
      const wasPending = !!row.item.pending_review;
      if (wasPending && (tab === "resources" || tab === "articles")) {
        setCounts((c) => ({ ...c, [PENDING_KEY[tab]]: Math.max(0, c[PENDING_KEY[tab]] - 1) }));
      }
      if (wasPending && pendingOnly) {
        setRows((rs) => rs.filter((r) => r.id !== row.id));
        setTotal((n) => n - 1);
      } else {
        setRows((rs) => rs.map((r) => (r.id === row.id && r.kind === "content" ? { ...r, item: { ...r.item, published: next, pending_review: false } } : r)));
      }
      setError(null);
      setReviewing(null);
    } else setError(res.error);
    setBusy(null);
  }

  async function openReview(row: Row & { kind: "content" }) {
    setReviewing({ row, preview: null, error: null });
    const res = await getReviewPreview(tab as ReviewTab, row.id);
    setReviewing((r) => (r && r.row.id === row.id ? { ...r, preview: res.success ? res.data : null, error: res.success ? null : res.error } : r));
  }

  async function confirmDelete() {
    const row = confirming;
    if (!row) return;
    setBusy(row.id);
    const del = { resources: adminDeleteResource, articles: adminDeleteArticle, comments: adminDeleteComment, discussions: adminDeleteDiscussion }[tab];
    const res = await del(row.id);
    setBusy(null);
    setConfirming(null);
    if (res.success) {
      setRows((rs) => rs.filter((r) => r.id !== row.id));
      setTotal((n) => n - 1);
      setCounts((c) => ({ ...c, [tab]: c[tab] - 1 }));
      setError(null);
    } else setError(res.error);
  }

  const canHide = tab === "resources" || tab === "articles";

  return (
    <div className="flex flex-col gap-md">
      <div role="tablist" aria-label="Content type" className="flex flex-wrap gap-xs">
        {(Object.keys(LABELS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setSearch("");
              setPage(1);
              setSelected(new Set());
              setNotice(null);
            }}
            className={`rounded-full px-md py-xs text-label-md font-semibold cursor-pointer transition-colors ${
              tab === t ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            {LABELS[t].plural} <span className="tabular-nums opacity-80">({counts[t].toLocaleString()})</span>
            {(t === "resources" || t === "articles") && counts[PENDING_KEY[t]] > 0 && (
              <span className="ml-xs rounded-full bg-tertiary-container text-on-tertiary-container px-xs text-label-sm tabular-nums">
                {counts[PENDING_KEY[t]]} waiting
              </span>
            )}
          </button>
        ))}
      </div>

      {canHide && (
        <label className="inline-flex items-center gap-sm text-label-md font-semibold text-on-surface-variant cursor-pointer w-fit">
          <input
            type="checkbox"
            checked={pendingOnly}
            onChange={(e) => {
              setPendingOnly(e.target.checked);
              setPage(1);
            }}
          />
          Only show what&apos;s waiting for review
        </label>
      )}

      <label className="relative w-full max-w-100">
        <span className="sr-only">Search</span>
        <Search size={16} className="absolute left-sm top-1/2 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={tab === "comments" ? "Search comment text…" : "Search by title…"}
          className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-9 pr-md py-sm text-body-md"
        />
      </label>

      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}

      {canHide && waitingOnPage.length > 0 && (
        <div className="flex flex-wrap items-center gap-sm rounded-xl border border-outline-variant bg-surface-container-low px-md py-sm">
          <label className="inline-flex items-center gap-sm text-label-md font-semibold text-on-surface-variant cursor-pointer">
            <input
              type="checkbox"
              checked={allWaitingTicked}
              onChange={() => setSelected(allWaitingTicked ? new Set() : new Set(waitingOnPage))}
            />
            Select all {waitingOnPage.length} waiting on this page
          </label>
          <span className="text-label-md text-on-surface-variant tabular-nums">{selected.size} selected</span>
          <button
            type="button"
            onClick={approveSelected}
            disabled={selected.size === 0 || busy !== null}
            className="ml-auto inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {busy === "batch" ? <Spinner size={14} /> : <Check size={14} aria-hidden="true" />} Approve selected
          </button>
        </div>
      )}

      {notice && (
        <p role="status" className="text-label-md text-secondary">
          {notice}
        </p>
      )}

      <div className={`overflow-x-auto rounded-2xl border border-outline-variant bg-surface-container-lowest transition-opacity ${loading ? "opacity-50" : ""}`}>
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-outline-variant">
              {canHide && (
                <th className={`${th} w-px`}>
                  <span className="sr-only">Select</span>
                </th>
              )}
              <th className={th}>{tab === "comments" ? "Comment" : "Title"}</th>
              <th className={th}>Author</th>
              {tab === "comments" ? <th className={th}>On</th> : <th className={th}>Likes</th>}
              {canHide && <th className={th}>Status</th>}
              <th className={th}>Created</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const c = row.kind === "content" ? row.item : null;
              const m = row.kind === "comment" ? row.item : null;
              return (
                <tr key={row.id} className="border-b border-outline-variant last:border-b-0 align-top">
                  {canHide && (
                    <td className="pl-md py-sm">
                      {c?.pending_review && (
                        <input
                          type="checkbox"
                          checked={selected.has(row.id)}
                          onChange={() => toggleSelected(row.id)}
                          aria-label={`Select “${c.title}”`}
                          className="mt-1 cursor-pointer"
                        />
                      )}
                    </td>
                  )}
                  <td className="px-md py-sm max-w-120">
                    {c ? (
                      <Link href={contentLink(tab, c)} className="font-semibold text-primary hover:underline">
                        {c.title}
                      </Link>
                    ) : (
                      <p className="text-body-md text-on-surface whitespace-pre-wrap break-words line-clamp-4">{m!.content}</p>
                    )}
                  </td>
                  <td className="px-md py-sm">
                    <Link href={`/profile/${(c ?? m!).author_id}`} className="text-primary hover:underline">
                      {(c ?? m!).author_display_name}
                    </Link>
                  </td>
                  {m ? (
                    <td className="px-md py-sm text-body-md">
                      {m.target ? (
                        <Link href={m.target.href} className="text-primary hover:underline">
                          {m.target.title}
                        </Link>
                      ) : (
                        <span className="text-on-surface-variant">Deleted</span>
                      )}
                    </td>
                  ) : (
                    <td className="px-md py-sm text-body-md tabular-nums">{c!.like_count}</td>
                  )}
                  {canHide && c && c.pending_review && (
                    <td className="px-md py-sm">
                      <button
                        type="button"
                        onClick={() => openReview(row as Row & { kind: "content" })}
                        disabled={busy === row.id}
                        className="inline-flex items-center gap-xs rounded-full px-md py-px text-label-md font-semibold cursor-pointer disabled:opacity-50 bg-tertiary-container text-on-tertiary-container"
                        title="Read it, then approve or reject"
                      >
                        <Hourglass size={12} aria-hidden="true" /> Review
                      </button>
                    </td>
                  )}
                  {canHide && c && !c.pending_review && (
                    <td className="px-md py-sm">
                      <button
                        type="button"
                        onClick={() => setPublished(row as Row & { kind: "content" }, !c.published)}
                        disabled={busy === row.id}
                        className={`inline-flex items-center gap-xs rounded-full px-md py-px text-label-md font-semibold cursor-pointer disabled:opacity-50 ${
                          c.published ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container text-on-surface-variant"
                        }`}
                        title={c.published ? "Hide from the site" : "Publish"}
                      >
                        {c.published ? <Eye size={12} aria-hidden="true" /> : <EyeOff size={12} aria-hidden="true" />}
                        {c.published ? "Published" : "Hidden"}
                      </button>
                    </td>
                  )}
                  <td className="px-md py-sm text-label-md text-on-surface-variant whitespace-nowrap">{new Date((c ?? m!).created_at).toLocaleDateString()}</td>
                  <td className="px-md py-sm text-right">
                    <button
                      type="button"
                      onClick={() => setConfirming(row)}
                      disabled={busy === row.id}
                      aria-label={`Delete this ${LABELS[tab].singular}`}
                      className="inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold text-error hover:bg-error-container disabled:opacity-50 cursor-pointer"
                    >
                      {busy === row.id ? <Spinner size={14} /> : <Trash2 size={14} aria-hidden="true" />} Delete
                    </button>
                  </td>
                </tr>
              );
            })}
            {!loading && rows.length === 0 && (
              <tr>
                <td className="px-md py-lg text-center text-on-surface-variant" colSpan={canHide ? 7 : 6}>
                  {pendingOnly && canHide ? `No ${LABELS[tab].plural.toLowerCase()} waiting for review.` : `No ${LABELS[tab].plural.toLowerCase()} found.`}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalCount={total} pageSize={PAGE_SIZE} onPageChange={setPage} />

      {reviewing && (
        <Dialog
          title={reviewing.preview?.title ?? `Review this ${LABELS[tab].singular}`}
          onClose={() => setReviewing(null)}
          width="max-w-180"
          footer={
            <>
              <button
                type="button"
                onClick={() => setPublished(reviewing.row, false)}
                disabled={busy !== null}
                className="inline-flex items-center gap-xs rounded-lg px-md py-sm text-label-md font-semibold text-error hover:bg-error-container disabled:opacity-60 cursor-pointer"
              >
                <X size={14} aria-hidden="true" /> Reject (keep hidden)
              </button>
              <button
                type="button"
                onClick={() => setPublished(reviewing.row, true)}
                disabled={busy !== null || !reviewing.preview}
                className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {busy === reviewing.row.id ? <Spinner size={14} /> : <Check size={14} aria-hidden="true" />} Approve and publish
              </button>
            </>
          }
        >
          {reviewing.error ? (
            <p role="alert" className="text-body-md text-error">{reviewing.error}</p>
          ) : !reviewing.preview ? (
            <div className="flex justify-center py-lg"><Spinner size={20} /></div>
          ) : (
            <div className="flex flex-col gap-md">
              <p className="text-label-md text-on-surface-variant">
                By {reviewing.preview.author_display_name}
                {reviewing.preview.tags.length > 0 && <> · {reviewing.preview.tags.join(" · ")}</>}
              </p>
              {reviewing.preview.file_url && (
                <a href={reviewing.preview.file_url} target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline break-all">
                  Open the uploaded file
                </a>
              )}
              {reviewing.preview.link_url && (
                <a href={reviewing.preview.link_url} target="_blank" rel="noopener noreferrer nofollow" className="text-primary hover:underline break-all">
                  {reviewing.preview.link_url}
                </a>
              )}
              {reviewing.preview.body ? (
                reviewing.preview.isHtml ? (
                  <div
                    className="article-content text-body-md text-on-surface max-h-[50vh] overflow-y-auto rounded-lg border border-outline-variant p-md"
                    dangerouslySetInnerHTML={{ __html: reviewing.preview.body }}
                  />
                ) : (
                  <p className="text-body-md text-on-surface whitespace-pre-wrap break-words">{reviewing.preview.body}</p>
                )
              ) : (
                <p className="text-body-md text-on-surface-variant">No description.</p>
              )}
            </div>
          )}
        </Dialog>
      )}

      {confirming && (
        <Dialog
          title={`Delete this ${LABELS[tab].singular}?`}
          onClose={() => setConfirming(null)}
          width="max-w-110"
          footer={
            <>
              <button type="button" onClick={() => setConfirming(null)} className="rounded-lg px-md py-sm text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={busy !== null}
                className="rounded-lg bg-error text-on-error px-md py-sm text-label-md font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                Delete for good
              </button>
            </>
          }
        >
          <p className="text-body-md text-on-surface-variant">
            {confirming.kind === "comment"
              ? `“${confirming.item.content.slice(0, 160)}${confirming.item.content.length > 160 ? "…" : ""}” by ${confirming.item.author_display_name}.`
              : `“${confirming.item.title}” by ${confirming.item.author_display_name}.`}{" "}
            This can&apos;t be undone.
            {tab === "resources" && " The uploaded file is removed too."}
          </p>
        </Dialog>
      )}
    </div>
  );
}
