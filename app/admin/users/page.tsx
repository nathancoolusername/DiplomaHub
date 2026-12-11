import { getUsersPage } from "@/app/lib/actions/admin";
import { UsersTable } from "@/components/admin/UsersTable";
import { PageHeader } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ q?: string }> };

export default async function AdminUsersPage({ searchParams }: Props) {
  // ?q= comes from the quick-jump box (⌘K → "Find user").
  const q = ((await searchParams).q ?? "").trim();
  const result = await getUsersPage({ page: 1, search: q || undefined });

  if (!result.success) {
    return <p className="text-error">Failed to load users: {result.error}</p>;
  }

  return (
    <>
      <PageHeader
        title="Users"
        description="Search accounts and guests, reset a bad name, mute, take someone off the leaderboards, ban, set trust scores, clear a profile, or delete an account. Names with blocked words or junk are tagged. Pro is given and ended on the Pro tab; the totals and graphs are on Overview."
      />
      <UsersTable key={q} initialSearch={q} initialItems={result.data.items} initialTotalCount={result.data.totalCount} />
    </>
  );
}
