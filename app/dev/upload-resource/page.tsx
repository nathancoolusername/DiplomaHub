import { notFound } from "next/navigation";
import type { Metadata } from "next";
import UploadResourceForm from "@/components/resources/UploadResourceForm";

export const metadata: Metadata = { title: "Upload a resource (demo)", robots: { index: false } };

// Dev-only: the resource upload form without signing in (saving needs an account). Not served in production.
export default function UploadResourceDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <UploadResourceForm />;
}
