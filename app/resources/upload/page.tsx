import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import UploadResourceForm from "@/components/resources/UploadResourceForm";
import { ALL_SUBJECT_TAGS } from "@/lib/subjectTags";

export default async function UploadResourcePage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");

  // ?subject= picks the subject already (the /myp page links here with an MYP one).
  const { subject } = await searchParams;
  const initialSubject = subject && ALL_SUBJECT_TAGS.includes(subject) ? subject : undefined;

  return <UploadResourceForm initialSubject={initialSubject} />;
}
