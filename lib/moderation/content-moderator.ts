/**
 * Zero-dependency, in-process profanity filter for Kapruka Genie.
 *
 * Designed for sub-millisecond checks on the chat hot path: patterns are compiled
 * once at module load; each `checkMessage` call only normalizes input and runs
 * pre-built matchers.
 */

/** Supported blocklist language keys. */
export type ModerationLanguage =
  | "en"
  | "sinhala"
  | "singlish"
  | "tamil"
  | "tanglish";

export type ModerationResult = {
  isBlocked: boolean;
  detectedLanguage: ModerationLanguage | null;
  matchedWords: string[];
};

/** Expanded multilingual profanity dataset (embedded — no external files). */
const PROFANITY_DATASET: Record<ModerationLanguage, readonly string[]> = {
  en: [
    "fuck",
    "shit",
    "asshole",
    "bitch",
    "bastard",
    "cunt",
    "dick",
    "pussy",
    "motherfucker",
    "wanker",
    "twat",
    "whore",
    "slut",
    "cocksucker",
    "dipshit",
    "jackass",
  ],
  sinhala: [
    "හුත්ත",
    "පකය",
    "පොන්නය",
    "කැරියා",
    "වේසි",
    "ලබ්බ",
    "හුකනවා",
    "අම්මට",
    "පයි කොටා",
    "කාලකන්නියා",
    "බල්ලා",
    "වුත්තා",
    "තොපි",
    "හුත්තිගේ පුතා",
    "පකී",
    "වේසිගෙ",
    "මැටි හරකා",
    "නොදකින්",
  ],
  singlish: [
    "hutta",
    "pakaya",
    "pake",
    "ponnaya",
    "kariya",
    "wesi",
    "labba",
    "hukanawa",
    "ammata",
    "puka",
    "paiya",
    "wallawa",
    "huththa",
    "uththa",
    "wesige",
    "huththige",
    "kari",
    "hukana",
    "ponna",
    "balla",
    "ammatama",
    "thopi",
  ],
  tamil: [
    "ஒத்த",
    "கூதி",
    "புண்ட",
    "தேவடியா",
    "தாயோளி",
    "சுன்னி",
    "பூளூ",
    "பாடு",
    "சூத்து",
    "செருப்படி",
    "நாயே",
    "பன்னி",
    "கோமாளி",
    "ஒம்மால",
    "அம்மாள",
    "வெண்ணை",
    "தறுதலை",
  ],
  tanglish: [
    "otha",
    "gomma",
    "thevadiya",
    "thayoli",
    "punda",
    "koothi",
    "sunni",
    "baadu",
    "soothu",
    "poolu",
    "ommala",
    "oththa",
    "thevadiya_mavan",
    "gotha",
    "nakku",
    "pundaimeen",
    "sunniya",
    "naaye",
    "banni",
    "bhadu",
    "munda",
  ],
};

/** Languages matched with western-style word boundaries (Latin script). */
const BOUNDARY_LANGUAGES: ModerationLanguage[] = [
  "en",
  "singlish",
  "tanglish",
];

/** Languages matched via direct substring inclusion (native scripts / no \\b). */
const SUBSTRING_LANGUAGES: ModerationLanguage[] = ["sinhala", "tamil"];

const OBFUSCATION_PATTERN = /[*_\-.]/g;

const LANGUAGE_SCAN_ORDER: ModerationLanguage[] = [
  "en",
  "sinhala",
  "singlish",
  "tamil",
  "tanglish",
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Lowercase, strip obfuscation punctuation, collapse stretched letters
 * (e.g. "pakkaayaaa" → "pakaya", "oththhha" → "otha").
 */
export function normalizeModerationText(text: string): string {
  const lowered = text.toLowerCase().replace(OBFUSCATION_PATTERN, "");
  return lowered.replace(/(.)\1+/g, "$1");
}

type BoundaryMatcher = {
  language: ModerationLanguage;
  pattern: RegExp;
  /** normalized term → original display term from the dataset */
  termByNormalized: Map<string, string>;
};

type SubstringMatcher = {
  language: ModerationLanguage;
  /** longest-first for greedy reporting */
  terms: { original: string; normalized: string }[];
};

function buildBoundaryMatcher(
  language: ModerationLanguage,
  terms: readonly string[]
): BoundaryMatcher {
  const termByNormalized = new Map<string, string>();

  for (const term of terms) {
    const normalized = normalizeModerationText(term);
    if (normalized) {
      termByNormalized.set(normalized, term);
    }
  }

  const alternates = [...termByNormalized.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);

  const pattern =
    alternates.length > 0
      ? new RegExp(`\\b(?:${alternates.join("|")})\\b`, "gi")
      : /(?!)/;

  return { language, pattern, termByNormalized };
}

function buildSubstringMatcher(
  language: ModerationLanguage,
  terms: readonly string[]
): SubstringMatcher {
  const mapped = terms
    .map((original) => ({
      original,
      normalized: normalizeModerationText(original),
    }))
    .filter((entry) => entry.normalized.length > 0)
    .sort((a, b) => b.normalized.length - a.normalized.length);

  return { language, terms: mapped };
}

export class ContentModerator {
  private readonly boundaryMatchers: BoundaryMatcher[];
  private readonly substringMatchers: SubstringMatcher[];

  constructor(
    dataset: Record<ModerationLanguage, readonly string[]> = PROFANITY_DATASET
  ) {
    this.boundaryMatchers = BOUNDARY_LANGUAGES.map((language) =>
      buildBoundaryMatcher(language, dataset[language])
    );
    this.substringMatchers = SUBSTRING_LANGUAGES.map((language) =>
      buildSubstringMatcher(language, dataset[language])
    );
  }

  /** @alias normalizeModerationText */
  normalize(text: string): string {
    return normalizeModerationText(text);
  }

  /**
   * Scan `text` for profanity. Returns on first language hit in scan order,
   * but collects every matched term within that language.
   */
  checkMessage(text: string): ModerationResult {
    const empty: ModerationResult = {
      isBlocked: false,
      detectedLanguage: null,
      matchedWords: [],
    };

    if (!text || !text.trim()) {
      return empty;
    }

    const normalized = this.normalize(text);

    for (const language of LANGUAGE_SCAN_ORDER) {
      const boundary = this.boundaryMatchers.find(
        (matcher) => matcher.language === language
      );
      if (boundary) {
        const matchedWords = this.matchBoundary(boundary, normalized);
        if (matchedWords.length > 0) {
          return {
            isBlocked: true,
            detectedLanguage: language,
            matchedWords,
          };
        }
      }

      const substring = this.substringMatchers.find(
        (matcher) => matcher.language === language
      );
      if (substring) {
        const matchedWords = this.matchSubstring(substring, text, normalized);
        if (matchedWords.length > 0) {
          return {
            isBlocked: true,
            detectedLanguage: language,
            matchedWords,
          };
        }
      }
    }

    return empty;
  }

  private matchBoundary(
    matcher: BoundaryMatcher,
    normalizedText: string
  ): string[] {
    const found = new Set<string>();
    matcher.pattern.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = matcher.pattern.exec(normalizedText)) !== null) {
      const hit = match[0].toLowerCase();
      const original = matcher.termByNormalized.get(hit);
      if (original) {
        found.add(original);
      }
    }

    return [...found];
  }

  private matchSubstring(
    matcher: SubstringMatcher,
    rawText: string,
    normalizedText: string
  ): string[] {
    const found = new Set<string>();

    for (const { original, normalized } of matcher.terms) {
      if (rawText.includes(original) || normalizedText.includes(normalized)) {
        found.add(original);
      }
    }

    return [...found];
  }
}

/** Shared singleton — patterns compiled once per process. */
export const contentModerator = new ContentModerator();

/** Primary middleware entry point. */
export function checkMessage(text: string): ModerationResult {
  return contentModerator.checkMessage(text);
}
