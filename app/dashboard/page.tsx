import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";
import { AdminHomeBand, AdminHomeBandSkeleton } from "@/components/home/AdminHomeBand";
import SignedInHome from "@/components/home/signed-in-home";
import LinkExpiredBanner from "@/components/home/link-expired-banner";
import { Snow } from "@/components/snow/Snow";
import { homeMetadata } from "@/components/home/home-metadata";
import "@/components/design/desk.css";

export const metadata = homeMetadata;

// The signed-in homepage. Never visited at this URL: proxy.ts rewrites `/`
// here for verified sessions (the browser still shows `/`) and redirects
// direct requests for `/dashboard` back to `/`. Kept separate from
// app/page.tsx so the signed-out homepage can stay static.
export default async function Dashboard() {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/");

  return (
    <div className="paper-desk flex flex-col">
      <Suspense fallback={null}>
        <LinkExpiredBanner />
      </Suspense>
      {/* Streams in: Home never waits for the admin numbers. */}
      {isAdmin(userId) && (
        <Suspense fallback={<AdminHomeBandSkeleton />}>
          <div className="rise">
            <AdminHomeBand />
          </div>
        </Suspense>
      )}
      <SignedInHome />
      <Snow />
    </div>
  );
}
