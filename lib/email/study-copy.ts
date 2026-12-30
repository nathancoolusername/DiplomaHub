// The two study emails' words and layout. No server imports, so /dev/emails
// and the tests can build them too. One button each; it links to the one
// thing worth doing next.

export type StudyEmailKind = "next-day" | "back-to-school";

export type StudyEmailInput = {
  name: string;
  setUp: boolean;
  unfinished: { setId: string; title: string } | null;
  /** Names already looked up: "Kinematics", "Physics". */
  weakest: { subjectId: string; subject: string; code: string; topic: string } | null;
  session: { label: string; days: number } | null;
  /** They have a free coursework review they haven't used, and free reviews are still being given out. */
  freeReview: boolean;
};

export type StudyEmail = { subject: string; preview: string; heading: string; paragraphs: string[]; button: { label: string; path: string }; aside?: { text: string; label: string; path: string } };

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Something to practise: the open set, their weakest topic, or a subject of their choice. */
function nextStep(i: StudyEmailInput): { text: string; button: StudyEmail["button"] } {
  if (i.unfinished) return { text: `Your set "${i.unfinished.title}" is still open, with your answers saved.`, button: { label: "Carry on with it", path: `/practice/sets/${i.unfinished.setId}/play` } };
  if (i.weakest)
    return {
      text: `${i.weakest.topic} (${i.weakest.subject}) went worst last time. A few more questions will show whether it's a real gap or it was just a bad day.`,
      button: { label: `Practise ${i.weakest.topic}`, path: `/practice/${i.weakest.subjectId}/build/mcq_short?topics=${encodeURIComponent(i.weakest.code)}` },
    };
  return { text: "Pick one of your subjects and try three questions. They're marked as you go.", button: { label: "Pick a subject", path: "/practice" } };
}

export function studyEmail(kind: StudyEmailKind, i: StudyEmailInput): StudyEmail {
  const hi = i.name ? `, ${i.name}` : "";
  if (kind === "next-day") {
    if (!i.setUp)
      return {
        subject: "Your desk is still empty",
        preview: "Add your exams and subjects. It takes about a minute.",
        heading: `Your desk is still empty${hi}`,
        paragraphs: ["You made a DiplomaHub account, but it doesn't know your exams or your subjects yet.", "Adding them takes about a minute. After that you get your countdown, and practice questions for the subjects you take."],
        button: { label: "Set up my desk", path: "/welcome" },
      };
    const step = nextStep(i);
    return {
      subject: i.unfinished ? "Your set is still open" : i.weakest ? `Another go at ${i.weakest.topic}?` : "Three questions, about two minutes",
      preview: step.text,
      heading: i.unfinished ? `You left a set open${hi}` : i.weakest ? `One topic to look at again${hi}` : `Your desk is ready${hi}`,
      paragraphs: i.unfinished || i.weakest ? [step.text] : ["Your exams and subjects are in, but you haven't tried any questions yet.", step.text],
      button: step.button,
    };
  }

  const soon = i.session && i.session.days > 0 && i.session.days <= 200 ? i.session : null;
  const step = i.setUp ? nextStep(i) : { text: "Your desk is still empty. Add your exams and subjects first: it takes about a minute.", button: { label: "Set up my desk", path: "/welcome" } };
  return {
    subject: soon ? `${plural(soon.days, "day")} until your ${soon.label} exams` : "Back to school: one place to start",
    preview: step.text,
    heading: `Happy new year${hi}`,
    paragraphs: [...(soon ? [`Your ${soon.label} exams start in ${plural(soon.days, "day")}.`] : []), step.text],
    button: step.button,
    aside: i.freeReview
      ? { text: "Working on your IA, EE or TOK essay? You have one free review: a mark for each criterion, and what to fix first.", label: "Upload a draft", path: "/review" }
      : undefined,
  };
}

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const PAYMENT_REASON = "You get this because it's about your DiplomaPro payment. Questions? Just reply.";
export const SENDER_ADDRESS = "DiplomaHub, Am Lenkert 21B, 53177 Bonn, Germany";

/**
 * The finished email. `origin` like "https://www.diplomahub.org"; `unsubscribeUrl` is this student's own link,
 * or null for an email about their own payment (lib/email/billing.ts), which isn't something to unsubscribe from.
 */
export function renderStudyEmail(e: StudyEmail, { origin, unsubscribeUrl }: { origin: string; unsubscribeUrl: string | null }): { html: string; text: string } {
  const url = (path: string) => `${origin}${path}${path.includes("?") ? "&" : "?"}utm_source=email`;
  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const p = (t: string) => `<p style="margin:0 0 16px;${font};font-size:16px;line-height:1.55;color:#33415c">${esc(t)}</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(e.subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f8">
<div style="display:none;max-height:0;overflow:hidden">${esc(e.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f8"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 0 16px;${font};font-size:17px;font-weight:700;color:#0b1c30">Diploma<span style="color:#002c98">Hub</span></td></tr>
<tr><td style="background:#ffffff;border:1px solid #dde2ea;border-radius:10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="24" style="border-right:1px solid #f3c9c5">&nbsp;</td>
<td style="padding:32px 24px 28px">
<h1 style="margin:0 0 16px;${font};font-size:25px;line-height:1.2;letter-spacing:-0.02em;color:#0b1c30">${esc(e.heading)}</h1>
${e.paragraphs.map(p).join("\n")}
<p style="margin:24px 0 0"><a href="${esc(url(e.button.path))}" style="display:inline-block;background:#002c98;color:#ffffff;text-decoration:none;${font};font-size:16px;font-weight:600;padding:12px 22px;border-radius:6px">${esc(e.button.label)}</a></p>
${e.aside ? `<p style="margin:28px 0 0;padding:20px 0 0;border-top:1px solid #e6eaf0;${font};font-size:15px;line-height:1.55;color:#33415c">${esc(e.aside.text)} <a href="${esc(url(e.aside.path))}" style="color:#002c98;font-weight:600">${esc(e.aside.label)}</a></p>` : ""}
</td></tr></table></td></tr>
<tr><td style="padding:20px 4px 0;${font};font-size:13px;line-height:1.6;color:#64708a">${unsubscribeUrl ? `You get this because you have a DiplomaHub account. <a href="${esc(unsubscribeUrl)}" style="color:#64708a">Stop these emails</a>` : esc(PAYMENT_REASON)}<br>${esc(SENDER_ADDRESS)} · <a href="${origin}/legal/impressum" style="color:#64708a">Impressum</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    e.heading,
    ...e.paragraphs,
    `${e.button.label}: ${url(e.button.path)}`,
    ...(e.aside ? [`${e.aside.text}\n${e.aside.label}: ${url(e.aside.path)}`] : []),
    `${unsubscribeUrl ? `You get this because you have a DiplomaHub account. Stop these emails: ${unsubscribeUrl}` : PAYMENT_REASON}\n${SENDER_ADDRESS}\n${origin}/legal/impressum`,
  ].join("\n\n");
  return { html, text };
}
