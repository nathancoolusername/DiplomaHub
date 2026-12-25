// Every public question has a hint from Bro, and no hint is left over.
// npx tsx scripts/marketing/test-question-hints.mts
import assert from "node:assert";
import fs from "node:fs";
import { HINTS } from "../../lib/marketing/question-hints";

const source = fs.readFileSync(new URL("../../lib/marketing/public-questions.ts", import.meta.url), "utf8");
const ids = new Set([...source.matchAll(/"([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f-]{22}(?:#\w)?"/g)].map((m) => m[1]));
assert.deepEqual([...ids].filter((id) => !HINTS[id]), [], "questions without a hint");
assert.deepEqual(Object.keys(HINTS).filter((id) => !ids.has(id)), [], "hints without a question");
for (const [id, h] of Object.entries(HINTS)) assert.equal((h.match(/\$/g) ?? []).length % 2, 0, `${id}: unclosed maths`);
console.log(`Hint checks pass (${ids.size} questions)`);
