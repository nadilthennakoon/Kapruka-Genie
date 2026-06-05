import type { JourneyState, JourneyType, Language } from "@/lib/types/shopping";

/**
 * Journey engine (Phase 6 Flow 2 + Phase 8 chips).
 *
 * Given the current {@link JourneyState}, this module computes the next advisor
 * question's quick-reply chips from the still-missing fields. It is the single
 * source of truth for the Gift / Cake / Flower journey definitions on the
 * client (the system prompt mirrors these field lists on the server).
 *
 * Design notes:
 *  - Chip VALUES are canonical English (stored in `journey.fields` and surfaced
 *    in the system prompt's `{shoppingState}` block, so the model always reasons
 *    over a consistent vocabulary regardless of UI language).
 *  - Chip LABELS are localized via {@link localizeChip} so the user sees chips in
 *    their session language (Phase 8). Budget ranges / counts stay canonical.
 *  - `step` is a 0-based index into the journey's field list. When it reaches the
 *    list length the journey is complete and no further chips are shown.
 */

export type ResolvedJourneyType = Exclude<JourneyType, null>;

export interface JourneyChip {
  /** Localized text shown on the chip and sent as the chat message. */
  label: string;
  /** Canonical English value stored in journey state. */
  value: string;
  /** Journey field this chip answers. */
  field: string;
}

interface JourneyStepDef {
  field: string;
  /** Canonical English option values for this step. */
  options: string[];
}

const JOURNEY_DEFS: Record<ResolvedJourneyType, JourneyStepDef[]> = {
  gift: [
    { field: "recipient", options: ["Mother", "Father", "Friend", "Teacher"] },
    {
      field: "budget",
      options: ["Under Rs.3000", "Rs.3000-5000", "Rs.5000-10000"],
    },
    { field: "occasion", options: ["Birthday", "Anniversary", "Graduation"] },
    {
      field: "preferences",
      options: ["Chocolates", "Perfume", "Personalized"],
    },
  ],
  cake: [
    { field: "occasion", options: ["Birthday", "Wedding", "Anniversary"] },
    { field: "peopleCount", options: ["2-4", "5-10", "10+"] },
    { field: "flavor", options: ["Chocolate", "Vanilla", "Red Velvet"] },
    { field: "deliveryDate", options: ["Today", "Tomorrow", "This weekend"] },
  ],
  flower: [
    { field: "purpose", options: ["Birthday", "Love", "Sympathy"] },
    { field: "recipient", options: ["Partner", "Mother", "Friend"] },
    {
      field: "budget",
      options: ["Under Rs.3000", "Rs.3000-5000", "Rs.5000+"],
    },
    { field: "deliveryDate", options: ["Today", "Tomorrow", "Pick a date"] },
  ],
};

/**
 * Localized chip labels keyed by canonical English value. English falls back to
 * the canonical value, and any value without a translation is passed through
 * unchanged (e.g. budget ranges, "2-4").
 */
const CHIP_LABELS: Record<string, Partial<Record<Language, string>>> = {
  Mother: { sinhala: "අම්මා", tamil: "அம்மா", tanglish: "Amma", singlish: "Amma" },
  Father: { sinhala: "තාත්තා", tamil: "அப்பா", tanglish: "Appa", singlish: "Thaththa" },
  Friend: { sinhala: "යාළුවා", tamil: "நண்பர்", tanglish: "Friend", singlish: "Yaluwa" },
  Teacher: { sinhala: "ගුරුතුමා", tamil: "ஆசிரியர்", tanglish: "Teacher", singlish: "Teacher" },
  Partner: { sinhala: "පෙම්වතා/පෙම්වතිය", tamil: "கணவன்/மனைவி", tanglish: "Partner", singlish: "Partner" },
  Birthday: { sinhala: "උපන්දිනය", tamil: "பிறந்தநாள்", tanglish: "Birthday", singlish: "Birthday" },
  Anniversary: { sinhala: "සංවත්සරය", tamil: "ஆண்டுவிழா", tanglish: "Anniversary", singlish: "Anniversary" },
  Graduation: { sinhala: "උපාධි ප්‍රදානය", tamil: "பட்டமளிப்பு", tanglish: "Graduation", singlish: "Graduation" },
  Wedding: { sinhala: "විවාහ මංගල්‍යය", tamil: "திருமணம்", tanglish: "Wedding", singlish: "Wedding" },
  Love: { sinhala: "ආදරය", tamil: "காதல்", tanglish: "Love", singlish: "Adare" },
  Sympathy: { sinhala: "ශෝකය", tamil: "அனுதாபம்", tanglish: "Sympathy", singlish: "Sympathy" },
  Chocolates: { sinhala: "චොකලට්", tamil: "சாக்லேட்", tanglish: "Chocolates", singlish: "Chocolate" },
  Perfume: { sinhala: "සුවඳ විලවුන්", tamil: "Perfume", tanglish: "Perfume", singlish: "Perfume" },
  Personalized: { sinhala: "පෞද්ගලීකරණය", tamil: "Personalized", tanglish: "Personalized", singlish: "Personalized" },
  Chocolate: { sinhala: "චොකලට්", tamil: "சாக்லேட்", tanglish: "Chocolate", singlish: "Chocolate" },
  Vanilla: { sinhala: "වැනිලා", tamil: "வெண்ணிலா", tanglish: "Vanilla", singlish: "Vanilla" },
  "Red Velvet": { sinhala: "රෙඩ් වෙල්වට්", tamil: "Red Velvet", tanglish: "Red Velvet", singlish: "Red Velvet" },
  Today: { sinhala: "අද", tamil: "இன்று", tanglish: "Inru", singlish: "Ada" },
  Tomorrow: { sinhala: "හෙට", tamil: "நாளை", tanglish: "Naalai", singlish: "Heta" },
  "This weekend": { sinhala: "මේ සති අන්තය", tamil: "இந்த வார இறுதி", tanglish: "This weekend", singlish: "Me weekend" },
  "Pick a date": {
    sinhala: "දිනයක් තෝරන්න",
    tamil: "தேதி தேர்வு",
    tanglish: "Date select pannanum",
    singlish: "Date ekak select karanna",
  },
};

export function localizeChip(value: string, language: Language): string {
  if (language === "english") {
    return value;
  }
  return CHIP_LABELS[value]?.[language] ?? value;
}

/** Fresh journey state for a newly started advisor journey (step 0). */
export function journeyStartState(type: ResolvedJourneyType): JourneyState {
  return {
    type,
    step: 0,
    fields: {},
    missingFields: JOURNEY_DEFS[type].map((s) => s.field),
  };
}

function currentStep(journey: JourneyState | null): JourneyStepDef | null {
  if (!journey?.type) {
    return null;
  }
  return JOURNEY_DEFS[journey.type][journey.step] ?? null;
}

/**
 * Chips for the journey's current step, localized to the session language.
 * Returns an empty array when there is no active journey or it is complete.
 */
export function getJourneyChips(
  journey: JourneyState | null,
  language: Language
): JourneyChip[] {
  const step = currentStep(journey);
  if (!step) {
    return [];
  }
  return step.options.map((value) => ({
    field: step.field,
    value,
    label: localizeChip(value, language),
  }));
}

/**
 * Record an answer for `field` and advance to the next step. Returns a new
 * {@link JourneyState} (does not mutate). Safe to call with a stale journey.
 */
export function advanceJourney(
  journey: JourneyState,
  field: string,
  value: string | number
): JourneyState {
  if (!journey.type) {
    return journey;
  }
  const steps = JOURNEY_DEFS[journey.type];
  return {
    ...journey,
    step: Math.min(journey.step + 1, steps.length),
    fields: { ...journey.fields, [field]: value },
    missingFields: journey.missingFields.filter((f) => f !== field),
  };
}

export function isJourneyComplete(journey: JourneyState | null): boolean {
  return (
    journey != null &&
    journey.type != null &&
    journey.missingFields.length === 0
  );
}
