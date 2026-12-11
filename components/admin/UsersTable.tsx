"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  updateAuthorTrustScore,
  deleteUserAsAdmin,
  getUsersPage,
  type AdminUserRow,
} from "@/app/lib/actions/admin";
import { adminClearProfile, adminResetName, adminSetRestriction, type RestrictionChange } from "@/app/lib/actions/admin-moderation";
import { isBlockedName, isJunkName } from "@/lib/names";
import { isAdmin } from "@/app/lib/admin";
import { Avatar } from "@/components/avatar";
import { Spinner } from "@/components/spinner";
import { Pagination } from "@/components/Pagination";

const PAGE_SIZE = 10;

type View = "members" | "guests" | "restricted";
const VIEWS: [View, string][] = [["members", "Members"], ["guests", "Guests"], ["restricted", "Muted or banned"]];

export function UsersTable({
  initialItems,
  initialTotalCount,
  initialSearch = "",
}: {
  initialItems: AdminUserRow[];
  initialTotalCount: number;
  /** Already applied to initialItems (from ?q=). */
  initialSearch?: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<View>("members");
  const [loading, setLoading] = useState(false);

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function removeUser(id: string) {
    setItems((prev) => prev.filter((u) => u.id !== id));
    setTotalCount((prev) => prev - 1);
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
        const result = await getUsersPage({ search, page, pageSize: PAGE_SIZE, guests: view === "guests", restricted: view === "restricted" });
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
  }, [search, page, view]);

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-row flex-wrap gap-xs" role="group" aria-label="Which users">
        {VIEWS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => { setView(v); setPage(1); }}
            className={`px-md py-1 rounded-full text-label-md font-semibold cursor-pointer transition ${
              view === v ? "bg-primary-container text-on-primary" : "bg-surface-container text-on-surface-variant hover:opacity-80"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <input
        value={search}
        onChange={(e) => handleSearchChange(e.target.value)}
        placeholder="Search by name or email..."
        className="border rounded-lg px-md py-sm w-full max-w-100"
      />
      <div
        className={`overflow-x-auto bg-surface-container-lowest border-1 border-outline-variant rounded-xl transition-opacity ${loading ? "opacity-50" : ""}`}
      >
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-1 border-outline-variant text-on-surface-variant text-label-md uppercase">
              <th className="p-md">User</th>
              <th className="p-md">Points</th>
              <th className="p-md">Trust Score</th>
              <th className="p-md">Pro</th>
              <th className="p-md">Joined</th>
              <th className="p-md">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <UserRow key={u.id} user={u} onDelete={() => removeUser(u.id)} />
            ))}
            {!loading && items.length === 0 && (
              <tr>
                <td className="p-md text-on-surface-variant" colSpan={6}>
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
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

function UserRow({
  user,
  onDelete,
}: {
  user: AdminUserRow;
  onDelete: () => void;
}) {
  const [score, setScore] = useState(user.author_trust_score);
  const proUntil = user.pro_expires_at === "infinity" ? Infinity : user.pro_expires_at ? Date.parse(user.pro_expires_at) : 0;
  // eslint-disable-next-line react-hooks/purity -- a render-time clock is fine for this label
  const isPro = user.is_pro && proUntil > Date.now();
  const [savingScore, setSavingScore] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(user.display_name);
  const [r, setR] = useState(user.restriction ?? { muted: false, leaderboard_banned: false, banned: false, reason: null });
  const [busy, setBusy] = useState<string | null>(null);
  const nameFlag = isBlockedName(name) ? "Blocked words" : isJunkName(name) ? "Looks like junk" : null;

  async function handleResetName() {
    if (!confirm(`Reset ${name}'s name to "Player"? They can pick a new one.`)) return;
    setBusy("name");
    setError(null);
    const result = await adminResetName(user.id);
    if (result.success) setName("Player");
    else setError(result.error);
    setBusy(null);
  }

  async function handleRestrict(key: keyof Omit<RestrictionChange, "reason">, on: boolean, what: string) {
    let reason: string | null | undefined;
    if (on) {
      const typed = prompt(`${what} ${name}? Optional note for yourself (why):`, r.reason ?? "");
      if (typed === null) return;
      reason = typed;
    }
    setBusy(key);
    setError(null);
    const result = await adminSetRestriction(user.id, { [key]: on, ...(reason !== undefined ? { reason } : {}) });
    if (result.success) setR((prev) => ({ ...prev, [key]: on, ...(reason !== undefined ? { reason } : {}) }));
    else setError(result.error);
    setBusy(null);
  }

  async function handleSaveScore() {
    setSavingScore(true);
    setError(null);
    const result = await updateAuthorTrustScore(user.id, score);
    if (!result.success) setError(result.error);
    setSavingScore(false);
  }

  async function handleClearProfile() {
    if (!confirm(`Clear ${user.display_name}'s bio and profile picture? Their account and content stay.`)) return;
    setClearing(true);
    setError(null);
    const result = await adminClearProfile(user.id);
    if (result.success) setCleared(true);
    else setError(result.error);
    setClearing(false);
  }

  async function handleDelete() {
    if (
      !confirm(
        `Permanently delete ${user.display_name}'s account? This removes their account and everything they created (resources, articles, discussions, comments). This can't be undone.`,
      )
    )
      return;

    setDeleting(true);
    setError(null);
    const result = await deleteUserAsAdmin(user.id);
    if (result.success) onDelete();
    else {
      setError(result.error);
      setDeleting(false);
    }
  }

  return (
    <tr className="border-b-1 border-outline-variant last:border-b-0 align-top">
      <td className="p-md">
        <Link
          href={`/profile/${user.id}`}
          className="flex flex-row items-center gap-sm hover:underline w-fit"
        >
          <Avatar src={user.avatar_url} name={name} size={32} />
          <div className="flex flex-col">
            <p className="font-bold text-body-md text-primary">
              {name}
            </p>
            <p className="text-on-surface-variant text-label-sm">
              {user.is_guest ? "Guest" : user.email}
            </p>
          </div>
        </Link>
        {(nameFlag || r.muted || r.leaderboard_banned || r.banned) && (
          <div className="flex flex-row flex-wrap gap-xs mt-xs">
            {nameFlag && <Chip tone="warn">{nameFlag}</Chip>}
            {r.banned && <Chip tone="error">Banned</Chip>}
            {r.muted && !r.banned && <Chip tone="error">Muted</Chip>}
            {r.leaderboard_banned && <Chip tone="warn">Off leaderboards</Chip>}
          </div>
        )}
        {r.reason && <p className="text-on-surface-variant text-label-sm mt-xs max-w-60">Note: {r.reason}</p>}
      </td>
      <td className="p-md">
        <Link href="/leaderboard" className="hover:underline">
          {user.points.toLocaleString()}
        </Link>
      </td>
      <td className="p-md">
        <div className="flex flex-row items-center gap-sm">
          <input
            type="number"
            min={0}
            max={100}
            value={score}
            onChange={(e) => setScore(Number(e.target.value))}
            className="w-20 border rounded-lg px-sm py-1"
          />
          <button
            onClick={handleSaveScore}
            disabled={savingScore || score === user.author_trust_score}
            className="text-primary font-semibold disabled:opacity-40 cursor-pointer"
          >
            {savingScore ? "Saving..." : "Save"}
          </button>
        </div>
        {error && <p className="text-error text-label-sm mt-xs">{error}</p>}
      </td>
      <td className="p-md">
        <Link
          href={`/admin/pro?user=${user.id}`}
          title={isPro ? (proUntil === Infinity ? "Unlimited" : `Until ${new Date(proUntil).toLocaleDateString()}`) : "Give or end Pro on the Pro page"}
          className={`inline-block px-md py-1 rounded-full text-label-md font-semibold transition hover:opacity-80 ${
            isPro
              ? "bg-primary-container text-on-primary"
              : "bg-surface-container text-on-surface-variant"
          }`}
        >
          {isPro ? "Pro" : "Free"}
        </Link>
      </td>
      <td className="p-md text-on-surface-variant text-label-md">
        {new Date(user.created_at).toLocaleDateString()}
      </td>
      <td className="p-md">
        {isAdmin(user.id) ? (
          <span className="text-on-surface-variant text-label-sm">—</span>
        ) : (
          <div className="flex flex-col items-start gap-xs">
            <button
              onClick={handleResetName}
              disabled={busy !== null || name === "Player"}
              className="text-primary font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
            >
              {busy === "name" && <Spinner size={14} />}
              Reset name
            </button>
            <button
              onClick={() => handleRestrict("muted", !r.muted, "Mute")}
              disabled={busy !== null}
              title="Muted: no chat, comments, posts, squads or renames. Practice and games still work."
              className="text-primary font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
            >
              {busy === "muted" && <Spinner size={14} />}
              {r.muted ? "Unmute" : "Mute"}
            </button>
            <button
              onClick={() => handleRestrict("leaderboard_banned", !r.leaderboard_banned, "Take off every leaderboard:")}
              disabled={busy !== null}
              title="Hidden from Flags, Deadline, Forty-Five and points boards, and can't unhide."
              className="text-primary font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
            >
              {busy === "leaderboard_banned" && <Spinner size={14} />}
              {r.leaderboard_banned ? "Back on leaderboards" : "Off leaderboards"}
            </button>
            <button
              onClick={() => handleRestrict("banned", !r.banned, "Ban (can't sign in, can't post)")}
              disabled={busy !== null}
              title="Can't sign in again; a session they already have ends within the hour. Their content stays."
              className="text-error font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
            >
              {busy === "banned" && <Spinner size={14} />}
              {r.banned ? "Unban" : "Ban"}
            </button>
            <button
              onClick={handleClearProfile}
              disabled={clearing || cleared}
              className="text-primary font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
            >
              {clearing && <Spinner size={14} />}
              {cleared ? "Profile cleared" : "Clear profile"}
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="text-error font-semibold cursor-pointer hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-xs"
            >
              {deleting && <Spinner size={14} />}
              Delete account
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

function Chip({ tone, children }: { tone: "warn" | "error"; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block px-sm py-0.5 rounded-full text-label-sm font-semibold ${
        tone === "error" ? "bg-error-container text-on-error-container" : "bg-surface-container text-on-surface-variant border-1 border-outline-variant"
      }`}
    >
      {children}
    </span>
  );
}
