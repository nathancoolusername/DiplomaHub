"use server";

import { redirect } from "next/navigation";
import { unsubscribe } from "@/lib/email/unsubscribe";

export async function unsubscribeAction(formData: FormData): Promise<never> {
  redirect(`/unsubscribe?${(await unsubscribe(formData.get("token"))) ? "done" : "failed"}=1`);
}
