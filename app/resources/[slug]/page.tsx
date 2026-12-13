import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cache } from "react";
import { getPublishedResource, getPublicComments } from "@/app/lib/public-content";
import { Calendar, FileText, BadgeCheck, Pencil } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { SubjectTags, ResourceTypeTag } from "@/components/pills";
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

  return (
    <ViewerProvider target={{ resource_id: resource.id }} authorId={resource.author_id}>
      <JsonLd data={resourceJsonLd} />
      <div className="flex flex-col px-md md:px-10 xl:px-50 py-10  gap-gutter bg-surface-container-low">
        <Breadcrumb
          parentLabel="Resources"
          parentHref="/resources"
          currentLabel={resource.subject_tag}
          currentClassName="text-secondary"
        />
        <div className="flex flex-col lg:flex-row gap-margin">
          <div className="flex flex-col bg-surface-container-lowest p-margin rounded-xl border-1 border-outline-variant lg:basis-2/3 gap-lg">
            <div className="flex flex-row justify-between">
              <div>
                {SubjectTags[resource.subject_tag]}{" "}
                {ResourceTypeTag[resource.type_tag]}
              </div>{" "}
              <FileText size={30} />{" "}
            </div>

            <h1 className={`font-serif text-display-lg font-bold`}>
              {resource.title}
            </h1>

            <div className="border-b-1 border-outline-variant flex flex-row flex-wrap gap-y-md pb-md gap-20">
              <div className="flex flex-row items-center gap-sm">
                <Avatar
                  src={resource.author.avatar_url}
                  name={resource.author.display_name}
                  size={40}
                />
                <div className="flex flex-col">
                  <p className="text-body-lg">{resource.author.display_name}</p>
                  <p className="text-label-md text-on-surface-variant">
                    {resource.author.ib_year}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-sm">
                <p className="text-body-lg">Uploaded</p>
                <div className="flex flex-row items-center gap-sm">
                  <Calendar />
                  <p>{final}</p>
                </div>
              </div>
              <div className="flex flex-col gap-sm">
                <p className="text-body-lg">Downloads</p>
                <p className="text-label-md text-on-surface-variant">
                  {final_view}
                </p>
              </div>
              <div className="flex flex-col gap-sm">
                <p className="text-body-lg">Likes</p>
                <p className="text-label-md text-on-surface-variant">
                  {final_like}
                </p>
              </div>
            </div>
            <div className="pb-10 border-b-1 border-outline-variant flex flex-col gap-lg mt-md">
              {!textOnly && (
                <h2 className="font-serif text-headline-lg font-bold">
                  Abstract
                </h2>
              )}
              <p className={`text-body-lg whitespace-pre-wrap break-words ${textOnly ? "text-on-surface" : "text-on-surface-variant"}`}>
                {resource.description}
              </p>
              <div className="flex flex-row flex-wrap p-margin rounded-xl bg-surface-container-low border-1 border-outline-variant gap-lg">
                {!textOnly && <FileText size={100} />}
                <div className="flex flex-col gap-lg self-start">
                  {!textOnly && (
                  <div className="flex flex-col">
                    <p className="font-bold">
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

          <div className="lg:basis-1/3 flex flex-col gap-margin">
            <div className="h-65 w-full bg-surface-container-lowest p-md  border-1 border-outline-variant rounded-xl flex flex-col gap-md">
              <h2 className="text-body-lg uppercase text-primary">
                About the Author
              </h2>
              <div className="flex flex-row items-center gap-md">
                <Avatar
                  src={resource.author.avatar_url}
                  name={resource.author.display_name}
                  size={50}
                />
                <div className="flex flex-col">
                  <p className="text-headline-lg font-serif">
                    {resource.author.display_name}
                  </p>
                  <p className="text-body-md text-primary">
                    {resource.author.ib_year}
                  </p>
                </div>
              </div>
              <p className="text-body-md text-on-surface-variant">
                {resource.author.display_name} has contributed resources to the
                IBPeople community.
              </p>
              <Link href={`/profile/${resource.author_id}`}>
                <button className="w-full bg-surface-variant-lowest text-primary border-1 border-primary py-sm hover:bg-surface-container cursor-pointer">
                  View Full Profile
                </button>
              </Link>
            </div>

            <div className="h-60 w-full bg-on-primary-fixed p-lg border-1 border-outline-variant rounded-xl flex flex-col gap-md">
              <h2 className="font-serif text-headline-md text-surface-container">
                Community Trust
              </h2>
              <div className="flex flex-row justify-between">
                <p className="text-body-lg text-on-primary border-b-1 pb-5 border-outline-variant">
                  Obtained from author activity and user engagement (default
                  50%).
                </p>
                <BadgeCheck className="text-secondary-container" size={50} />
              </div>
              <p className="text-display-lg mt-1 text-on-primary self-center">
                {resource.community_trust}%
              </p>
            </div>
          </div>
        </div>
      </div>
    </ViewerProvider>
  );
}
