import { Bone, SkeletonPage } from "@/components/shared/Skeleton";

// Mirrors components/hub/hub.tsx, on the desk like the page: title and buttons,
// the Focus / deadlines / timer strip, milestones, then the calendar.
export default function HubLoading() {
  return (
    <SkeletonPage desk className="flex flex-col gap-lg px-md md:px-xl py-10 max-w-[1400px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-md">
        <div className="flex flex-col gap-sm">
          <Bone className="h-4 w-16" />
          <Bone className="h-11 w-64 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-sm">
          <Bone className="h-10 w-28" />
          <Bone className="h-10 w-20" />
          <Bone className="h-10 w-28" />
        </div>
      </div>
      <div className="grid gap-lg md:grid-cols-2 xl:grid-cols-[1.1fr_1fr_auto]">
        <Bone sheet className="h-44" />
        <Bone sheet className="h-44" />
        <Bone sheet className="h-44 xl:w-64" />
      </div>
      <Bone sheet className="h-14" />
      <Bone sheet className="h-[500px] w-full" />
    </SkeletonPage>
  );
}
