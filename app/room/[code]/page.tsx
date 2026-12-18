import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentPlayer } from "@/app/lib/get-current-user";
import { GuestJoin } from "@/components/deadline/Guest";
import { card, lift, md, press, pressQuiet } from "@/components/design/kit";
import { getLiveRoom, getProStatus, getUserSubjects, joinLiveRoom } from "@/lib/data";
import { normalizeCode } from "@/lib/codes";
import type { RoomState } from "@/lib/room/types";
import { LiveRoom } from "./LiveRoom";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const codeOf = (raw: string) => normalizeCode(decodeURIComponent(raw));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const title = `Join my room: ${codeOf((await params).code).slice(0, 4)}`;
  const description = "Practise IB questions together on DiplomaHub, 2 to 20 people round one table.";
  return { title, description, robots: { index: false }, openGraph: { title, description }, twitter: { title, description } };
}

const WHY: Record<string, string> = {
  not_found: "There's no open room with that code. Check it with whoever sent it.",
  full: "That room is full (20 people).",
  kicked: "The host removed you from this room.",
  rate_limited: "Too many wrong codes. Try again in an hour.",
  error: "Couldn't open the room just now. Try again.",
};

// A room. Signed out: an invite that keeps the room through sign-up or login,
// or lets you in with just a name. Everyone else joins (or rejoins).
export default async function RoomPage({ params, searchParams }: Props) {
  const code = codeOf((await params).code);
  if (code.length !== 4) redirect("/room");
  const player = await getCurrentPlayer();

  if (!player) {
    const next = encodeURIComponent(`/room/${code}`);
    return (
      <div className="paper-desk min-h-full px-md py-14">
        <div className={`${card} ${lift} mx-auto flex max-w-[30rem] flex-col gap-lg p-lg`}>
          <div className="flex flex-col gap-xs">
            <p className="font-mono text-[3rem] font-black leading-none tracking-[0.2em] text-on-surface">{code}</p>
            <h1 className="text-headline-lg font-semibold tracking-[-0.02em] text-on-surface">There&apos;s a seat for you.</h1>
            <p className="text-body-lg text-on-surface-variant">A friend has a room open on DiplomaHub. Join it, and you&apos;re all on the same thing at the same time.</p>
          </div>
          <div className="flex flex-wrap gap-sm">
            <Link href={`/signup?next=${next}`} className={`${press} ${md}`}>Sign up free to join</Link>
            <Link href={`/login?next=${next}`} className={`${pressQuiet} ${md}`}>Log in</Link>
          </div>
          <GuestJoin className="border-t border-outline-variant pt-md" note="Guests can do everything in the room. Your answers are only kept in your own practice if you have an account." />
        </div>
      </div>
    );
  }

  const { s, t } = await searchParams;
  const preset = typeof s === "string" ? { subject: s, topics: typeof t === "string" ? [t] : [] } : undefined;
  const joined = await joinLiveRoom(code);
  if (!joined.ok && joined.reason === "deadline") redirect(`/play/deadline/${code}?via=code`);
  const [state, subjects, isPro] = joined.ok
    ? await Promise.all([
        getLiveRoom(code),
        player.guest ? [] : getUserSubjects().catch(() => []),
        // Bro between questions (components/room/RoomBro.tsx): all of it with Pro, the free taste without.
        player.guest ? false : getProStatus().then((p) => p.isPro).catch(() => false),
      ])
    : [null, [], false];

  return (
    <div className="paper-desk min-h-full">
      <div className="mx-auto max-w-[1400px] px-md py-lg md:px-lg">
        {state?.ok ? (
          <LiveRoom code={code} initial={state as RoomState} mySubjects={subjects.map((s) => s.subject.id)} preset={preset} isPro={isPro} />
        ) : (
          <div className={`${card} mx-auto flex max-w-[28rem] flex-col items-start gap-md p-lg`}>
            <p className="font-mono text-[2.25rem] font-black leading-none tracking-[0.2em] text-on-surface-variant">{code}</p>
            <p className="text-headline-md font-semibold text-on-surface">{WHY[joined.ok ? "error" : joined.reason] ?? WHY.error}</p>
            <Link href="/room" className={`${press} ${md}`}>Try another code</Link>
          </div>
        )}
      </div>
    </div>
  );
}
