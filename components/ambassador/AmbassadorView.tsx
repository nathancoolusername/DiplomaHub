import Link from "next/link";
import { Award, Download, FileText, FolderOpen, Link2, Users } from "lucide-react";
import { CopyButton } from "@/components/codes/CopyButton";
import { BadgeToggle } from "@/components/ambassador/BadgeToggle";
import { AmbassadorCharts } from "@/components/ambassador/AmbassadorCharts";
import { LETTER_AT, REVIEW_BONUS, REVIEW_BONUS_AT, type Ambassador, type AmbassadorStats, type AmbassadorWeeks } from "@/lib/ambassadors";
import { pageTitle } from "@/components/design/kit";
import { PenMark } from "@/components/home/marked/pen";
import { AmbassadorMessages } from "@/components/ambassador/AmbassadorMessages";
import { ProfileTip } from "@/components/ambassador/ProfileTip";
import { CodeChangeRequest } from "@/components/ambassador/CodeChangeRequest";
import type { AmbMessage } from "@/lib/ambassador-messages";
import type { AmbassadorFile } from "@/lib/ambassador-files";

// What a signed-in ambassador sees on /ambassador (also /dev/ambassador with
// made-up numbers): link and code, counts (never names), charts, milestones
// and the badge switch.
export function AmbassadorView({
  me,
  stats,
  weeks,
  link,
  extraCodes = [],
  files = [],
  thread = [],
  showProfileTip = false,
  demo = false,
}: {
  me: Ambassador;
  stats: AmbassadorStats | null | undefined;
  weeks: AmbassadorWeeks;
  link: string;
  /** Codes that also count for them (ambassador_codes), besides `me.code`. */
  extraCodes?: string[];
  /** Files left for them in the ambassador-files bucket (lib/ambassador-files.ts), with signed links. */
  files?: AmbassadorFile[];
  /** Their messages with Nathan (lib/ambassador-messages.ts). */
  thread?: AmbMessage[];
  /** The optional "make your profile yours" tip, until they hide it. */
  showProfileTip?: boolean;
  demo?: boolean;
}) {
  const s = stats ?? { accounts: 0, active7d: 0, pro: 0, paying: 0, brought: 0, proNow: 0, active30d: 0 };

  const tiles = [
    { value: s.accounts, label: "accounts made with your link or code" },
    { value: s.active7d, label: "of everyone you brought in were active this week" },
    { value: s.pro, label: "signed up for DiplomaPro" },
    { value: s.paying, label: "paying for DiplomaPro" },
  ];

  return (
    <div className="max-w-[900px] mx-auto px-md py-xl flex flex-col gap-lg">
      <header className="flex flex-col gap-sm">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <p className="text-label-md font-semibold text-primary">DiplomaHub ambassador</p>
          <Link href="/ambassadors" className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-sm py-xs text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary">
            <Users className="w-4 h-4" aria-hidden />
            See all ambassadors
          </Link>
        </div>
        <h1 className={pageTitle}>Your ambassador page</h1>
        <p className="text-body-lg text-on-surface-variant">
          Share your link or code. Everyone who signs up or joins DiplomaPro with it gets an extra IA, EE or TOK review, and counts for you here.
        </p>
      </header>

      {!me.confirmedAt && (
        <section className="rounded-xl bg-primary-fixed/50 border border-primary p-lg flex flex-col gap-xs" aria-labelledby="trial-heading">
          <h2 id="trial-heading" className="font-semibold text-on-surface">
            Your trial month runs until {new Date(me.trialEndsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" })}
          </h2>
          <p className="text-body-md text-on-surface-variant">
            Share your link and code at your school. If it goes well, we confirm you as an ambassador for the year, with a year of DiplomaPro.
          </p>
        </section>
      )}

      <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="share-heading">
        <h2 id="share-heading" className="font-semibold text-on-surface inline-flex items-center gap-sm">
          <Link2 size={18} className="text-primary" aria-hidden="true" /> Your link and code
        </h2>
        <div className="flex flex-wrap items-center gap-sm">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-container px-md py-sm text-body-md text-on-surface">{link}</code>
          <CopyButton text={link} label="Copy link" />
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <span className="text-body-md text-on-surface-variant">Code to type in:</span>
          <span className="rounded-lg bg-primary-fixed text-on-primary-fixed px-md py-xs font-bold tracking-widest uppercase">{me.code}</span>
          <CopyButton text={me.code.toUpperCase()} label="Copy code" />
        </div>
        {extraCodes.map((c) => (
          <div key={c} className="flex flex-wrap items-center gap-sm">
            <span className="text-body-md text-on-surface-variant">This one works too:</span>
            <span className="rounded-lg bg-primary-fixed text-on-primary-fixed px-md py-xs font-bold tracking-widest uppercase">{c}</span>
            <CopyButton text={c.toUpperCase()} label="Copy code" />
          </div>
        ))}
        <CodeChangeRequest demo={demo} />
      </section>

      {showProfileTip && <ProfileTip demo={demo} />}

      <section className="grid gap-md grid-cols-2 md:grid-cols-4" aria-label="Students you brought in">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-surface-container-lowest border border-outline-variant p-md flex flex-col gap-xs">
            <p className="font-semibold tracking-[-0.02em] text-display-lg leading-none tabular-nums text-on-surface">{t.value}</p>
            <p className="text-label-md text-on-surface-variant">{t.label}</p>
          </div>
        ))}
      </section>

      <AmbassadorCharts weeks={weeks} />

      <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="milestones-heading">
        <h2 id="milestones-heading" className="font-semibold text-on-surface">Milestones</h2>
        <Milestone
          icon={<FileText size={18} aria-hidden="true" />}
          title={`${REVIEW_BONUS} extra coursework reviews`}
          detail={`When ${REVIEW_BONUS_AT} students you brought in sign up for DiplomaPro.`}
          have={s.pro}
          need={REVIEW_BONUS_AT}
          doneText={
            <>
              Unlocked. They&apos;re waiting in{" "}
              <Link href="/review" className="text-primary font-semibold hover:underline">
                Coursework review
              </Link>
              .
            </>
          }
        />
        <Milestone
          icon={<Award size={18} aria-hidden="true" />}
          title="A reference letter from DiplomaHub"
          detail={`When ${LETTER_AT} students you brought in are paying for DiplomaPro. Useful for university applications, along with the leadership you can write about.`}
          have={s.paying}
          need={LETTER_AT}
          doneText={me.letterSentAt ? "Sent. Thank you!" : "Unlocked. We'll be in touch to write it."}
        />
      </section>

      {files.length > 0 && <YourFiles files={files} />}

      <AmbassadorMessages thread={thread} demo={demo} />

      <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md">
        <BadgeToggle shown={me.showBadge} />
        <p className="text-label-md text-on-surface-variant">
          {me.confirmedAt ? "You have DiplomaPro free while you're an ambassador." : "You have DiplomaPro free during your trial month."} You only see counts here, never who
          signed up.{" "}
          <Link href="/ambassadors" className="text-primary font-semibold hover:underline">
            See all ambassadors
          </Link>
        </p>
      </section>
    </div>
  );
}

function YourFiles({ files }: { files: AmbassadorFile[] }) {
  return (
    <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="files-heading">
      <div className="flex flex-col gap-xs">
        <h2 id="files-heading" className="font-semibold text-on-surface inline-flex items-center gap-sm">
          <FolderOpen size={18} className="text-primary" aria-hidden="true" /> Your files
        </h2>
        <p className="text-body-md text-on-surface-variant">From Nathan, for you to keep. Only you can see these.</p>
      </div>
      <ul className="flex flex-col gap-sm">
        {files.map((f) => (
          <li key={f.name} className="flex flex-wrap items-center gap-md rounded-lg border border-outline-variant px-md py-sm">
            <FileText size={20} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-on-surface truncate">{f.label}</p>
              <p className="text-label-md text-on-surface-variant">
                {[
                  f.addedAt && `Added ${new Date(f.addedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Dublin" })}`,
                  f.size && `${Math.max(1, Math.round(f.size / 1024))} KB`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <a
              href={f.url}
              download={f.name}
              className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:opacity-90"
            >
              <Download className="w-4 h-4" aria-hidden />
              Download
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Milestone({ icon, title, detail, have, need, doneText }: { icon: React.ReactNode; title: string; detail: string; have: number; need: number; doneText: React.ReactNode }) {
  const done = have >= need;
  const pct = Math.min(100, Math.round((have / need) * 100));
  return (
    <div className="flex items-start gap-md">
      <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${done ? "bg-primary text-on-primary" : "bg-primary-fixed text-on-primary-fixed"}`}>{icon}</span>
      <div className="flex-1 min-w-0 flex flex-col gap-xs">
        <p className="font-semibold text-on-surface inline-flex items-center gap-sm">
          {title}
          {/* Unlocked: ticked in the examiner's red pen. */}
          {done && <PenMark right size={26} />}
        </p>
        <p className="text-body-md text-on-surface-variant">{done ? doneText : detail}</p>
        {!done && (
          <div className="flex items-center gap-sm">
            <div className="h-2 flex-1 rounded-full bg-surface-container overflow-hidden" role="progressbar" aria-valuenow={have} aria-valuemin={0} aria-valuemax={need} aria-label={title}>
              <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-label-md tabular-nums text-on-surface-variant">
              {have} / {need}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
