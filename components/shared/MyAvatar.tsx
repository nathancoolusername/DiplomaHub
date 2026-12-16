import Link from "next/link";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ownPhoto } from "@/lib/avatar";

/** Your own picture in a list of people. Without one, your initials carry a small camera that opens Edit profile; only you see it. */
export function MyAvatar({ src, name, size }: { src?: string | null; name: string; size: number }) {
  if (ownPhoto(src)) return <Avatar src={src} name={name} size={size} />;
  return (
    <Link href="/profile/edit" prefetch={false} aria-label="Add your picture" title="Add your picture" className="relative shrink-0 hover:opacity-85">
      <Avatar src={src} name={name} size={size} />
      <span className="absolute -right-1.5 -bottom-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-[50%] bg-primary text-on-primary ring-2 ring-surface-container-lowest" aria-hidden="true">
        <Camera size={10} strokeWidth={2.5} />
      </span>
    </Link>
  );
}
