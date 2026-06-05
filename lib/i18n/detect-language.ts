import type { Language } from "@/lib/types/shopping";

const SINHALA_REGEX = /[\u0D80-\u0DFF]/;
const TAMIL_REGEX = /[\u0B80-\u0BFF]/;

/**
 * Romanized Tamil (Tanglish = Tamil + English) markers. These are everyday
 * spoken Tamil words in Latin script that rarely appear in plain English.
 * Tanglish is NOT Sinhala-in-English — match Tamil romanization only.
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
  "amma",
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
  "pannunga",
  "vanga",
  "vanga",
];

const WORD_REGEX = /[a-z]+/g;

export function detectLanguage(text: string): Language {
  if (SINHALA_REGEX.test(text)) {
    return "sinhala";
  }
  if (TAMIL_REGEX.test(text)) {
    return "tamil";
  }
  const words = text.toLowerCase().match(WORD_REGEX) ?? [];
  const markerSet = new Set(TANGLISH_MARKERS);
  if (words.some((word) => markerSet.has(word))) {
    return "tanglish";
  }
  return "english";
}
