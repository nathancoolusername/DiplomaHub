import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { subjectById } from "@/lib/catalog";
import type { SubjectId } from "@/lib/data/types";
import type { CheckSubject } from "@/components/home/system/QuickCheck";
import { fetchCheckQuestions } from "./quick-check";

// The public question pages (/questions), for visitors without an account and
// for Google: a few fixed questions per topic, with their markschemes. Only
// the ids live here, so the rest of the bank can't be paged through. Pick
// short, verified, diagram-free questions, and read each one before adding it.
// "id#b" shows only that part. Ids are written without their "gen-" prefix.

type PublicTopic = { code: string; label: string; ids: string[] };
/** `name` is for subjects whose short name isn't what people search for. */
type PublicSubject = { slug: string; name?: string; topics: PublicTopic[] };

const BANK: Partial<Record<SubjectId, PublicSubject>> = {
  math_aa: {
    slug: "math-aa",
    topics: [
      { code: "1", label: "Number and algebra", ids: ["0b0a2963-2fd1-50c7-bdb9-75d8cbdd2e89", "04f8c673-1f10-5a88-9baa-42bbd4d0c159", "139216d0-3f08-50af-8174-3a774fe6bfac", "15746337-eb03-5f46-ae23-92a1ee694861"] },
      { code: "2", label: "Functions", ids: ["02ea8813-454d-5502-b070-bf9526857689", "02f0aef4-db6f-54e5-96db-a303d35e654a", "0944f435-396a-56a2-a486-015c01432975", "1c61e79f-3924-5c20-ac2e-4a496033a523"] },
      { code: "3", label: "Geometry and trigonometry", ids: ["05d1b24b-4ead-54b6-ae78-c3740daad3ce", "0579e6f5-54f8-57d5-8166-1faaec11af69", "06e7ed74-7c16-5b68-9019-8817e2dbef58", "0df3edde-449f-58ea-ac4b-2329b5b32e18", "0eae4e5d-8db4-5672-8b45-7b7320a895ac"] },
      { code: "4", label: "Statistics and probability", ids: ["06c25a14-ec05-5da0-8b4c-e56209641ab9", "0440817a-ca7c-57f3-95a0-0605426c6e32", "0ade58e9-35ed-5c0b-8cc7-a79a16fe4b5a", "11a6f1c4-3140-5075-aae6-9f016c85c064", "1235333f-56a7-5d20-9b1f-60369e6ec6ce"] },
      { code: "5", label: "Calculus", ids: ["03fc7acf-1c08-5ddf-8c50-32bee3cd8639", "01fdec7b-857d-5e6a-9e17-6aeb393bf32c", "0b97c019-8df0-5637-aaba-70219193ff64", "0c8a46d7-616c-59d4-8051-4114d72d6133", "0cb90f35-9063-581b-a78b-4ec77b6c428f"] },
    ],
  },
  math_ai: {
    slug: "math-ai",
    topics: [
      { code: "1", label: "Number and algebra", ids: ["0341c03f-5f29-5ddc-b93b-4d0bdda84241", "03aad382-fe23-5325-990b-6836fe8ffc01", "0d62f849-b2a4-56f8-bc8b-5126afe24db9"] },
      { code: "2", label: "Functions", ids: ["025b6426-b8c1-5ede-a1fb-979e9c5a2b2e", "00c03656-c652-5c92-bd93-e66382aa83a9", "01e81ee8-fa21-5cbd-afa2-be95f280a98f"] },
      { code: "3", label: "Geometry and trigonometry", ids: ["29068ba7-398a-597a-bc1d-2db22be492f1", "02ff30e2-11ed-502d-aad0-81e9c521e1ed", "436a2c51-692c-56c0-a3c1-7fecafef0515"] },
      { code: "4", label: "Statistics and probability", ids: ["0240eb52-e98c-5fd8-93d5-3814341687b0", "0702ac63-15e2-56b6-8cc9-2b0d5f8e4737", "65045d01-47f8-589f-b5a1-0b3bf0d94bb7"] },
      { code: "5", label: "Calculus", ids: ["05e000a1-ba80-5de9-9f3b-61bab8ae0c2f", "0a265122-2dfb-5ce9-9fdd-706312643af3", "00956713-b503-5e04-94f5-33328abcec67"] },
    ],
  },
  biology: {
    slug: "biology",
    topics: [
      { code: "A", label: "Unity and diversity", ids: ["11a1fe11-29a1-5c1b-a4c8-a38d1c18c156", "3077081c-51b9-57dd-b70f-2d6d2fa7cfa0", "43c1299e-ec4c-5bf3-a70f-37ced77935cf"] },
      { code: "B", label: "Form and function", ids: ["00104ccf-9473-5939-9d77-017772b3c482", "073f86b9-276e-5df7-8ef8-49a80a65f5ea", "07fa905c-5365-5d78-9e67-0ae0aad0fc05"] },
      { code: "C", label: "Interaction and interdependence", ids: ["0059f1e1-74ab-501d-89f8-ee3d728f3cb0", "0431cd6d-9895-56cb-9ab1-3ff0addd9505", "09362979-0d64-52af-a260-a85eb75162e9"] },
      { code: "D", label: "Continuity and change", ids: ["02f18a91-5f94-5c02-a7dc-2fb1139a6b82", "079de71d-5f40-507c-9fa8-21fd256a2877", "23c24b78-775f-55fe-a231-ab947424568e"] },
    ],
  },
  chemistry: {
    slug: "chemistry",
    topics: [
      { code: "S1", label: "Particles and moles", ids: ["191145e4-ebcc-5f69-bd9c-9ccdd22bedd6", "02e01e70-067d-54a8-b87d-00f361b9962d", "14c69565-382b-5a4f-a424-a18ea8785137"] },
      { code: "S2", label: "Bonding", ids: ["1bc6d24a-0abb-596c-adf0-6a11444f3f2d", "074d11e1-447e-5f2e-965b-07c12702bd78", "27720c96-2e5f-5cf8-8558-2aee0234dbd4"] },
      { code: "S3", label: "Classification of matter", ids: ["05d7b552-1346-5a88-93e0-2a8898434d67", "00eed173-6cec-51a8-a8ed-cbc10cc56de7", "08c11a30-0bdc-5706-ac5e-778f6fbba757"] },
      { code: "R1", label: "Energetics", ids: ["02033d4b-18a0-541c-8f9d-515b3761edc8", "013cab3f-9605-512e-9d00-22e0de1fb0ec", "05b63c82-b7cc-5c09-bff8-855e976c595f"] },
      { code: "R2", label: "Rates and equilibrium", ids: ["09f183ad-dc8d-5fb0-9d10-03bdb776d023", "00295cff-e0cc-5431-9867-85bd2a808a02", "26242b17-730c-5809-a40a-c1ce5083a85d"] },
      { code: "R3", label: "Mechanisms", ids: ["15ee64eb-4c73-536c-9267-03e295402281", "06bdf18d-f445-5235-ae74-0664a20acf3f", "087531fa-63f9-5b5b-be48-cdeba5a5c10b"] },
    ],
  },
  physics: {
    slug: "physics",
    topics: [
      { code: "A", label: "Space, time and motion", ids: ["007ada1a-4abf-5aea-9d93-21718c321da8", "04e357cb-3581-5d2c-8c5b-d166aedde050", "0fdd69ce-c350-5aa9-82b5-d67ac57a5bf7"] },
      { code: "B", label: "Particles and thermal", ids: ["038d7443-b4d0-5b8f-a526-7223323129c9", "004875e0-54e8-55c4-a499-42ef36dceeb2", "1ba024c7-9800-518b-8f8c-710eabf8b417"] },
      { code: "C", label: "Wave behaviour", ids: ["003cec9a-7311-5b7f-b96c-37bfb818d953", "003a51f3-a226-5b92-ac0a-3ea67b4001b9", "438d5ccc-626b-5dbc-937a-a27b5197c2d2"] },
      { code: "D", label: "Fields", ids: ["095ee073-7ba5-5d01-bb0c-e571b509bf8d", "1bd09d49-51fb-5f3a-bb91-c2706d1cd95b", "8f05fee3-90f5-5d77-8908-67fc16fd3592"] },
      { code: "E", label: "Nuclear and quantum", ids: ["059b3a16-351e-559f-9e8d-9b0cc1f2d1f6", "2005777a-7c0a-514e-a237-2f518790a958", "31de6b1b-6c94-5b5a-9a56-e29cb5df3f03"] },
    ],
  },
  ess: {
    slug: "ess",
    topics: [
      { code: "1", label: "Foundation", ids: ["168e12df-3a8e-5360-bb48-60eca56e9fb9", "37fc0384-5f35-5e40-a58b-e7e5b7d50786", "3968d519-6629-5f61-845a-a75324f4a40a"] },
      { code: "2", label: "Ecology", ids: ["1ad3a2ef-9224-5a0b-b083-c737d476f074", "5b9ede6d-b6a2-591b-bbe2-a82f141393f0", "6d44b8e0-7da8-5a02-926e-1de47c6d660d"] },
      { code: "3", label: "Biodiversity", ids: ["51a6cef4-4122-5b4c-a002-fbf1c2b3c2fa", "2621ec7a-3213-5238-bc6b-074c277851e8", "5fe18063-d462-574b-87a2-ff1862fbfaa8"] },
      { code: "4", label: "Water", ids: ["4d192358-152d-525e-9f58-a41bc7df5eee", "91d9130b-09e0-5aaf-b691-758b45e0a435", "106f1a77-226f-5845-befd-b89e6527ef1c"] },
      { code: "5", label: "Land", ids: ["03184ccc-4808-5903-9668-43f070a198cc", "03d1b135-c5be-54c9-8e5a-7ba443d672ce"] },
      { code: "6", label: "Climate change", ids: ["49dce4f9-1e6b-55e2-bde3-3afa7381f5c9", "0751e33c-8a77-5edd-b77c-3c0151a0a908", "0e20f768-ce6a-59f1-a716-a13d34c44060"] },
      { code: "7", label: "Natural resources", ids: ["1f68579e-42e9-501f-8ed7-adf2101c61a3", "76b9a302-6a21-5770-b1c0-db2684c5049a", "8b3c9d1d-e14b-5243-91d4-70cf4b585f40"] },
      { code: "8", label: "Populations and cities", ids: ["0c5148ad-ac94-53dc-999e-a33fc35f8861", "2f22efe6-8e94-5108-8cf1-fb4bafbbe7e4"] },
      { code: "HL", label: "HL lenses", ids: ["0c3d991f-3e85-5272-80cf-fe83a636295f", "1d92028a-e8a1-5702-b621-1eec15514c28", "4333ef1b-d9bf-5b97-b740-3a83abead31b"] },
    ],
  },
  economics: {
    slug: "economics",
    topics: [
      { code: "1", label: "Introduction to economics", ids: ["718de49f-05ef-5688-8d26-75f92adcc3a4#a", "0746d7f9-7ad8-5db5-9691-0dfb2d00d527#b", "147d6ab8-9ac9-5901-8adb-573de9525315#c"] },
      { code: "2", label: "Microeconomics", ids: ["0d125441-f951-5c57-bd21-03e4d70bcf0f#b", "0be79a5e-ba97-5dc4-bf96-8e3faf0ee238#c", "151b5700-dd8c-5627-b89e-2a92931d68bb#b"] },
      { code: "3", label: "Macroeconomics", ids: ["014785af-3720-556b-a0f7-7662ac88ffcf#b", "07a6e8eb-5994-55f3-8bfa-1c24ec64ff7a#b", "081acf8c-dab3-5658-8408-848366d00a44#b"] },
      { code: "4", label: "The global economy", ids: ["11ff314f-b867-5374-9fb0-379824a5e2ff#b", "142e30d0-ba78-5214-970d-b3200edf3525#b", "08d7b931-0e86-5aaa-bc6d-3eb6e6e46476#b"] },
    ],
  },
  business: {
    slug: "business-management",
    name: "Business Management",
    topics: [
      { code: "1", label: "Introduction", ids: ["1d5429a2-6f70-5fdf-a22f-c21755229758", "236cdbfb-89f0-5ffc-9ddb-7216a1e01fa0", "34cba3e7-2a4e-5f86-a3df-8cddefd1dc4d"] },
      { code: "2", label: "Human resources", ids: ["0a76d1ad-2130-5f50-81a0-a63d311cbd96", "95dbccfd-1e55-5862-9654-b87204631581", "e25c7955-e63e-5090-ac7f-e79a39bde987"] },
      { code: "3", label: "Finance and accounts", ids: ["43bb1454-e170-56d0-8e1c-b5b5ff2e634b#a", "123da3b4-f702-52fe-9f55-37ed000fff25#c", "00a0cd4b-8aec-5392-8fb2-3e8118dbb877#c"] },
      { code: "4", label: "Marketing", ids: ["319d8e51-53fe-505e-819e-942d6180f51b", "8323bae4-8f34-59b8-831b-172c3c89d785"] },
      { code: "5", label: "Operations", ids: ["1646bb95-e958-5e85-9ab7-bb21ea80b96d", "69c069bc-8cf1-59ec-a7c3-f5fc55990fb1", "86bfbf3f-1497-5b38-b505-b6c5f8cc8f22"] },
    ],
  },
  geography: {
    slug: "geography",
    topics: [
      { code: "OPT", label: "Options", ids: ["0c21751f-3fd8-51fb-9e3a-2d100cf777c5", "20c8fb74-1299-571f-ac2c-3f5297053023", "23a23186-f8f6-5574-9cc7-841a3595e16f"] },
      { code: "CORE", label: "Core", ids: ["07d7247b-d755-5d50-acf8-41d21f7f1946", "0c522b93-e0ac-5a86-b1cb-bbf3da702a4c", "10780563-8482-598b-86bc-e670a8943f04"] },
    ],
  },
  cs: {
    slug: "computer-science",
    name: "Computer Science",
    topics: [
      { code: "A1", label: "Computer fundamentals", ids: ["05c04b20-9caa-56ab-a0df-f74d8909ead8", "96e3f9c6-2bf0-563d-b881-060fe4a2a5f9", "7d36f834-afd4-594f-9ed7-54f548a93d8d"] },
      { code: "A2", label: "Networks", ids: ["53415025-4eb6-53f2-968a-8b402e925eb0", "575fd14b-622e-59dd-aded-a7dd300f9d4b", "80095c3f-000f-5679-b2cf-ac6f67d64237"] },
      { code: "A3", label: "Databases", ids: ["1dbd2ad7-579b-53c2-9738-074147869cc0", "3ecddb7f-ad7a-5b96-802a-2576655023c5", "1546b687-e462-585b-83a5-a34bb6e714cf"] },
      { code: "A4", label: "Machine learning", ids: ["0e46b52d-9551-57d7-8811-f08ff438cb78", "57662e98-b6d7-57e1-9041-578cef87dad8", "55adcfaf-4d9a-5d61-bf2b-d6c80a737874"] },
      { code: "B1", label: "Computational thinking", ids: ["2dd23575-72be-5559-b5e9-4379e1d1c8e6", "4eddb077-39fe-516a-a42f-6a4d9dbcfb66"] },
      { code: "B2", label: "Programming", ids: ["016eb2b0-170f-5a6f-adbd-5d4ee205af01", "0db9fe31-b2eb-58a8-9685-7f6b51aad781", "37e7b5af-c352-5a0c-a7d3-7db343c0e47a"] },
      { code: "B3", label: "Object-oriented programming", ids: ["1ebc3ee0-5a8e-5171-bb40-aea864ccef14", "2c7ab9e9-6132-5c81-8a35-1db7c8d22841", "454bd234-db0f-5f0e-a275-3f5c2671f5f8"] },
      { code: "B4", label: "Abstract data types", ids: ["0c9ffed5-a091-50c5-aee3-7b819823a876"] },
    ],
  },
};

/** Language A has essays, not marked short answers: its page lists Paper 2 questions to plan or write. */
const ESSAYS: Partial<Record<SubjectId, { slug: string; name: string }>> = {
  english_a_langlit: { slug: "english-a", name: "English A" },
  french_a_langlit: { slug: "french-a", name: "French A" },
};

export type PublicSubjectInfo = { id: SubjectId; slug: string; name: string; fullName: string; essays: boolean };

export const PUBLIC_SUBJECTS: PublicSubjectInfo[] = [
  ...Object.entries(BANK).map(([id, s]) => ({ id, slug: s!.slug, name: s!.name ?? subjectById(id)?.shortName ?? id, fullName: subjectById(id)?.name ?? id, essays: false })),
  ...Object.entries(ESSAYS).map(([id, s]) => ({ id, slug: s!.slug, name: s!.name, fullName: `${s!.name}: Literature, and Language & Literature`, essays: true })),
];

export const publicSubjectBySlug = (slug: string) => PUBLIC_SUBJECTS.find((s) => s.slug === slug) ?? null;

export const topicSlug = (label: string) => label.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const publicTopics = (id: SubjectId) => (BANK[id]?.topics ?? []).map(({ code, label }) => ({ code, label, slug: topicSlug(label) }));

/** One sheet per topic. Throws on error, so a failure is never cached and the last good page stays up. */
export const getPublicQuestions = unstable_cache(
  async (id: SubjectId): Promise<CheckSubject[]> => {
    const topics = BANK[id]?.topics ?? [];
    const questions = await fetchCheckQuestions(topics.flatMap((t) => t.ids.map((x) => `gen-${x}`)));
    const sheets = topics
      .map((t) => ({ id: t.code, label: t.label, questions: t.ids.flatMap((x) => questions.get(`gen-${x}`) ?? []) }))
      .filter((s) => s.questions.length > 0);
    if (sheets.length === 0) throw new Error(`No public questions for ${id}`);
    return sheets;
  },
  ["public-questions-v1"],
  { revalidate: 86_400 },
);

/** Six essay questions, always the same ones. */
export const getPublicEssays = unstable_cache(
  async (id: SubjectId): Promise<string[]> => {
    const { data, error } = await createAdminClient()
      .from("questions")
      .select("parts")
      .eq("subject_id", id)
      .eq("status", "verified")
      .eq("type", "extended")
      .is("owner_id", null)
      .order("id")
      .limit(6);
    if (error) throw new Error(error.message);
    return (data ?? []).flatMap((q) => ((q.parts ?? []) as { text_md: string }[]).slice(0, 1).map((p) => p.text_md));
  },
  ["public-essays-v1"],
  { revalidate: 86_400 },
);

/** How many questions the bank has for each public subject, spare versions for "Try similar questions" included. */
export const getPublicCounts = unstable_cache(
  async (): Promise<Record<SubjectId, number>> => {
    const db = createAdminClient();
    const rows = await Promise.all(
      PUBLIC_SUBJECTS.map(async ({ id }) => {
        const { count, error } = await db.from("questions").select("id", { count: "exact", head: true }).eq("subject_id", id).in("status", ["verified", "similar"]).is("owner_id", null);
        if (error) throw new Error(error.message);
        return [id, count ?? 0] as const;
      }),
    );
    return Object.fromEntries(rows);
  },
  ["public-question-counts-v1"],
  { revalidate: 86_400 },
);

/**
 * Where marks usually go in a topic, by subject and topic code. A topic only
 * gets a page of its own (/questions/math-aa/calculus) once it has these:
 * without them the page would add nothing to its subject's.
 */
export const LOST_MARKS: Partial<Record<SubjectId, Record<string, string[]>>> = {
  math_aa: {
    "1": [
      "Rounding too early. Keep the full value on your calculator and round to 3 significant figures only at the end.",
      "Mixing up the term and the sum: uₙ is one term, Sₙ adds them all up. The question's wording tells you which.",
      "In \"least value of n\" questions, stopping at the decimal. n is a whole number, so check the values on both sides of it.",
      "In \"show that\" questions, skipping steps. The answer is given, so the marks are for the working.",
    ],
    "2": [
      "Leaving out the domain or range, or using the wrong inequality sign at an endpoint.",
      "Doing a composite function in the wrong order: (g ∘ f)(x) means f first, then g.",
      "Describing a transformation loosely. Say \"horizontal stretch, scale factor 2\", not \"it gets wider\".",
      "Giving a decimal when the question asks for an exact answer.",
    ],
    "3": [
      "Having the calculator in degrees when the question is in radians.",
      "Finding one solution of a trig equation and stopping. Check the whole interval, endpoints included.",
      "Missing the second triangle in the ambiguous case of the sine rule.",
      "Using the arc length and sector area formulas with an angle in degrees.",
    ],
    "4": [
      "Treating events as independent when they aren't, especially without replacement.",
      "Explaining a gradient or a correlation without the context. Name the variables and their units.",
      "Writing calculator commands as working. Write the distribution and the probability you want instead.",
      "Getting the wrong tail in inverse normal questions. The top 15% means 0.85 to the left.",
    ],
    "5": [
      "Forgetting + C in an indefinite integral.",
      "Forgetting the chain rule: dividing by the inside derivative when integrating, multiplying by it when differentiating.",
      "Mixing up displacement and total distance. Distance needs the integral of |v|.",
      "Saying a point is a maximum without a reason. Show the sign of f″, or how f′ changes sign.",
    ],
  },
};
