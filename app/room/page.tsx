import type { Metadata } from "next";
import { getCurrentPlayer } from "@/app/lib/get-current-user";
import { pageLede, pageTitle, wrap } from "@/components/design/kit";
import { RoomStart } from "@/components/room/RoomStart";

export const metadata: Metadata = {
  title: "Rooms",
  description: "Do the same IB questions at the same time as your friends: 2 to 20 people round one table.",
  robots: { index: false },
};

// Live rooms' front page: open one, or join with a code.
export default async function RoomsPage() {
  const player = await getCurrentPlayer();
  return (
    <div className="paper-desk min-h-full px-md py-14 md:py-16">
      <div className={`${wrap} grid items-start gap-xl lg:grid-cols-[1.15fr_1fr] lg:gap-x-[4rem]`}>
        <header className="flex flex-col gap-md">
          <h1 className={pageTitle}>Practise round one table.</h1>
          <p className={pageLede}>Open a room, send the code, and everyone gets the same question at the same time. 2 to 20 people.</p>
        </header>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <RoomStart canOpen={!!player && !player.guest} />
        </div>
        <div className="flex flex-col gap-md">
          <ol className="flex max-w-[34rem] list-decimal flex-col gap-sm pl-lg text-body-lg text-on-surface marker:text-on-surface-variant">
            <li>The host picks a subject, the topics and how many questions.</li>
            <li>Everyone answers. Nobody is told what you chose.</li>
            <li>You see the answer, how the room voted and why. Then argue about it in the chat.</li>
            <li>Your answers go into your own practice, so you can redo the ones you missed.</li>
          </ol>
          <p className="text-body-md text-on-surface-variant">Multiple choice, so Biology, Chemistry, Physics and Maths AA for now.</p>
        </div>
      </div>
    </div>
  );
}
