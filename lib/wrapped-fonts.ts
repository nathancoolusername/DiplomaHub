import "server-only";

// Fonts for the Wrapped story images (next/og needs TTF, not woff2). Fetched
// from Google Fonts once per server instance; only the font names go out, never
// anything about the student. If the fetch fails, next/og's default font is used.

type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700 | 800 | 900; style: "normal" };

let cached: Promise<OgFont[]> | null = null;

async function load(): Promise<OgFont[]> {
  const css = await (await fetch("https://fonts.googleapis.com/css2?family=Merriweather:wght@900&family=Inter:wght@400;600;700;800", { cache: "force-cache" })).text();
  const faces = [...css.matchAll(/font-family:\s*'([^']+)';[\s\S]*?font-weight:\s*(\d+);[\s\S]*?src:\s*url\(([^)]+\.ttf)\)/g)];
  const fonts = await Promise.all(
    faces.map(async ([, name, weight, url]) => ({
      name,
      weight: Number(weight) as OgFont["weight"],
      style: "normal" as const,
      data: await (await fetch(url, { cache: "force-cache" })).arrayBuffer(),
    })),
  );
  if (!fonts.length) throw new Error("no fonts");
  return fonts;
}

export async function wrappedFonts(): Promise<OgFont[]> {
  cached ??= load().catch((e) => {
    cached = null;
    console.error("Wrapped fonts failed:", e instanceof Error ? e.message : e);
    return [];
  });
  return cached;
}
