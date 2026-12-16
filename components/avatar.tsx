import Image from "next/image";
import { initialsFor } from "@/app/lib/initials";
import { avatarColour, ownPhoto } from "@/lib/avatar";

/** Someone's picture, or their initials on their colour until they add one. */
export function Avatar({
  src,
  name,
  size,
  className = "",
}: {
  src?: string | null;
  name: string;
  size: number;
  className?: string;
}) {
  const photo = ownPhoto(src);
  if (photo) {
    return (
      <Image
        src={photo}
        width={size}
        height={size}
        alt={name}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, backgroundColor: avatarColour(src, name), fontSize: Math.round(size * 0.4) }}
      className={`rounded-full flex items-center justify-center text-white font-semibold leading-none select-none shrink-0 ${className}`}
    >
      {initialsFor(name)}
    </div>
  );
}
