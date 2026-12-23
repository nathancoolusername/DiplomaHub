import "server-only";

import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";

export async function requireSignedIn(back: string): Promise<void> {
  if (!(await getCurrentUserId())) redirect(`/login?next=${encodeURIComponent(back)}`);
}
