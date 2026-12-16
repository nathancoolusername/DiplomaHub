import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { getPublishedResource, getPublicComments } from "@/app/lib/public-content";
import { Calendar, FileText, BadgeCheck, Pencil } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { SubjectTags, ResourceTypeTag, LevelTagPill } from "@/components/pills";
import { DownloadButton } from "@/components/resources/DownloadButton";
import { DeleteResourceButton } from "@/components/resources/DeleteResourceButton";
import {
  OwnerOnly,
  ViewerComments,
  ViewerLikeButton,
  ViewerProvider,
  ViewerSaveButton,
} from "@/components/detail/ViewerActions";
import { ShareButton } from "@/components/shareButton";
import { SendResourceToSquad } from "@/components/squads/SendResourceToSquad";
import { Avatar } from "@/components/avatar";
import { JsonLd } from "@/components/JsonLd";
import { kicker, pressQuiet, sm } from "@/components/design/kit";

// Rendered once and served from the cache to everyone, rebuilt at most hourly
// and straight away when the resource is edited, deleted or commented on
// (revalidatePath in the actions). Nothing here may depend on the visitor:
// liked/saved, owner controls and the comment box are handled in the browser
// by components/detail/ViewerActions.tsx. Download and like counts can lag by
// up to the hour.
export const revalidate = 3600;

// Empty = no resources built at deploy time; each is built on its first visit.
export async function generateStaticParams() {
  return [];
}

// generateMetadata and the page both need this resource — React's cache()
// dedupes them into one fetch per render.
const getResourceDetail = cache(getPublishedResource);

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sept",
  "Oct",
  "Nov",
  "Dec",
];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resource = await getResourceDetail(slug);
  if (!resource) return {};

  const { title, description } = resource;
  return {
    title,
    description: description || `${title} — a resource shared on DiplomaHub.`,
    alternates: { canonical: `/resources/${slug}` },
  };
}

export default async function resourcePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const resource = await getResourceDetail(slug);
  if (!resource) notFound();

  const comments = await getPublicComments({ resource_id: resource.id });

  const createdAt = new Date(resource.created_at);
  const month = months[createdAt.getMonth()];
  const final =
    month + " " + createdAt.getDate() + ", " + createdAt.getFullYear();
  const final_view =
    resource.download_count >= 1000
      ? (() => {
          const shortened = resource.download_count / 1000;
          return `${shortened % 1 === 0 ? shortened : shortened.toFixed(1)}k`;
        })()
      : resource.download_count;
  const final_like =
    resource.like_count >= 1000
      ? (() => {
          const shortened = resource.like_count / 1000;
          return `${shortened % 1 === 0 ? shortened : shortened.toFixed(1)}k`;
        })()
      : resource.like_count;
  const hasFile = !!resource.file_url;
  const hasLink = !!resource.link_url;
  // No file and no link: the description is the resource itself.
  const textOnly = !hasFile && !hasLink;
  const fileExtension = hasFile
    ? resource.file_url?.split("?")[0].split(".").pop()?.toUpperCase()
    : undefined;
  const linkHostname = (() => {
    if (!resource.link_url) return null;
    try {
      return new URL(resource.link_url).hostname.replace(/^www\./, "");
    } catch {
      return null;
    }
  })();

  const resourceJsonLd = {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: resource.title,
    description: resource.description || undefined,
    datePublished: resource.created_at,
    author: { "@type": "Person", name: resource.author.display_name },
    url: `https://www.diplomahub.org/resources/${resource.id}`,
  };

  const trust = Math.max(0, Math.min(100, Math.round(Number(resource.community_trust) || 0)));

  return (
    <ViewerProvider target={{ resource_id: resource.id }} authorId={resource.author_id}>
      <JsonLd data={resourceJsonLd} />
      <div className="dh-page-bg bg-surface-container-low px-md md:px-xl py-10 md:py-12">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-lg">
        <Breadcrumb
          parentLabel="Resources"
          parentHref="/resources"
          currentLabel={resource.subject_tag}
        />
        <div className="flex flex-col lg:flex-row gap-lg lg:items-start">
          <div className="flex flex-col bg-surface-container-lowest p-lg md:p-xl rounded-xl border border-outline-variant flex-1 min-w-0 gap-lg">
            <div className="flex flex-row justify-between">
              <div>
                {SubjectTags[resource.subject_tag]}{" "}
                <LevelTagPill level={resource.level_tag} />{" "}
                {ResourceTypeTag[resource.type_tag]}
              </div>{" "}
              <FileText size={24} className="text-on-surface-variant" aria-hidden="true" />
            </div>

            <h1 className="text-[clamp(1.85rem,3.2vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-on-surface text-balance">
              {resource.title}
            </h1>

            <div className="border-b border-outline-variant flex flex-row flex-wrap items-center gap-x-xl gap-y-md pb-md">
              <div className="flex flex-row items-center gap-sm">
                <Avatar src={resource.author.avatar_url} name={resource.author.display_name} size={40} />
                <div className="flex flex-col">
                  <p className="text-body-md font-semibold text-on-surface">{resource.author.display_name}</p>
                  <p className="text-label-md text-on-surface-variant">{resource.author.ib_year}</p>
                </div>
              </div>
              <dl className="flex flex-wrap gap-x-xl gap-y-sm">
                <div className="flex flex-col">
                  <dt className="text-label-md text-on-surface-variant">Uploaded</dt>
                  <dd className="text-body-md font-semibold text-on-surface inline-flex items-center gap-xs">
                    <Calendar size={14} className="text-on-surface-variant" aria-hidden="true" />
                    {final}
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-label-md text-on-surface-variant">Downloads</dt>
                  <dd className="text-body-md font-semibold text-on-surface tabular-nums">{final_view}</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-label-md text-on-surface-variant">Likes</dt>
                  <dd className="text-body-md font-semibold text-on-surface tabular-nums">{final_like}</dd>
                </div>
              </dl>
            </div>
            <div className="pb-10 border-b border-outline-variant flex flex-col gap-lg mt-sm">
              {!textOnly && (
                <h2 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">Abstract</h2>
              )}
              <p className={`text-body-lg whitespace-pre-wrap break-words ${textOnly ? "text-on-surface" : "text-on-surface-variant"}`}>
                {resource.description}
              </p>
              <div className="flex flex-row flex-wrap p-lg rounded-xl bg-surface-container-low border border-outline-variant gap-lg">
                {!textOnly && <FileText size={64} strokeWidth={1.25} className="text-on-surface-variant" aria-hidden="true" />}
                <div className="flex flex-col gap-lg self-start">
                  {!textOnly && (
                  <div className="flex flex-col">
                    <p className="font-semibold text-on-surface">
                      {hasFile && `Resource ${fileExtension ?? "File"}`}
                      {hasFile && hasLink && " · "}
                      {hasLink && (linkHostname ?? "Link")}
                    </p>
                  </div>
                  )}
                  <div className="ml-auto text-primary flex flex-row flex-wrap items-center">
                    {hasFile && (
                      <DownloadButton
                        resourceId={resource.id}
                        fileName={resource.title}
                        kind="file"
                      />
                    )}
                    {hasLink && (
                      <DownloadButton
                        resourceId={resource.id}
                        fileName={resource.title}
                        kind="link"
                      />
                    )}
                    <ViewerLikeButton
                      target={{ resource_id: resource.id }}
                      initialCount={resource.like_count}
                      size={30}
                      className="text-on-surface-variant transition hover:text-like hover:bg-surface-container p-sm rounded-xl cursor-pointer hover:border-outline-variant border-transparent border-b-1 flex flex-row items-center"
                      activeColor="var(--color-like)"
                    />
                    <div className="ml-auto text-on-surface-variant rounded-xl flex flex-row  items-center ">
                      <ViewerSaveButton
                        target={{ resource_id: resource.id }}
                        size={36}
                        className="rounded-xl text-display-lg transition hover:text-primary hover:bg-surface-container cursor-pointer p-sm"
                      />
                      <SendResourceToSquad resourceId={resource.id} size={36} className="rounded-xl transition text-on-surface-variant hover:text-primary hover:bg-surface-container cursor-pointer p-sm" />
                      <ShareButton
                        size={36}
                        className="rounded-xl transition hover:text-primary hover:bg-surface-container cursor-pointer p-sm"
                      />
                    </div>
                    <OwnerOnly>
                      <Link href={`/resources/${resource.id}/edit`}>
                        <div className="text-on-surface-variant transition hover:text-primary hover:bg-surface-container p-sm rounded-xl cursor-pointer">
                          <Pencil size={30} />
                        </div>
                      </Link>
                      <DeleteResourceButton resourceId={resource.id} />
                    </OwnerOnly>
                  </div>
                </div>
              </div>
            </div>

            <ViewerComments
              target={{ resource_id: resource.id }}
              initialItems={comments}
              path={`/resources/${resource.id}`}
            />
          </div>

          <aside className="lg:w-80 lg:shrink-0 flex flex-col gap-md lg:sticky lg:top-24 lg:self-start">
            <section className="bg-surface-container-lowest p-lg border border-outline-variant rounded-xl flex flex-col gap-md" aria-labelledby="about-author">
              <h2 id="about-author" className={kicker}>
                About the author
              </h2>
              <div className="flex flex-row items-center gap-md">
                <Avatar src={resource.author.avatar_url} name={resource.author.display_name} size={48} />
                <div className="flex flex-col min-w-0">
                  <p className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface truncate">{resource.author.display_name}</p>
                  <p className="text-label-md text-on-surface-variant">{resource.author.ib_year}</p>
                </div>
              </div>
              <p className="text-body-md text-on-surface-variant">
                {resource.author.display_name} shares resources with the DiplomaHub community.
              </p>
              <Link href={`/profile/${resource.author_id}`} prefetch={false} className={`${pressQuiet} ${sm} justify-center`}>
                View profile
              </Link>
            </section>

            {/* Community trust: a plain score on paper, with a bar, in the theme's own colours. */}
            <section className="bg-surface-container-lowest p-lg border border-outline-variant rounded-xl flex flex-col gap-sm" aria-labelledby="trust">
              <div className="flex items-center justify-between gap-sm">
                <h2 id="trust" className={kicker}>
                  Community trust
                </h2>
                <BadgeCheck size={20} className="text-primary" aria-hidden="true" />
              </div>
              <p className="text-[2.75rem] leading-none font-semibold tracking-[-0.03em] text-on-surface tabular-nums">
                {trust}
                <span className="text-headline-md text-on-surface-variant">%</span>
              </p>
              <div className="h-1.5 rounded-full bg-surface-container overflow-hidden" aria-hidden="true">
                <div className="h-full rounded-full bg-primary" style={{ width: `${trust}%` }} />
              </div>
              <p className="text-label-md text-on-surface-variant">From the author&apos;s activity and how students use this resource. Everyone starts at 50%.</p>
            </section>
          </aside>
        </div>
      </div>
      </div>
    </ViewerProvider>
  );
}
