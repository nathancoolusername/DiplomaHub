import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminJump } from "@/components/admin/AdminJump";
import { badgeCounts, getAdminInbox } from "@/app/lib/admin-inbox";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const userId = await getCurrentUserId();
  if (!isAdmin(userId)) redirect("/");
  const badges = badgeCounts(await getAdminInbox());

  return (
    <div className="bg-surface-container-low min-h-full">
      <div className="max-w-[1500px] mx-auto px-md md:px-lg py-lg flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-baseline gap-sm">
            <h1 className="font-serif font-bold text-headline-lg text-on-surface">Admin</h1>
            <p className="text-label-md font-semibold text-primary uppercase tracking-wide">DiplomaHub</p>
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
