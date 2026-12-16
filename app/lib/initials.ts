export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => [...p][0]?.toUpperCase())
    .join("");
}
