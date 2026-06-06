import type { Language } from "@/lib/types/shopping";

const SINHALA_REGEX = /[\u0D80-\u0DFF]/;
const TAMIL_REGEX = /[\u0B80-\u0BFF]/;

/**
 * Romanized Sinhala (Singlish = Sinhala + English) markers — everyday spoken
 * Sinhala in Latin script. Distinct from Tanglish (Tamil + English).
 */
const SINGLISH_MARKERS = [
  "mama",
  "mata",
  "mage",
  "oya",
  "oyage",
  "oyaage",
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
  "pennanna",
  "naha",
  "nehe",
  "puluwan",
  "thiyenawa",
  "hari",
  "ayubowan",
  "stuti",
  "bæ",
  "mokak",
  "kæmathi",
  "kamathi",
  "balanna",
  "denna",
  "yaluwa",
  "yalu",
  "thama",
  "dan",
];

/**
 * Romanized Tamil (Tanglish = Tamil + English) markers.
 */
const TANGLISH_MARKERS = [
  "naan",
  "enakku",
  "enaku",
  "enoda",
  "enge",
  "unga",
  "ungaluku",
  "unakku",
  "unaku",
  "veenum",
  "venum",
  "vena",
  "vendam",
  "irukku",
  "iruku",
  "irukka",
  "illai",
  "illa",
  "ille",
  "epdi",
  "eppadi",
  "yepdi",
  "enna",
  "yenna",
  "entha",
  "yentha",
  "vanakkam",
  "nandri",
  "appa",
  "anna",
  "akka",
  "thambi",
  "machan",
  "machi",
  "pannanum",
  "pannu",
  "pannunga",
  "sollu",
  "solla",
  "eduthu",
  "kudu",
  "koduthu",
  "paaru",
  "paru",
  "pathu",
  "theriyum",
  "theriyadhu",
  "theriyala",
  "romba",
  "nalla",
  "seri",
  "sari",
  "konjam",
  "konjame",
  "inga",
  "anga",
  "vanthu",
  "vandhu",
  "sapadu",
  "kaattu",
  "kaattunga",
  "vanga",
];

const WORD_REGEX = /[a-zæ]+/g;

function countMarkerHits(words: string[], markers: readonly string[]): number {
  const set = new Set(markers);
  return words.filter((word) => set.has(word)).length;
}

export function detectLanguage(text: string): Language {
  if (SINHALA_REGEX.test(text)) {
    return "sinhala";
  }
  if (TAMIL_REGEX.test(text)) {
    return "tamil";
  }

  const words = text.toLowerCase().match(WORD_REGEX) ?? [];
  const tanglishHits = countMarkerHits(words, TANGLISH_MARKERS);
  const singlishHits = countMarkerHits(words, SINGLISH_MARKERS);

  if (tanglishHits > 0 || singlishHits > 0) {
    return tanglishHits >= singlishHits ? "tanglish" : "singlish";
  }

  return "english";
}
