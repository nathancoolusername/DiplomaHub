import { redirect } from "next/navigation";

// Old address: analytics is now the tab's first page.
export default function Page() {
  redirect("/admin/forty-five");
}
