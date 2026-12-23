"use client";

// Turns what a student picks (photos, screenshots, PDFs) into small JPEGs, in
// their browser, ready to send. Used by mock orals and Bro.

export class PictureError extends Error {}

/** What the file picker offers. */
export const PICTURE_TYPES = "image/*,.heic,.heif,application/pdf,.pdf";
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

/** Long side in pixels: small print is still readable, the file stays small. */
const LONG = 1800;
const MAX_FILE = 60 * 1024 * 1024;

function toJpeg(source: CanvasImageSource, w: number, h: number, maxChars: number): string {
  let long = LONG;
  for (const quality of [0.82, 0.7, 0.6, 0.5, 0.45]) {
    const scale = Math.min(1, long / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // see-through PNGs
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", quality).split(",")[1] ?? "";
    if (data && data.length <= maxChars) return data;
    long *= 0.85;
  }
  throw new PictureError("That picture is too big. Try a screenshot of it.");
}

async function photo(file: File, maxChars: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    // An <img> turns phone photos the right way up by itself.
    await img.decode();
    return toJpeg(img, img.naturalWidth, img.naturalHeight, maxChars);
  } catch (e) {
    if (e instanceof PictureError) throw e;
    throw new PictureError(/\.hei[cf]$/i.test(file.name) ? "This browser can't open iPhone photos (HEIC). Take a screenshot of it, or use Safari." : "That file didn't open. Use a photo, a screenshot or a PDF.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function openPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  // No WebAssembly decoders: the site's CSP doesn't allow them.
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), useWasm: false });
  try {
    return { doc: await task.promise, close: () => task.destroy() };
  } catch {
    await task.destroy();
    throw new PictureError("That PDF didn't open. If it has a password, take screenshots instead.");
  }
}

export type PageRange = { from: number; to: number };
/** A PDF with more pages than fit: ask which ones, then call again with it, `rest` and `range`. `pictures`: what came before it. */
export type TooManyPages = { ask: true; file: File; pages: number; pictures: string[]; rest: File[] };

/** Base64 JPEGs of everything picked, in order; or a question about which pages. `range` is for the first PDF. */
export async function toPictures(files: File[], { most, maxChars, range }: { most: number; maxChars: number; range?: PageRange }): Promise<{ ask: false; pictures: string[] } | TooManyPages> {
  const tooMany = `That's too many: there's room for ${most}${most === 1 ? " more" : ""}.`;
  if (files.length > most) throw new PictureError(tooMany);
  const out: string[] = [];
  for (const [i, file] of files.entries()) {
    if (file.size > MAX_FILE) throw new PictureError("That file is over 60 MB. Try screenshots of the pages.");
    if (!isPdf(file)) {
      out.push(await photo(file, maxChars));
      continue;
    }
    const { doc, close } = await openPdf(file);
    try {
      const room = most - out.length;
      if (room < 1) throw new PictureError(tooMany);
      if (!range && doc.numPages > room) return { ask: true, file, pages: doc.numPages, pictures: out, rest: files.slice(i + 1) };
      const from = Math.max(1, Math.min(range?.from ?? 1, doc.numPages));
      const to = Math.min(range?.to ?? doc.numPages, doc.numPages, from + room - 1);
      for (let n = from; n <= to; n++) {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: LONG / Math.max(base.width, base.height) });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        out.push(toJpeg(canvas, canvas.width, canvas.height, maxChars));
      }
      range = undefined;
    } finally {
      await close();
    }
  }
  if (out.length > most) throw new PictureError(tooMany);
  return { ask: false, pictures: out };
}
