// pdfjs-dist ships no types for its worker; lib/review/pdf-text.ts only hands
// the module to pdf.js (globalThis.pdfjsWorker), so its shape doesn't matter here.
declare module "pdfjs-dist/legacy/build/pdf.worker.mjs" {
  export const WorkerMessageHandler: unknown;
}
