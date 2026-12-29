import { essaySample, photoSample } from "@/app/dev/practice/photo-sample";

/** Dev only: sample marks for /dev/practice?photo=1, whatever the photo. */
export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 });
  await new Promise((r) => setTimeout(r, 2500));
  const as = new URL(req.url).searchParams.get("as");
  if (as === "fail") return Response.json({ error: "Bro couldn't find an answer to this question there. Try a sharper photo, straight on." }, { status: 422 });
  if (as === "essay") return Response.json({ ...essaySample().marks, done: true });
  if (as === "question") {
    const pt = (code: string, text: string) => ({ code, marks: 1, implied: false, text });
    const { question, typed } = (await req.json()) as { question: string; typed?: boolean };
    const labels = question === "demo-2" ? ["a", "b"] : ["whole"];
    const parts = Object.fromEntries(labels.map((l, i) => [l, { work: "2(x - 2)² - 3", points: i ? [0] : [0, 1], comment: i ? "The y value of the vertex is -3, not 3. That cost the second mark." : "", check: false }]));
    return Response.json({
      parts,
      tickedPoints: Object.fromEntries(labels.map((l) => [l, parts[l].points])),
      partAnswers: Object.fromEntries(labels.map((l) => [l, parts[l].work])),
      onPaper: !typed,
      markscheme: { questionId: question, correctOption: null, criteria: null, feedbackPoints: null, workedSolutionMd: "", parts: (question === "demo-2" ? ["a", "b", "c"] : ["whole"]).map((label) => ({ label, answerMd: "$2(x-2)^2 - 3$", markschemeMd: "", markPoints: [pt("M1", "correct method"), pt("A1", "correct answer")] })) },
    });
  }
  const part = new URL(req.url).searchParams.get("as") === "part";
  return Response.json({ ...photoSample(part).marks, done: !part });
}
