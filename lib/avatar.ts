// Who has a picture of their own, and the colour behind everyone else's initials.

/** Dark enough for white letters in every theme. */
const COLOURS = ["#2f4a8a", "#2c6e4f", "#a8403a", "#8a5d10", "#7a3f77", "#1f6b78", "#55607a", "#5b4bb0"];

/** Their own picture, or null when it's the one every account starts with (avatars/<id>/defaultprofile.png). */
export function ownPhoto(url: string | null | undefined): string | null {
  return url && !url.includes("defaultprofile") ? url : null;
}

/** Always the same for one person: from the account id in their picture's address, or their name without one. */
export function avatarColour(url: string | null | undefined, name: string): string {
  const seed = url?.match(/[0-9a-f]{8}-[0-9a-f-]{27}/i)?.[0] ?? name;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return COLOURS[h % COLOURS.length];
}
