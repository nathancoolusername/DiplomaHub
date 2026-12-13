import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminJump } from "@/components/admin/AdminJump";
import { badgeCounts, getAdminInbox } from "@/app/lib/admin-inbox";
import { kicker, pageTitle } from "@/components/design/kit";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const userId = await getCurrentUserId();
  if (!isAdmin(userId)) redirect("/");
  const badges = badgeCounts(await getAdminInbox());

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full">
      <div className="max-w-[1500px] mx-auto px-md md:px-xl py-10 flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex flex-col gap-1">
            <p className={kicker}>DiplomaHub</p>
            <h1 className={pageTitle}>Admin</h1>
          </div>
          <AdminJump />
        </header>
        <div className="grid gap-lg lg:grid-cols-[200px_minmax(0,1fr)]">
          <AdminNav badges={badges} />
          <main className="flex flex-col gap-lg pb-xl min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
