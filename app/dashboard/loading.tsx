import { Bone, CardBone, SkeletonPage } from "@/components/shared/Skeleton";

// Signed-in Home (components/home/pro-home/DiplomaProHome.tsx), on the desk like the page:
// kicker + greeting and countdown, the compact suggestion row with Practice/Hub,
// your week (next days, streak), review and games, strength maps.
export default function HomeLoading() {
  return (
    <SkeletonPage desk className="max-w-[1200px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-lg">
        <div className="flex flex-col gap-sm">
          <Bone className="h-4 w-14" />
          <Bone className="h-11 w-72 max-w-full" />
          <Bone className="h-5 w-56" />
        </div>
        <Bone className="h-12 w-60" />
      </div>
      <div className="grid md:grid-cols-[1fr_auto] gap-sm">
        <div className="grid sm:grid-cols-2 gap-md">
          <Bone sheet className="h-[72px]" />
          <Bone sheet className="h-[72px]" />
        </div>
        <div className="flex md:flex-col gap-sm md:w-36">
          <Bone className="h-9 flex-1" />
          <Bone className="h-9 flex-1" />
        </div>
      </div>
      <div className="flex flex-col gap-md">
        <CardBone>
          <Bone className="h-5 w-40" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-3/4" />
        </CardBone>
        <Bone sheet className="h-[72px]" />
      </div>
      <Bone sheet className="h-28" />
      <Bone sheet className="h-28" />
      <Bone sheet className="h-56" />
    </SkeletonPage>
  );
}
