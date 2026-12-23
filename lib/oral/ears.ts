import type { OralLang } from "./types";

// What a listener picks up on in each language: words that mean "I'm still
// thinking", "that's everything", "stop". Client-safe, used by speech.ts.
// Phrases are written without accents on capital letters; matching ignores case.

type Ears = {
  /** A sentence that ends on one of these isn't over. */
  hanging: string;
  /** The end of a talk. */
  closing: string;
  /** A whole sentence asking for the oral to end. */
  stop: string;
  /** What may come before and after it. */
  before: string;
  after: string;
  bye: string;
  /** Sounds of listening, not of wanting the floor. */
  nods: string;
  fillers: string;
};

export const EARS: Record<Exclude<OralLang, "en">, Ears> = {
  fr: {
    hanging: "et|mais|donc|parce que|parce qu'|car|ou|le|la|les|l'|un|une|des|du|de|d'|à|au|aux|dans|avec|pour|sur|que|qu'|qui|où|quand|comme|si|est|sont|était|c'est|puis|alors|euh+|heu+|hum+|ben",
    closing: "(?:c'est|c'était) tout(?: pour moi)?|c'est (?:fini|terminé) pour moi|j'ai (?:fini|terminé)|merci(?: beaucoup)?(?: (?:de|pour) (?:votre|ton) (?:attention|écoute))?|merci de m'avoir écouté",
    stop: "stop|(?:on|je) (?:peut|peux|pourrait|voudrais|veux|aimerais) (?:s'|m'|l')?arrêter(?: (?:là|ici|maintenant|l'oral))?|(?:est-ce qu'on peut|peut-on|on peut) (?:s')?arrêter(?: (?:là|ici|maintenant|l'oral))?|on (?:s')?arrête(?: (?:là|ici|maintenant))?|arrête(?:z)?(?: (?:là|maintenant|l'oral))?|je (?:ne )?veux (?:pas|plus) continuer",
    before: "pardon|désolée?|euh|non|s'il te plaît|s'il vous plaît|attends|ok|bon",
    after: "s'il te plaît|s'il vous plaît|maintenant|merci",
    bye: "au revoir|salut|à bientôt|à plus|à la prochaine|non merci|merci(?: beaucoup)?(?: bro)?|c'est bon",
    nods: "oui ouais ok okay d'accord mm mhm hum hm euh ah oh bien merci voilà bon ben super",
    fillers: "euh+|heu+|hum+|ben|bah|du coup|en fait|genre|tu vois|quoi",
  },
  es: {
    hanging: "y|e|pero|porque|o|el|la|los|las|un|una|de|del|a|al|en|con|para|por|que|quien|donde|cuando|como|si|es|son|era|está|entonces|pues|eh+|em+|este",
    closing: "(?:y )?(?:eso|esto) es todo(?: por mi parte)?|(?:ya )?he (?:terminado|acabado)|ya (?:terminé|acabé)|(?:muchas )?gracias(?: por (?:su|tu|la) (?:atención|escucharme))?",
    stop: "stop|(?:podemos|puedo|quiero|quisiera|me gustaría) (?:parar|terminar|dejarlo)(?: (?:aquí|ya|ahora|el oral))?|paremos(?: (?:aquí|ya))?|para por favor|no quiero (?:seguir|continuar)|(?:lo )?dejamos aquí",
    before: "perdón|perdona|lo siento|eh|no|por favor|espera|vale|bueno",
    after: "por favor|ahora|ya|gracias",
    bye: "adiós|chao|hasta luego|hasta pronto|nos vemos|no gracias|(?:muchas )?gracias(?: bro)?",
    nods: "sí si vale ok okay ajá mm mhm eh ah oh bien gracias claro bueno ya",
    fillers: "eh+|em+|este|pues|o sea|bueno|en plan|digamos",
  },
  de: {
    hanging: "und|aber|weil|oder|der|die|das|den|dem|ein|eine|einen|einem|von|zu|zum|zur|in|im|mit|für|auf|dass|wer|wenn|wo|wie|ist|sind|war|waren|ob|als|dann|also|denn|äh+|ähm+|hm+",
    closing: "das (?:ist|war|wäre) (?:alles|schon alles|mein vortrag|meine präsentation)|das war's|ich bin fertig|ich habe fertig|vielen dank(?: fürs zuhören| für (?:ihre|deine|die) aufmerksamkeit)?|danke(?: fürs zuhören| schön)?",
    stop: "stopp?|(?:können|könnten) wir (?:bitte )?(?:aufhören|stoppen|abbrechen)|ich (?:möchte|will|würde gern(?:e)?) (?:jetzt )?(?:aufhören|stoppen|abbrechen)|(?:wir )?hören (?:wir )?(?:hier )?auf|ich will nicht (?:mehr|weitermachen)",
    before: "entschuldigung|sorry|äh|ähm|nein|bitte|warte|okay|ok",
    after: "bitte|jetzt|danke",
    bye: "tschüss?|auf wiedersehen|bis bald|bis dann|nein danke|danke(?: schön| bro)?|vielen dank",
    nods: "ja jo ok okay mhm mm hm äh ah oh gut danke genau klar",
    fillers: "äh+|ähm+|hm+|halt|sozusagen|irgendwie|quasi|naja",
  },
};
