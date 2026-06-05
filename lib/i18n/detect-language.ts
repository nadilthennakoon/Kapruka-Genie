import type { Language } from "@/lib/types/shopping";

const SINHALA_REGEX = /[\u0D80-\u0DFF]/;

/**
 * Common romanized-Sinhala (Tanglish) markers. These are everyday spoken words
 * that rarely appear in plain English, so matching any whole word is a strong
 * signal the customer is writing Tanglish. We match on word boundaries to avoid
 * false positives (e.g. "one" the English number vs. "ona"/"oni" = "want").
 */
const TANGLISH_MARKERS = [
  "mama",
  "mata",
  "mage",
  "oya",
  "oyage",
  "eka",
  "ekak",
  "ekata",
  "ona",
  "oni",
  "ganna",
  "karanna",
  "kohomada",
  "mokakda",
  "monawada",
  "monava",
  "kawda",
  "kiyala",
  "danna",
  "hoyanna",
  "mal",
  "kæmathi",
  "kamathi",
  "balanna",
  "denna",
  "pennanna",
  "naha",
  "nehe",
  "puluwan",
  "thiyenawa",
  "hari",
];

const WORD_REGEX = /[a-zæ]+/g;

export function detectLanguage(text: string): Language {
  if (SINHALA_REGEX.test(text)) {
    return "sinhala";
  }
  const words = text.toLowerCase().match(WORD_REGEX) ?? [];
  const markerSet = new Set(TANGLISH_MARKERS);
  if (words.some((word) => markerSet.has(word))) {
    return "tanglish";
  }
  return "english";
}
