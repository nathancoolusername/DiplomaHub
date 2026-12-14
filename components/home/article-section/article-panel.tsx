import { Download, FileText } from "lucide-react";
import type { Resource } from "@/app/lib/types";
import { SubjectTags, ResourceTypeTag, LevelTagPill } from "@/components/pills";
import { DownloadButton } from "@/components/resources/DownloadButton";
import { LikeButton } from "@/components/likeButton";
import { SaveButton } from "@/components/saveButton";
import { Avatar } from "@/components/avatar";
import { DiplomaProBadge } from "@/components/DiplomaProBadge";
import Link from "next/link";

type Props = {
  resource: Resource;
};

export default function Panel({ resource }: Props) {
  let final_download;
  if (resource.download_count >= 1000) {
    const shortened = resource.download_count / 1000;
    final_download = `${shortened % 1 === 0 ? shortened : shortened.toFixed(1)}k`;
  } else {
    final_download = resource.download_count;
  }
  return (
    <div className="group flex flex-col bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden min-h-100 hover:border-primary transition p-lg">
      <div className="flex flex-col justify-between flex-1 gap-lg w-full">
        <Link href={`/resources/${resource.id}`}>
          <div className="flex flex-col flex-1 gap-lg">
            <div className="flex flex-row justify-between">
              <FileText size={30} />{" "}
              <div className="flex flex-row flex-wrap gap-sm">
                {SubjectTags[resource.subject_tag]}{" "}
                <LevelTagPill level={resource.level_tag} />
                {ResourceTypeTag[resource.type_tag]}
              </div>
            </div>
            <div className="gap-md flex flex-col">
              <div>
                <h3 className="text-headline-md font-serif font-bold transition duration-200 group-hover:text-primary line-clamp-2">
                  {resource.title}
                </h3>
              </div>
              <div>
                <p className="text-on-surface-variant text-body-sm line-clamp-2">
                  {resource.description}
                </p>
              </div>
            </div>
            <div className="flex flex-row gap-md">
              <div className="flex flex-row items-center gap-md">
                <Avatar
                  src={resource.author.avatar_url}
                  name={resource.author.display_name}
                  size={60}
                />
                <div className="flex flex-col">
                  <p className="text-body-md font-bold">
                    {resource.author.display_name}
                  </p>
                  <div className="flex flex-row gap-sm items-center">
                    <p className="text-on-surface-variant text-label-md">
                      {resource.author.ib_year}
                    </p>{" "}
                    {resource.author.is_pro && (
                      <DiplomaProBadge className="text-on-primary-fixed-variant font-bold" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Link>
        <div className="border-t-1 border-outline-variant mt-auto pt-md flex flex-row flex-wrap gap-y-sm">
          <div className="flex flex-row items-center">
            <LikeButton
              target={{ resource_id: resource.id }}
              initiallyLiked={resource.isLiked ?? false}
              initialCount={resource.like_count}
              className="flex flex-row items-center hover:text-like cursor-pointer"
              activeColor="var(--color-like)"
            />
            <Download />
            <p className="text-on-surface-variant text-body-lg ml-sm">
              {final_download}
            </p>
          </div>
          <div className="ml-auto text-primary flex flex-row items-center">
            <SaveButton
              target={{ resource_id: resource.id }}
              initiallySaved={resource.isSaved ?? false}
            />
            {resource.file_url || resource.link_url ? (
              <DownloadButton
                resourceId={resource.id}
                fileName={resource.title}
                kind={resource.file_url ? "file" : "link"}
              />
            ) : (
              <Link
                href={`/resources/${resource.id}`}
                className="p-sm rounded-xl text-label-md font-semibold hover:bg-surface-container transition"
              >
                Read
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
