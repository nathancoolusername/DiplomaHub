"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { HUB_ITEMS_CHANGED } from "@/lib/hub-events";
import Link from "next/link";
import { X } from "lucide-react";
import { Spinner } from "@/components/spinner";
import type { ActionResult, Resource } from "@/app/lib/types";
import {
  createHubItem as createHubItemAction,
  updateHubItemTime as updateHubItemTimeAction,
  updateHubItemStages as updateHubItemStagesAction,
  updateHubItemStatus as updateHubItemStatusAction,
  updateHubItemNotes as updateHubItemNotesAction,
  updateHubItemDetails as updateHubItemDetailsAction,
  deleteHubItem as deleteHubItemAction,
  bulkImportHubItems,
  bulkImportStudyLog,
  completeHubOnboarding as completeHubOnboardingAction,
  getHubItems,
  getHubStudyLog,
} from "@/app/lib/actions/hub";
import HubHeader from "./hub-header";
import TodayFocus from "./today-focus";
import MilestonesBar from "./milestones-bar";
import FocusTimerCard from "./focus-timer-card";
import FocusMode from "./focus-mode";
import WeekCalendar, { type PanelActions, type TaskPracticeSuggestion } from "./calendar/week-calendar";
import DayAgenda from "./day-agenda";
import MonthView from "./month-view";
import TaskDetailsPanel from "./task-details-panel";
import AddItemDialog from "./add-item-dialog";
import CalendarSyncDialog from "./calendar-sync-dialog";
import ImportDialog from "./import-dialog";
import { ShareSetDialog } from "./share-set-dialog";
import { SetsDialog } from "./sets-dialog";
import { ImportSetDialog } from "./import-set-dialog";
import { undoImportBatch } from "@/app/lib/actions/ics-import";
import UpcomingDeadlinesCard from "./upcoming-deadlines-card";
import OnboardingWizard from "./onboarding/onboarding-wizard";
import EditSubjectsDialog from "./onboarding/edit-subjects-dialog";
import { InstallCard } from "@/components/install/InstallCard";
import { ChangeSubjectsDialog } from "@/components/practice/overview/ChangeSubjects";
import type { SubjectPick } from "@/components/practice/SubjectPicker";
import type { Subject, UserSubject } from "@/lib/data/types";
import { setCoreSubjectsAction } from "@/app/practice/actions";
import { useRouter } from "next/navigation";
import { MIN_SUBJECTS, computeMySubjectIds } from "./onboarding/subject-cap";
import { defaultHubSession } from "./format";
import { HUB_SESSION_OVERRIDE_KEY_PREFIX, sessionIdFromLabel, sessionLabelFromId } from "@/lib/exam-sessions";
import { setExamSessionAction } from "@/app/actions/viewer";
import {
  SUBJECTS,
  type CustomSubject,
  type HubItem,
  type HubItemDetails,
  type HubItemStatus,
  type SubjectId,
} from "./mock-data";
import { hubItemToRow, rowToHubItem, type HubItemRow } from "./hub-row";
import { getWeekDates, isSameDay, toDateInputValue } from "./calendar/calendar-utils";
import { INITIAL_TIMER_STATE, SESSIONS_PER_CYCLE, TIMER_DURATION_MS, type TimerState } from "./timer";
import "@/components/design/desk.css";

type StudyLogEntry = { log_date: string; hours: number };

type ItemsAction =
  | { type: "MOVE"; id: string; start: Date; end: Date }
  | { type: "RESIZE"; id: string; end: Date }
  | { type: "UPDATE_TIME"; id: string; start: Date; end: Date }
  | { type: "UPDATE_STAGE"; id: string; stageIndex: number }
  | { type: "TOGGLE_STATUS"; id: string }
  | { type: "ADD"; item: HubItem }
  | { type: "UPDATE_NOTES"; id: string; notes: string }
  | {
      type: "UPDATE_DETAILS";
      id: string;
      details: HubItemDetails;
    }
  | { type: "DELETE"; id: string }
  | { type: "SET_ALL"; items: HubItem[] };

function itemsReducer(state: HubItem[], action: ItemsAction): HubItem[] {
  switch (action.type) {
    case "MOVE":
    case "UPDATE_TIME":
      return state.map((i) => (i.id === action.id ? { ...i, start: action.start, end: action.end } : i));
    case "RESIZE":
      return state.map((i) => (i.id === action.id ? { ...i, end: action.end } : i));
    case "UPDATE_STAGE":
      return state.map((i) =>
        i.id === action.id
          ? {
              ...i,
              stages: i.stages.map((s, idx) => (idx === action.stageIndex ? { ...s, done: !s.done } : s)),
            }
          : i,
      );
    case "TOGGLE_STATUS":
      return state.map((i) =>
        i.id === action.id ? { ...i, status: i.status === "done" ? "todo" : "done" } : i,
      );
    case "ADD":
      return [...state, action.item];
    case "UPDATE_NOTES":
      return state.map((i) => (i.id === action.id ? { ...i, notes: action.notes } : i));
    case "UPDATE_DETAILS":
      return state.map((i) => (i.id === action.id ? { ...i, ...action.details } : i));
    case "DELETE":
      return state.filter((i) => i.id !== action.id);
    case "SET_ALL":
      return action.items;
    default:
      return state;
  }
}

const GUEST_ITEMS_KEY = "hub_guest_items";
const GUEST_STUDY_LOG_KEY = "hub_guest_study_log";
const GUEST_SUBJECTS_KEY = "hub_guest_subjects";
const GUEST_CUSTOM_SUBJECTS_KEY = "hub_guest_custom_subjects";
const GUEST_ONBOARDED_KEY = "hub_onboarded_guest";
const SESSION_OVERRIDE_KEY_PREFIX = HUB_SESSION_OVERRIDE_KEY_PREFIX;

export default function Hub({
  firstName,
  userId,
  ibYear,
  savedSessionId = null,
  initialItems,
  initialStudyLog,
  hasOnboarded,
  hubSubjects,
  initialCustomSubjects,
  resourcesBySubject,
  proTop,
  proRows,
  practiceCard,
  practiceBySubject = {},
  openAddOnLoad = false,
  planItemId = null,
  shareSetHintPending = false,
  levelSubjects = null,
}: {
  firstName: string | null;
  userId: string | null;
  ibYear: string | null;
  /** The exam session saved on the account (users.exam_session_id), shared with Practice. */
  savedSessionId?: string | null;
  initialItems: HubItem[];
  initialStudyLog: StudyLogEntry[];
  hasOnboarded: boolean;
  hubSubjects: SubjectId[] | null;
  initialCustomSubjects: CustomSubject[];
  resourcesBySubject: Record<SubjectId, Resource[]>;
  /** Time-sensitive rows that belong above the calendar (the Sunday Reset banner). */
  proTop?: React.ReactNode;
  /** Practice rows (next steps, pick up, Bro's brief): below the calendar, since Home and Practice lead with them. */
  proRows?: React.ReactNode;
  /** DiplomaPro "Your practice" card, at the bottom. */
  practiceCard?: React.ReactNode;
  /** "Suggested for this task" in the task panel, keyed by subject id. */
  practiceBySubject?: Record<SubjectId, TaskPracticeSuggestion>;
  /** "/hub?add=1" (Home's "Add", "Plan time" suggestions): open Add item straight away. */
  openAddOnLoad?: boolean;
  /** "/hub?plan=<id>" (a deadline's "Plan time"): open Add item as a study session for it. */
  planItemId?: string | null;
  /** The one-time "Share a set" tip hasn't been dismissed yet (it shows once there are 5+ items). */
  shareSetHintPending?: boolean;
  /** Signed in: their subjects with HL/SL and the full catalog, so subjects are picked as in Practice. */
  levelSubjects?: { core: UserSubject[]; catalog: Subject[] } | null;
}) {
  const [items, dispatch] = useReducer(itemsReducer, initialItems);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [view, setView] = useState<"week" | "month">("week");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [panelVariant, setPanelVariant] = useState<"panel" | "sheet">("panel");
  const [activeSubjectIds, setActiveSubjectIds] = useState<Set<SubjectId>>(
    () => new Set(SUBJECTS.map((s) => s.id)),
  );
  // The user's actual picks (raw, uncapped as stored) — null until they've
  // onboarded/picked something. Drives which subjects show up as chips and
  // in the Add Item dropdown; `activeSubjectIds` above is the separate,
  // ephemeral "currently toggled on" filter layered on top of it.
  const [chosenSubjectIds, setChosenSubjectIds] = useState<SubjectId[] | null>(hubSubjects);
  const [customSubjects, setCustomSubjects] = useState<CustomSubject[]>(initialCustomSubjects);
  const [savedResourceIds, setSavedResourceIds] = useState<Set<string>>(() => new Set());
  // "Plan time": a study session for that deadline, tomorrow (or today if
  // it's due today or tomorrow), so it lands before the due date.
  const [planFor, setPlanFor] = useState(() => {
    const due = planItemId ? initialItems.find((i) => i.id === planItemId) : undefined;
    if (!due) return null;
    const date = new Date();
    date.setDate(date.getDate() + 1);
    if (date.getTime() >= due.start.getTime()) date.setDate(date.getDate() - 1);
    return { date, prefill: { type: "study_block" as const, title: `Work on ${due.title}`.slice(0, 200), subjectId: due.subjectId } };
  });
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(openAddOnLoad || !!planItemId);
  const [editingItem, setEditingItem] = useState<HubItem | null>(null);
  // A click on an empty calendar slot: Add item opens on that day and time.
  const [addAt, setAddAt] = useState<Date | null>(null);
  const openAddAt = (start: Date) => {
    setAddAt(start);
    setIsAddDialogOpen(true);
  };
  const [isSyncDialogOpen, setIsSyncDialogOpen] = useState(false);
  // Drop "?add=1" / "?plan=" once they've opened the dialog, so a refresh doesn't reopen it.
  useEffect(() => {
    if (!openAddOnLoad && !planItemId) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("add");
    url.searchParams.delete("plan");
    window.history.replaceState(window.history.state, "", url);
  }, [openAddOnLoad, planItemId]);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isShareSetOpen, setIsShareSetOpen] = useState(false);
  const [isSetsOpen, setIsSetsOpen] = useState(false);
  // "Make these a set?" for the import that just happened (kept after the toast goes).
  const [importSet, setImportSet] = useState<{ batchId: string; count: number } | null>(null);
  const [importToast, setImportToast] = useState<{ batchId: string; count: number } | null>(null);
  const [undoingImport, setUndoingImport] = useState(false);
  // Every item mutation below applies an optimistic update first, then
  // persists in the background — this surfaces a visible error (rather than
  // the previous `.catch(console.error)`, which left a failed save looking
  // identical to a successful one) and re-syncs from the server so the UI
  // never keeps showing a change that didn't actually stick.
  const [actionError, setActionError] = useState<string | null>(null);
  // Changes show at once and save in the background; this counts the saves
  // still on their way, so a small "Saving…" shows until they land.
  const [savesInFlight, setSavesInFlight] = useState(0);
  const [showSaving, setShowSaving] = useState(false);
  const saving = savesInFlight > 0;
  // Only once a save takes a moment, so quick ones don't flash it.
  useEffect(() => {
    if (!saving) return;
    const id = setTimeout(() => setShowSaving(true), 400);
    return () => {
      clearTimeout(id);
      setShowSaving(false);
    };
  }, [saving]);
  const [isEditSubjectsOpen, setIsEditSubjectsOpen] = useState(false);
  const [timer, setTimer] = useState<TimerState>(INITIAL_TIMER_STATE);
  const [isFocusModeOpen, setIsFocusModeOpen] = useState(false);
  // Per-task count of naturally-completed (not reset/ended-early) focus
  // sessions — ephemeral, not persisted, same "session-only" scope as the
  // timer itself (see Known limitations). Drives the "Session N of 4"
  // counter in focus mode.
  const [completedSessionsByTask, setCompletedSessionsByTask] = useState<Record<string, number>>({});
  const prevTimerStatusRef = useRef<TimerState["status"]>(timer.status);
  const router = useRouter();
  const [showOnboarding, setShowOnboarding] = useState(false);
  // Right after the tour (phones and iPads that haven't installed it): offer the app once.
  const [installNudge, setInstallNudge] = useState(false);
  const [showGuestSaveBanner, setShowGuestSaveBanner] = useState(false);
  const notesTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const mySubjectIds = useMemo(() => computeMySubjectIds(chosenSubjectIds), [chosenSubjectIds]);
  const mySubjects = useMemo(
    () => [
      ...SUBJECTS.filter((s) => mySubjectIds.has(s.id)),
      ...customSubjects
        .filter((s) => mySubjectIds.has(s.id))
        .map((s) => ({ id: s.id, name: s.name, shortName: s.name, hasResources: false })),
    ],
    [mySubjectIds, customSubjects],
  );

  function applyNewSubjects(subjectIds: SubjectId[] | null) {
    setChosenSubjectIds(subjectIds);
    setActiveSubjectIds(computeMySubjectIds(subjectIds));
  }

  // Almost everything below (mock data placement, the greeting, the
  // timezone label) is derived from "now" in the viewer's own local
  // timezone. The dev/prod server's system timezone can differ from the
  // browser's, so computing any of it during SSR risks a hydration
  // mismatch — gate the real content behind a client-only mount instead.
  const [mounted, setMounted] = useState(false);
  const [sessionOverride, setSessionOverride] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDates(currentDate), [currentDate]);
  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;

  // The study log (the real current week) is no longer shown — the "Study
  // time this week" card was removed — but guest entries are still kept and
  // migrated to the account on sign-up, so no logged time is lost.
  const [studyWeekDates] = useState<Date[]>(() => getWeekDates(new Date()));
  const [studyLogEntries, setStudyLogEntries] = useState<StudyLogEntry[]>(initialStudyLog);

  const hubSubjectsKey = hubSubjects?.join("|") ?? "";

  // One-time client-only setup: guests hydrate from localStorage (server
  // has no access to it), signed-in users seed their filter from saved
  // subject picks, and either kind of first-timer gets the wizard. Every
  // setState call here is deferred into the timeout callback rather than
  // called directly in the effect body, matching the rest of this file's
  // pattern for satisfying React's "no synchronous setState in an effect"
  // rule while still resolving promptly (imperceptible delay).
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const key = SESSION_OVERRIDE_KEY_PREFIX + (userId ?? "guest");
        const rawSession = localStorage.getItem(key);
        if (userId) {
          // The account's session is the one truth. A session picked on this
          // device before it was saved moves to the account once (and only
          // when the account has none), then the local copy goes.
          // The local copy is only removed once the account has it, so nothing is lost
          // if saving fails (e.g. before migration 21 has run).
          if (savedSessionId) {
            if (rawSession) localStorage.removeItem(key);
          } else if (rawSession && sessionIdFromLabel(rawSession)) {
            setSessionOverride(rawSession);
            void setExamSessionAction(rawSession).then(
              () => localStorage.removeItem(key),
              () => {},
            );
          }
        } else if (rawSession) {
          setSessionOverride(rawSession);
        }
      } catch {
        // ignore
      }
      if (userId) {
        if (hubSubjects && hubSubjects.length > 0) {
          applyNewSubjects(hubSubjects);
        }
        if (!hasOnboarded) setShowOnboarding(true);
      } else {
        try {
          const rawItems = localStorage.getItem(GUEST_ITEMS_KEY);
          if (rawItems) {
            const rows = JSON.parse(rawItems) as HubItemRow[];
            dispatch({ type: "SET_ALL", items: rows.map(rowToHubItem) });
          }
          const rawLog = localStorage.getItem(GUEST_STUDY_LOG_KEY);
          if (rawLog) setStudyLogEntries(JSON.parse(rawLog) as StudyLogEntry[]);
          const rawSubjects = localStorage.getItem(GUEST_SUBJECTS_KEY);
          if (rawSubjects) {
            const subjects = JSON.parse(rawSubjects) as SubjectId[];
            if (subjects.length > 0) applyNewSubjects(subjects);
          }
          const rawCustomSubjects = localStorage.getItem(GUEST_CUSTOM_SUBJECTS_KEY);
          if (rawCustomSubjects) setCustomSubjects(JSON.parse(rawCustomSubjects) as CustomSubject[]);
          if (!localStorage.getItem(GUEST_ONBOARDED_KEY)) setShowOnboarding(true);
        } catch {
          // localStorage unavailable or corrupt — fall back to defaults
        }
      }
      setMounted(true);
    }, 0);
    return () => clearTimeout(id);
    // savedSessionId is only read once, on load (like the rest of this one-time setup); it isn't a trigger.
    // hubSubjects by content: every refresh brings a new array, which would switch hidden subjects back on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, hasOnboarded, hubSubjectsKey]);

  // Guests: sync the whole local items/study-log state to localStorage
  // whenever it changes. One effect covers every mutation type (move,
  // resize, add, stage/status toggles, notes) instead of threading guest
  // branches through each individual handler below.
  useEffect(() => {
    if (!mounted || userId) return;
    try {
      localStorage.setItem(GUEST_ITEMS_KEY, JSON.stringify(items.map(hubItemToRow)));
    } catch {
      // storage unavailable (private mode, quota, etc.) — guest just loses persistence silently
    }
  }, [mounted, userId, items]);

  useEffect(() => {
    if (!mounted || userId) return;
    try {
      localStorage.setItem(GUEST_STUDY_LOG_KEY, JSON.stringify(studyLogEntries));
    } catch {
      // ignore
    }
  }, [mounted, userId, studyLogEntries]);

  // Guest → account migration: runs whenever Hub mounts with a real user id
  // and there's still unmigrated guest data sitting in localStorage.
  // Deliberately not tied to arriving via a specific redirect — a guest
  // could just as easily sign in elsewhere and visit /hub normally later.
  useEffect(() => {
    if (!mounted || !userId) return;
    const migratedKey = `hub_migrated_${userId}`;
    let cancelled = false;

    (async () => {
      let rawItems: string | null = null;
      let rawLog: string | null = null;
      try {
        if (localStorage.getItem(migratedKey)) return;
        rawItems = localStorage.getItem(GUEST_ITEMS_KEY);
        rawLog = localStorage.getItem(GUEST_STUDY_LOG_KEY);
        if (!rawItems && !rawLog) {
          localStorage.setItem(migratedKey, "1");
          return;
        }
      } catch {
        return;
      }

      const itemRows = rawItems ? (JSON.parse(rawItems) as HubItemRow[]) : [];
      const logEntries = rawLog ? (JSON.parse(rawLog) as StudyLogEntry[]) : [];

      const [itemsResult, logResult] = await Promise.all([
        itemRows.length
          ? bulkImportHubItems(itemRows.map(rowToHubItem))
          : Promise.resolve({ success: true as const, data: { imported: 0 } }),
        logEntries.length
          ? bulkImportStudyLog(logEntries)
          : Promise.resolve({ success: true as const, data: { imported: 0 } }),
      ]);
      if (cancelled) return;

      if (itemsResult.success && logResult.success) {
        try {
          [
            GUEST_ITEMS_KEY,
            GUEST_STUDY_LOG_KEY,
            GUEST_SUBJECTS_KEY,
            GUEST_CUSTOM_SUBJECTS_KEY,
            GUEST_ONBOARDED_KEY,
          ].forEach((k) => localStorage.removeItem(k));
          localStorage.setItem(migratedKey, "1");
        } catch {
          // ignore
        }

        const weekStart = toDateInputValue(studyWeekDates[0]);
        const weekEnd = toDateInputValue(studyWeekDates[6]);
        const [freshItems, freshLog] = await Promise.all([
          getHubItems(),
          getHubStudyLog(weekStart, weekEnd),
        ]);
        if (cancelled) return;
        if (freshItems.success) dispatch({ type: "SET_ALL", items: freshItems.data });
        if (freshLog.success) setStudyLogEntries(freshLog.data);
      }
      // on failure: leave localStorage intact, retry silently on next mount — no blocking UI
    })().catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [mounted, userId, studyWeekDates]);

  // Ticks the timer to "complete" once its remaining time reaches zero.
  // Recomputed from Date.now() - startedAt every second rather than
  // decrementing a counter, so a throttled/backgrounded tab can't drift.
  useEffect(() => {
    if (timer.status !== "running") return;
    const id = setInterval(() => {
      setTimer((t) => {
        if (t.status !== "running" || t.startedAt === null) return t;
        const remaining = t.anchorRemainingMs - (Date.now() - t.startedAt);
        if (remaining <= 0) {
          return { ...t, status: "complete", anchorRemainingMs: 0, startedAt: null };
        }
        return t;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timer.status]);

  // Bumps the linked task's session count exactly once per natural
  // completion (the transition INTO "complete", not every render while it
  // stays complete) — a manual reset/end never reaches this since it goes
  // straight back to "idle".
  useEffect(() => {
    if (timer.status === "complete" && prevTimerStatusRef.current !== "complete" && timer.taskId) {
      const taskId = timer.taskId;
      setCompletedSessionsByTask((prev) => ({ ...prev, [taskId]: (prev[taskId] ?? 0) + 1 }));
    }
    prevTimerStatusRef.current = timer.status;
  }, [timer.status, timer.taskId]);

  function selectItem(id: string) {
    setSelectedItemId(id);
    // Decided at interaction time (never during render) so there's no
    // hydration risk: desktop opens the floating 2-column panel, mobile
    // opens a bottom sheet instead.
    const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
    setPanelVariant(isMobile ? "sheet" : "panel");
  }

  function closePanel() {
    setSelectedItemId(null);
  }

  function goToday() {
    setCurrentDate(new Date());
  }

  function goPrev() {
    setCurrentDate((d) => {
      const next = new Date(d);
      if (view === "week") next.setDate(next.getDate() - 7);
      else next.setMonth(next.getMonth() - 1);
      return next;
    });
  }

  function goNext() {
    setCurrentDate((d) => {
      const next = new Date(d);
      if (view === "week") next.setDate(next.getDate() + 7);
      else next.setMonth(next.getMonth() + 1);
      return next;
    });
  }

  function toggleSubject(id: SubjectId) {
    setActiveSubjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSaveResource(id: string) {
    setSavedResourceIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Requests real OS-level fullscreen (covers the browser's own tab/address
  // bar too, not just the page) right alongside opening the overlay — this
  // only works when called within the same user gesture as the click that
  // triggered it, which is why it's called here rather than inside
  // FocusMode's own mount effect (that would run a render cycle later,
  // outside the gesture, and browsers can silently refuse it). Best-effort:
  // some browsers/contexts (Safari's stricter activation rules, an embedded
  // iframe without allow="fullscreen") refuse this silently, in which case
  // focus mode still opens as a normal full-viewport overlay.
  function openFocusMode() {
    setIsFocusModeOpen(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function startFocus(taskId: string) {
    setTimer({ status: "running", startedAt: Date.now(), anchorRemainingMs: TIMER_DURATION_MS, taskId });
    openFocusMode();
  }

  function endFocusSession() {
    resetTimer();
    setIsFocusModeOpen(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function closeFocusMode() {
    setIsFocusModeOpen(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function startOrResumeTimer() {
    setTimer((t) => ({ ...t, status: "running", startedAt: Date.now() }));
  }

  function pauseTimer() {
    setTimer((t) => {
      if (t.status !== "running" || t.startedAt === null) return t;
      return {
        ...t,
        status: "paused",
        anchorRemainingMs: t.anchorRemainingMs - (Date.now() - t.startedAt),
        startedAt: null,
      };
    });
  }

  function resetTimer() {
    setTimer((t) => ({ ...INITIAL_TIMER_STATE, taskId: t.taskId }));
  }

  // Next steps, Bro's brief and the practice cards are built on the server from
  // these items. Refreshed once, after the changes pause, so quick edits never
  // wait for the page to render. (router.refresh() keeps the scroll position.)
  const plansTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (plansTimer.current) clearTimeout(plansTimer.current);
    },
    [],
  );
  function refreshPlansSoon() {
    if (plansTimer.current) clearTimeout(plansTimer.current);
    plansTimer.current = setTimeout(() => router.refresh(), 1500);
  }

  // Saves a change the server-built cards depend on (time, status, details, add, delete).
  async function persistPlan(promise: Promise<ActionResult<unknown>>, message?: string) {
    if (await persistOrRevert(promise, message)) refreshPlansSoon();
  }

  // Shows a visible error and re-syncs from the server whenever a
  // background save fails, instead of leaving the optimistic UI update
  // looking like it succeeded (see the `actionError` state comment above).
  async function persistOrRevert(
    promise: Promise<ActionResult<unknown>>,
    message = "Couldn't save your change — try again.",
  ) {
    setSavesInFlight((n) => n + 1);
    const result = await promise.catch((): ActionResult<unknown> => ({ success: false, error: message }));
    setSavesInFlight((n) => n - 1);
    if (!result.success) {
      setActionError(message);
      const fresh = await getHubItems();
      if (fresh.success) dispatch({ type: "SET_ALL", items: fresh.data });
    }
    return result.success;
  }

  function handleMoveItem(id: string, start: Date, end: Date) {
    dispatch({ type: "MOVE", id, start, end });
    if (userId) persistPlan(updateHubItemTimeAction(id, start, end));
  }

  function handleResizeItem(id: string, end: Date) {
    dispatch({ type: "RESIZE", id, end });
    if (!userId) return;
    const item = items.find((i) => i.id === id);
    if (item) persistPlan(updateHubItemTimeAction(id, item.start, end));
  }

  function handleUpdateTime(itemId: string, start: Date, end: Date) {
    dispatch({ type: "UPDATE_TIME", id: itemId, start, end });
    if (userId) persistPlan(updateHubItemTimeAction(itemId, start, end));
  }

  function handleToggleStage(itemId: string, stageIndex: number) {
    dispatch({ type: "UPDATE_STAGE", id: itemId, stageIndex });
    if (!userId) return;
    const item = items.find((i) => i.id === itemId);
    if (!item) return;
    const newStages = item.stages.map((s, idx) => (idx === stageIndex ? { ...s, done: !s.done } : s));
    persistOrRevert(updateHubItemStagesAction(itemId, newStages));
  }

  function handleToggleStatus(itemId: string) {
    dispatch({ type: "TOGGLE_STATUS", id: itemId });
    if (!userId) return;
    const item = items.find((i) => i.id === itemId);
    if (!item) return;
    const newStatus: HubItemStatus = item.status === "done" ? "todo" : "done";
    persistPlan(updateHubItemStatusAction(itemId, newStatus));
  }

  function handleUpdateNotes(itemId: string, notes: string) {
    dispatch({ type: "UPDATE_NOTES", id: itemId, notes });
    if (!userId) return;
    if (notesTimers.current[itemId]) clearTimeout(notesTimers.current[itemId]);
    notesTimers.current[itemId] = setTimeout(() => {
      persistOrRevert(updateHubItemNotesAction(itemId, notes));
    }, 600);
  }

  function handleAddItem(item: HubItem) {
    dispatch({ type: "ADD", item });
    if (userId) persistPlan(createHubItemAction(item), "Couldn't save this item — try again.");
  }

  function openEditDialog(itemId: string) {
    const item = items.find((i) => i.id === itemId);
    if (item) setEditingItem(item);
  }

  function handleEditItem(id: string, details: HubItemDetails) {
    dispatch({ type: "UPDATE_DETAILS", id, details });
    if (userId) {
      persistPlan(updateHubItemDetailsAction(id, details), "Couldn't save your edits — try again.");
    }
  }

  function handleDeleteItem(itemId: string) {
    dispatch({ type: "DELETE", id: itemId });
    if (selectedItemId === itemId) setSelectedItemId(null);
    if (userId) {
      persistPlan(deleteHubItemAction(itemId), "Couldn't delete this item — try again.");
    }
  }

  function completeOnboarding(subjectIds: SubjectId[] | null, newCustomSubjects: CustomSubject[]) {
    setShowOnboarding(false);
    setInstallNudge(true);
    applyNewSubjects(subjectIds);
    setCustomSubjects(newCustomSubjects);
    if (userId) {
      persistOrRevert(completeHubOnboardingAction(subjectIds, newCustomSubjects));
    } else {
      try {
        localStorage.setItem(GUEST_ONBOARDED_KEY, "1");
        if (subjectIds) localStorage.setItem(GUEST_SUBJECTS_KEY, JSON.stringify(subjectIds));
        else localStorage.removeItem(GUEST_SUBJECTS_KEY);
        if (newCustomSubjects.length > 0) {
          localStorage.setItem(GUEST_CUSTOM_SUBJECTS_KEY, JSON.stringify(newCustomSubjects));
        } else {
          localStorage.removeItem(GUEST_CUSTOM_SUBJECTS_KEY);
        }
      } catch {
        // ignore
      }
      setShowGuestSaveBanner(true);
    }
  }

  // Signed in with the HL/SL picker: their subjects go to user_subjects (as in Practice), then the
  // set-up is marked done. The page reloads its data, which brings the Hub's filter along.
  function completeOnboardingWithLevels(picks: SubjectPick[]) {
    setShowOnboarding(false);
    setInstallNudge(true);
    void (async () => {
      setSavesInFlight((n) => n + 1);
      try {
        if (picks.length >= MIN_SUBJECTS) await setCoreSubjectsAction(picks);
        const done = await completeHubOnboardingAction(null, []);
        if (!done.success) throw new Error(done.error);
        router.refresh();
      } catch {
        setActionError("Couldn't save your subjects. Try again from Edit subjects.");
      } finally {
        setSavesInFlight((n) => n - 1);
      }
    })();
  }

  function handleChangeSession(value: string) {
    setSessionOverride(value);
    const key = SESSION_OVERRIDE_KEY_PREFIX + (userId ?? "guest");
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore — the picker still works for the rest of this visit
    }
    // Signed in: saved to the account (shared with Practice); the local copy goes once that worked.
    if (userId) {
      void setExamSessionAction(value).then(
        () => {
          try {
            localStorage.removeItem(key);
          } catch {
            // ignore
          }
        },
        () => {},
      );
    }
  }

  function handleSaveSubjects(subjectIds: SubjectId[] | null, newCustomSubjects: CustomSubject[]) {
    applyNewSubjects(subjectIds);
    setCustomSubjects(newCustomSubjects);
    if (userId) {
      persistOrRevert(completeHubOnboardingAction(subjectIds, newCustomSubjects));
    } else {
      try {
        if (subjectIds) localStorage.setItem(GUEST_SUBJECTS_KEY, JSON.stringify(subjectIds));
        else localStorage.removeItem(GUEST_SUBJECTS_KEY);
        if (newCustomSubjects.length > 0) {
          localStorage.setItem(GUEST_CUSTOM_SUBJECTS_KEY, JSON.stringify(newCustomSubjects));
        } else {
          localStorage.removeItem(GUEST_CUSTOM_SUBJECTS_KEY);
        }
      } catch {
        // ignore
      }
    }
  }

  // Imported items land straight in Supabase via their own server action
  // (confirmIcsImport), bypassing the reducer entirely — re-fetching is the
  // simplest way to bring them into view, same as the guest→account
  // migration effect above.
  async function handleImported(info: { batchId: string; count: number }) {
    setIsImportDialogOpen(false);
    if (userId) {
      const fresh = await getHubItems();
      if (fresh.success) dispatch({ type: "SET_ALL", items: fresh.data });
    }
    setImportToast(info);
  }

  async function handleUndoImportToast() {
    if (!importToast) return;
    setUndoingImport(true);
    const result = await undoImportBatch(importToast.batchId);
    setUndoingImport(false);
    if (result.success) {
      const fresh = await getHubItems();
      if (fresh.success) dispatch({ type: "SET_ALL", items: fresh.data });
    } else {
      setActionError("Couldn't undo that import — try again.");
    }
    setImportToast(null);
  }

  // Auto-dismisses the post-import toast — undoing after that point is
  // still possible via the Import dialog's own "Recent imports" list.
  useEffect(() => {
    if (!importToast) return;
    const timer = setTimeout(() => setImportToast(null), 8000);
    return () => clearTimeout(timer);
  }, [importToast]);

  // Bro's "Add" / "Apply changes" (the Bro sheet opens over the Hub) wrote
  // items outside this reducer: re-read them so they show as soon as it's tapped.
  useEffect(() => {
    if (!userId) return;
    let latest = 0;
    const refresh = async () => {
      const call = ++latest;
      const fresh = await getHubItems();
      if (call === latest && fresh.success) dispatch({ type: "SET_ALL", items: fresh.data });
    };
    window.addEventListener(HUB_ITEMS_CHANGED, refresh);
    return () => window.removeEventListener(HUB_ITEMS_CHANGED, refresh);
  }, [userId]);

  useEffect(() => {
    if (!actionError) return;
    const timer = setTimeout(() => setActionError(null), 6000);
    return () => clearTimeout(timer);
  }, [actionError]);

  const allDayItemsThisWeek = items.filter(
    (i) => i.allDay && weekDates.some((d) => isSameDay(d, i.start)),
  );
  const deadlineCount = items.filter(
    (i) =>
      i.status !== "done" &&
      weekDates.some((d) => isSameDay(d, i.end) || isSameDay(d, i.start)),
  ).length;

  const session = sessionOverride ?? sessionLabelFromId(savedSessionId) ?? defaultHubSession(!userId, ibYear);

  const focusTask = timer.taskId ? (items.find((i) => i.id === timer.taskId) ?? null) : null;
  const timerTaskTitle = focusTask?.title ?? null;
  const timerActive = timer.status !== "idle";
  const completedSessionsForTask = timer.taskId ? (completedSessionsByTask[timer.taskId] ?? 0) : 0;
  const focusSessionNumber = (completedSessionsForTask % SESSIONS_PER_CYCLE) + 1;
  const focusResources = focusTask?.subjectId ? (resourcesBySubject[focusTask.subjectId] ?? []) : [];

  const panelActions: PanelActions = {
    resources: selectedItem?.subjectId ? (resourcesBySubject[selectedItem.subjectId] ?? []) : [],
    practice: selectedItem?.subjectId ? (practiceBySubject[selectedItem.subjectId] ?? null) : null,
    savedResourceIds,
    onToggleSaveResource: toggleSaveResource,
    onToggleStage: handleToggleStage,
    onToggleStatus: handleToggleStatus,
    onUpdateNotes: handleUpdateNotes,
    onUpdateTime: handleUpdateTime,
    onStartFocus: startFocus,
    onEdit: openEditDialog,
    onDelete: handleDeleteItem,
    canShare: !!userId,
    customSubjects,
  };

  if (!mounted) {
    return <div className="max-w-[1600px] mx-auto w-full px-md md:px-lg xl:px-20 py-lg" aria-hidden="true" />;
  }

  return (
    // The Hub is the student's desk: grid paper, the lamp, sheets lying on it.
    <div className="paper-desk w-full border-b border-outline-variant">
    <div className="flex flex-col gap-lg px-md md:px-xl py-10 max-w-[1400px] mx-auto w-full">
      <HubHeader
        firstName={firstName}
        isGuest={!userId}
        deadlineCount={deadlineCount}
        view={view}
        onChangeView={setView}
        currentDate={currentDate}
        weekDates={weekDates}
        onPrev={goPrev}
        onNext={goNext}
        onToday={goToday}
        onAddItem={() => setIsAddDialogOpen(true)}
        onSyncCalendar={() => setIsSyncDialogOpen(true)}
        session={session}
        onChangeSession={handleChangeSession}
        onImport={() => setIsImportDialogOpen(true)}
        onShareSet={userId ? () => setIsShareSetOpen(true) : undefined}
        onSets={userId ? () => setIsSetsOpen(true) : undefined}
        shareSetHint={shareSetHintPending && items.length >= 5}
      />

      {proTop}

      {/* Today at a glance: what's on, what's due, the timer. */}
      {/* The timer only sits up here while a session is going; at rest it's a slim bar at the bottom. */}
      <div className={`grid gap-lg items-stretch md:grid-cols-2 ${timerActive ? "xl:grid-cols-[1.1fr_1fr_auto]" : ""}`}>
        <TodayFocus
          items={items}
          onSelect={selectItem}
          onToggleStatus={handleToggleStatus}
          onStartFocus={startFocus}
          onAddItem={() => setIsAddDialogOpen(true)}
        />
        <UpcomingDeadlinesCard items={items} onSelect={selectItem} limit={4} />
        {timerActive && (
          <div className="md:col-span-2 xl:col-span-1 xl:w-64">
            <FocusTimerCard
              timerState={timer}
              taskTitle={timerTaskTitle}
              onStartOrResume={startOrResumeTimer}
              onPause={pauseTimer}
              onReset={resetTimer}
              onEnterFocusMode={openFocusMode}
            />
          </div>
        )}
      </div>

      {/* The calendar, with its subject filter and this week's all-day milestones right above it. */}
      <MilestonesBar
        subjects={mySubjects}
        activeSubjectIds={activeSubjectIds}
        onToggleSubject={toggleSubject}
        onEditSubjects={() => setIsEditSubjectsOpen(true)}
        allDayItems={allDayItemsThisWeek}
        selectedItemId={selectedItemId}
        onSelect={selectItem}
      />

      {view === "month" ? (
        <MonthView
          anchorDate={currentDate}
          items={items}
          onSelectDay={(date) => {
            setCurrentDate(date);
            setView("week");
          }}
          customSubjects={customSubjects}
          toolbar={{ onPrev: goPrev, onNext: goNext, onToday: goToday, onChangeView: setView, onAdd: () => setIsAddDialogOpen(true) }}
        />
      ) : (
        <>
          <div className="hidden md:block">
            <WeekCalendar
              weekDates={weekDates}
              items={items}
              activeSubjectIds={activeSubjectIds}
              selectedItem={selectedItem}
              showPanel={panelVariant === "panel"}
              panelActions={panelActions}
              onSelect={selectItem}
              onClose={closePanel}
              onMoveItem={handleMoveItem}
              onResizeItem={handleResizeItem}
              onPrev={goPrev}
              onNext={goNext}
              onToday={goToday}
              onChangeView={setView}
              onAdd={() => setIsAddDialogOpen(true)}
              onAddAt={openAddAt}
            />
          </div>
          <div className="md:hidden">
            <DayAgenda
              weekDates={weekDates}
              items={items}
              activeSubjectIds={activeSubjectIds}
              selectedItemId={selectedItemId}
              onSelect={selectItem}
              onClose={closePanel}
              toolbar={{ onPrev: goPrev, onNext: goNext, onToday: goToday, onChangeView: setView }}
            />
          </div>
        </>
      )}

      {proRows}

      {practiceCard}

      {!timerActive && (
        <FocusTimerCard
          compact
          timerState={timer}
          taskTitle={timerTaskTitle}
          onStartOrResume={startOrResumeTimer}
          onPause={pauseTimer}
          onReset={resetTimer}
          onEnterFocusMode={openFocusMode}
        />
      )}

      {selectedItem && panelVariant === "sheet" && (
        <TaskDetailsPanel variant="sheet" item={selectedItem} onClose={closePanel} {...panelActions} />
      )}

      {isFocusModeOpen && (
        <FocusMode
          timerState={timer}
          task={focusTask}
          sessionNumber={focusSessionNumber}
          totalSessions={SESSIONS_PER_CYCLE}
          resources={focusResources}
          savedResourceIds={savedResourceIds}
          onToggleSaveResource={toggleSaveResource}
          onPause={pauseTimer}
          onResume={startOrResumeTimer}
          onEnd={endFocusSession}
          onMinimize={closeFocusMode}
          customSubjects={customSubjects}
        />
      )}

      {(isAddDialogOpen || editingItem) && (
        <AddItemDialog
          defaultDate={editingItem ? currentDate : (addAt ?? planFor?.date ?? currentDate)}
          defaultStartTime={
            addAt && !editingItem
              ? `${String(addAt.getHours()).padStart(2, "0")}:${String(addAt.getMinutes()).padStart(2, "0")}`
              : undefined
          }
          subjects={mySubjects}
          item={editingItem}
          prefill={editingItem ? undefined : planFor?.prefill}
          onClose={() => {
            setIsAddDialogOpen(false);
            setEditingItem(null);
            setPlanFor(null);
            setAddAt(null);
          }}
          onAdd={handleAddItem}
          onSave={handleEditItem}
        />
      )}

      {isSyncDialogOpen && (
        <CalendarSyncDialog isGuest={!userId} onClose={() => setIsSyncDialogOpen(false)} />
      )}

      {isShareSetOpen && userId && (
        <ShareSetDialog items={items} customSubjects={customSubjects} onClose={() => setIsShareSetOpen(false)} />
      )}

      {isSetsOpen && userId && <SetsDialog items={items} customSubjects={customSubjects} onClose={() => setIsSetsOpen(false)} />}

      {importSet && <ImportSetDialog batchId={importSet.batchId} count={importSet.count} onClose={() => setImportSet(null)} />}

      {isImportDialogOpen && (
        <ImportDialog
          isGuest={!userId}
          subjects={mySubjects}
          onClose={() => setIsImportDialogOpen(false)}
          onImported={handleImported}
        />
      )}

      {importToast && (
        // w-[calc(100%-2rem)]+max-w-md on mobile so the sentence gets real
        // room to wrap onto at most a couple of lines instead of forcing a
        // narrow shrink-to-fit pill that wrapped every couple of words;
        // sm:w-auto brings back the original compact single-line pill once
        // there's enough width for it to actually fit on one line.
        <div className="fixed bottom-[calc(var(--tabbar-h)+2rem)] left-1/2 -translate-x-1/2 z-100 w-[calc(100%-2rem)] max-w-[28rem] sm:w-auto flex flex-wrap items-center justify-center gap-sm sm:gap-md bg-surface-container-lowest border border-outline-variant rounded-lg sm:rounded-full shadow-lg px-lg py-sm">
          <span className="text-label-md text-on-surface text-center">
            Imported {importToast.count} item{importToast.count === 1 ? "" : "s"}.
          </span>
          <button
            type="button"
            onClick={handleUndoImportToast}
            disabled={undoingImport}
            className="text-label-md font-bold text-primary hover:underline shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {undoingImport ? "Undoing…" : "Undo"}
          </button>
          {userId && importToast.count > 1 && (
            <button
              type="button"
              onClick={() => {
                setImportSet(importToast);
                setImportToast(null);
              }}
              className="text-label-md font-bold text-primary hover:underline shrink-0 cursor-pointer"
            >
              Make a set
            </button>
          )}
          <button
            type="button"
            onClick={() => setImportToast(null)}
            aria-label="Dismiss"
            className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {showSaving && saving && !actionError && (
        <div role="status" className="fixed bottom-[calc(var(--tabbar-h)+2rem)] left-1/2 -translate-x-1/2 z-100 inline-flex items-center gap-xs rounded-full bg-inverse-surface text-inverse-on-surface shadow-lg px-md py-xs text-label-md">
          <Spinner size={14} /> Saving…
        </div>
      )}

      {actionError && (
        <div className="fixed bottom-[calc(var(--tabbar-h)+2rem)] left-1/2 -translate-x-1/2 z-100 w-[calc(100%-2rem)] max-w-[28rem] sm:w-auto flex flex-wrap items-center justify-center gap-sm bg-error-container border border-error/30 rounded-lg sm:rounded-full shadow-lg px-lg py-sm">
          <span className="text-label-md text-on-error-container text-center">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss"
            className="p-1 text-on-error-container hover:opacity-70 transition-opacity cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {showOnboarding && (
        <OnboardingWizard
          onFinish={(subjectIds, newCustomSubjects) => completeOnboarding(subjectIds, newCustomSubjects)}
          onSkip={() => completeOnboarding(null, [])}
          signedIn={!!userId}
          levels={userId ? levelSubjects : null}
          onFinishLevels={completeOnboardingWithLevels}
        />
      )}

      {installNudge && !showGuestSaveBanner && <InstallCard where="hub" floating onClose={() => setInstallNudge(false)} />}

      {isEditSubjectsOpen && userId && levelSubjects && (
        <ChangeSubjectsDialog core={levelSubjects.core} catalog={levelSubjects.catalog} onClose={() => setIsEditSubjectsOpen(false)} />
      )}

      {isEditSubjectsOpen && !(userId && levelSubjects) && (
        <EditSubjectsDialog
          initialSelected={mySubjectIds}
          initialCustomSubjects={customSubjects}
          onSave={handleSaveSubjects}
          onClose={() => setIsEditSubjectsOpen(false)}
        />
      )}

      {showGuestSaveBanner && (
        <div className="fixed bottom-[calc(var(--tabbar-h)+2rem)] left-1/2 -translate-x-1/2 z-100 w-[calc(100%-2rem)] max-w-[28rem] sm:w-auto flex flex-wrap items-center justify-center gap-sm sm:gap-md bg-surface-container-lowest border border-outline-variant rounded-lg sm:rounded-full shadow-lg px-lg py-sm">
          <span className="text-label-md text-on-surface text-center">
            Planning as a guest — sign in to save your progress.
          </span>
          <Link
            href="/login?next=/hub"
            className="text-label-md font-bold text-primary hover:underline shrink-0"
          >
            Sign in
          </Link>
          <button
            type="button"
            onClick={() => setShowGuestSaveBanner(false)}
            aria-label="Dismiss"
            className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
    </div>
  );
}
