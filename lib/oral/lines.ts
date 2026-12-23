import { isB, type OralCourse, type OralLang } from "./types";

// What the examiner says that isn't made up on the spot, in each language.
// Client-safe. Spoken lines: written the way a teacher would say them.

export type Lines = {
  hello: (name: string) => string;
  /** How it goes. `n`: minutes for the talk. */
  rules: { a: (n: number) => string; b: (n: number) => string };
  ready: { a: string; b: string };
  timeUp: { a: string; b: string };
  thanks: string;
  /** A long silence in the talk, and in the questions. */
  carryOn: string;
  noRush: string;
  stopped: string;
  end: (name: string) => string;
  bye: (name: string) => string;
  /** Little sounds people make before the next question. */
  nods: string[];
  /** If the connection drops, the oral goes on with questions that fit any texts. */
  backup: { a: string[]; b: string[]; general: string[] };
  lost: string;
};

const LINES: Record<OralLang, Lines> = {
  en: {
    hello: (name) => `Hi ${name}, come in, have a seat.`,
    rules: {
      a: (n) => `So, this is your individual oral. You've got ${n === 1 ? "one minute" : `${words.en[n] ?? n} minutes`}, and I won't interrupt you. After that I'll ask you a few questions.`,
      b: (n) => `So, this is your individual oral. You present for about ${n === 1 ? "a minute" : `${words.en[n] ?? n} minutes`}, and then we'll have a conversation.`,
    },
    ready: { a: "You have your two extracts and your outline there. Take a breath, and start whenever you're ready.", b: "You have your notes there. Take a breath, and start whenever you're ready." },
    timeUp: { a: "Thank you, that's your time.", b: "I'm sorry to interrupt, but let's move on to some questions." },
    thanks: "Thank you.",
    carryOn: "Take your time. Carry on when you're ready, or just tell me if that's everything.",
    noRush: "Take a moment, there's no rush.",
    stopped: "Of course. We'll stop there.",
    end: (name) => `Okay, that's our time. Thank you, ${name}. That's the end of the recording.`,
    bye: (name) => `Good work today, ${name}. See you next time.`,
    nods: ["Okay.", "Mm-hm.", "Right.", "Thank you."],
    backup: {
      a: [
        "Could you take me back to your first extract, and pick one choice the writer makes that matters most for your global issue?",
        "How typical is that second extract of the wider work it comes from?",
        "Is there anything in either extract that complicates the argument you've made?",
      ],
      b: ["What struck you first, and why?", "Would you see the same thing where you live?", "What would you like to ask the people in it?"],
      general: ["Let's talk about something else. How has technology changed the way you and your friends spend time together?", "What could your school do better for the environment?", "Which tradition matters most in your family?"],
    },
    lost: "Sorry, I lost my connection for a second. Say that again?",
  },
  fr: {
    hello: (name) => `Bonjour ${name}, entre, installe-toi.`,
    rules: {
      a: (n) => `Voilà, c'est ton oral individuel. Tu as ${n === 1 ? "une minute" : `${words.fr[n] ?? n} minutes`}, et je ne t'interromps pas. Ensuite, je te poserai quelques questions.`,
      b: (n) => `Voilà, c'est ton oral individuel. Tu présentes pendant ${n === 1 ? "une minute" : `${words.fr[n] ?? n} minutes`} environ, et après on discute ensemble.`,
    },
    ready: { a: "Tu as tes deux extraits et ton plan devant toi. Respire un bon coup, et commence quand tu veux.", b: "Tu as tes notes devant toi. Respire un bon coup, et commence quand tu veux." },
    timeUp: { a: "Merci, le temps est écoulé.", b: "Excuse-moi de t'interrompre, mais on va passer aux questions." },
    thanks: "Merci.",
    carryOn: "Prends ton temps. Continue quand tu veux, ou dis-moi si tu as terminé.",
    noRush: "Prends un instant, rien ne presse.",
    stopped: "Bien sûr. On s'arrête là.",
    end: (name) => `Bon, c'est l'heure. Merci, ${name}. C'est la fin de l'enregistrement.`,
    bye: (name) => `Bon travail aujourd'hui, ${name}. À la prochaine.`,
    nods: ["D'accord.", "Mm-hm.", "Bien.", "Merci."],
    backup: {
      a: [
        "Est-ce que tu peux revenir à ton premier extrait, et choisir le procédé qui compte le plus pour ta question mondiale ?",
        "Est-ce que ce deuxième extrait est représentatif de l'œuvre dont il vient ?",
        "Est-ce qu'il y a quelque chose, dans l'un des extraits, qui complique ton argument ?",
      ],
      b: ["Qu'est-ce qui t'a frappé en premier, et pourquoi ?", "Est-ce qu'on verrait la même chose là où tu habites ?", "Quelle question aimerais-tu poser à ces personnes ?"],
      general: ["Parlons d'autre chose. Comment la technologie a-t-elle changé le temps que tu passes avec tes amis ?", "Qu'est-ce que ton école pourrait faire de mieux pour l'environnement ?", "Quelle tradition compte le plus dans ta famille ?"],
    },
    lost: "Pardon, j'ai perdu la connexion une seconde. Tu peux répéter ?",
  },
  es: {
    hello: (name) => `Hola ${name}, pasa, siéntate.`,
    rules: {
      a: (n) => `Bueno, este es tu oral individual. Tienes ${n === 1 ? "un minuto" : `${words.es[n] ?? n} minutos`} y no te voy a interrumpir. Después te haré unas preguntas.`,
      b: (n) => `Bueno, este es tu oral individual. Presentas durante ${n === 1 ? "un minuto" : `unos ${words.es[n] ?? n} minutos`} y después conversamos.`,
    },
    ready: { a: "Ahí tienes tus dos fragmentos y tu esquema. Respira, y empieza cuando quieras.", b: "Ahí tienes tus notas. Respira, y empieza cuando quieras." },
    timeUp: { a: "Gracias, se ha acabado el tiempo.", b: "Perdona que te interrumpa, pero vamos a pasar a las preguntas." },
    thanks: "Gracias.",
    carryOn: "Tómate tu tiempo. Sigue cuando quieras, o dime si ya has terminado.",
    noRush: "Piénsalo un momento, no hay prisa.",
    stopped: "Claro. Lo dejamos aquí.",
    end: (name) => `Bueno, se nos ha acabado el tiempo. Gracias, ${name}. Aquí termina la grabación.`,
    bye: (name) => `Buen trabajo hoy, ${name}. Hasta la próxima.`,
    nods: ["Vale.", "Ajá.", "Bien.", "Gracias."],
    backup: {
      a: [
        "¿Puedes volver a tu primer fragmento y elegir el recurso que más importa para tu asunto global?",
        "¿Hasta qué punto el segundo fragmento es típico de la obra a la que pertenece?",
        "¿Hay algo en alguno de los fragmentos que complique tu argumento?",
      ],
      b: ["¿Qué te llamó la atención primero, y por qué?", "¿Se vería lo mismo en el lugar donde vives?", "¿Qué les preguntarías a esas personas?"],
      general: ["Hablemos de otra cosa. ¿Cómo ha cambiado la tecnología el tiempo que pasas con tus amigos?", "¿Qué podría hacer mejor tu colegio por el medio ambiente?", "¿Qué tradición es la más importante en tu familia?"],
    },
    lost: "Perdona, he perdido la conexión un segundo. ¿Me lo repites?",
  },
  de: {
    hello: (name) => `Hallo ${name}, komm rein, setz dich.`,
    rules: {
      a: (n) => `So, das ist deine mündliche Prüfung. Du hast ${n === 1 ? "eine Minute" : `${words.de[n] ?? n} Minuten`}, und ich unterbreche dich nicht. Danach stelle ich dir ein paar Fragen.`,
      b: (n) => `So, das ist deine mündliche Prüfung. Du präsentierst ungefähr ${n === 1 ? "eine Minute" : `${words.de[n] ?? n} Minuten`}, und danach unterhalten wir uns.`,
    },
    ready: { a: "Deine zwei Textauszüge und deine Gliederung liegen vor dir. Atme kurz durch, und fang an, wenn du so weit bist.", b: "Deine Notizen liegen vor dir. Atme kurz durch, und fang an, wenn du so weit bist." },
    timeUp: { a: "Danke, die Zeit ist um.", b: "Entschuldige, dass ich dich unterbreche, aber wir machen jetzt mit den Fragen weiter." },
    thanks: "Danke.",
    carryOn: "Lass dir Zeit. Mach weiter, wenn du so weit bist, oder sag mir, ob das alles war.",
    noRush: "Überleg kurz, wir haben Zeit.",
    stopped: "Natürlich. Wir hören hier auf.",
    end: (name) => `Gut, die Zeit ist um. Danke, ${name}. Hier endet die Aufnahme.`,
    bye: (name) => `Gute Arbeit heute, ${name}. Bis zum nächsten Mal.`,
    nods: ["Okay.", "Mhm.", "Gut.", "Danke."],
    backup: {
      a: [
        "Kannst du noch einmal zu deinem ersten Auszug zurückgehen und das Stilmittel nennen, das für dein globales Thema am wichtigsten ist?",
        "Wie typisch ist der zweite Auszug für das Werk, aus dem er stammt?",
        "Gibt es in einem der Auszüge etwas, das deiner These widerspricht?",
      ],
      b: ["Was ist dir zuerst aufgefallen, und warum?", "Würde man das Gleiche auch bei dir zu Hause sehen?", "Was würdest du diese Menschen gern fragen?"],
      general: ["Sprechen wir über etwas anderes. Wie hat die Technik die Zeit verändert, die du mit deinen Freunden verbringst?", "Was könnte deine Schule besser für die Umwelt tun?", "Welche Tradition ist in deiner Familie am wichtigsten?"],
    },
    lost: "Entschuldige, die Verbindung war kurz weg. Sagst du das noch einmal?",
  },
};

const words: Record<OralLang, string[]> = {
  en: ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
  fr: ["", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"],
  es: ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"],
  de: ["", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"],
};

/** The lines for one oral, with Language A or B already chosen. */
export function linesFor(lang: OralLang, course: OralCourse) {
  const l = LINES[lang];
  const k = isB(course) ? "b" : "a";
  return { ...l, rules: l.rules[k], ready: l.ready[k], timeUp: l.timeUp[k], backup: l.backup[k], general: l.backup.general };
}
