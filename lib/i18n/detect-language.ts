import type { Language } from "@/lib/types/shopping";

const SINHALA_REGEX = /[\u0D80-\u0DFF]/;

export function detectLanguage(text: string): Language {
  if (SINHALA_REGEX.test(text)) {
    return "sinhala";
  }
  const lower = text.toLowerCase();
  const tanglishMarkers = ["mama", "oya", "ekak", "one", "karanna", "pennanna"];
  if (tanglishMarkers.some((m) => lower.includes(m))) {
    return "tanglish";
  }
  return "english";
}
