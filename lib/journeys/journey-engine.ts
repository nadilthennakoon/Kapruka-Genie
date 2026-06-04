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
  Mother: { sinhala: "අම්මා", tanglish: "Amma" },
  Father: { sinhala: "තාත්තා", tanglish: "Thaaththa" },
  Friend: { sinhala: "යාළුවා", tanglish: "Yaaluwa" },
  Teacher: { sinhala: "ගුරුතුමා", tanglish: "Teacher" },
  Partner: { sinhala: "පෙම්වතා/පෙම්වතිය", tanglish: "Partner" },
  Birthday: { sinhala: "උපන්දිනය", tanglish: "Birthday" },
  Anniversary: { sinhala: "සංවත්සරය", tanglish: "Anniversary" },
  Graduation: { sinhala: "උපාධි ප්‍රදානය", tanglish: "Graduation" },
  Wedding: { sinhala: "විවාහ මංගල්‍යය", tanglish: "Wedding" },
  Love: { sinhala: "ආදරය", tanglish: "Adare" },
  Sympathy: { sinhala: "ශෝකය", tanglish: "Sympathy" },
  Chocolates: { sinhala: "චොකලට්", tanglish: "Chocolate" },
  Perfume: { sinhala: "සුවඳ විලවුන්", tanglish: "Perfume" },
  Personalized: { sinhala: "පෞද්ගලීකරණය", tanglish: "Personalized" },
  Chocolate: { sinhala: "චොකලට්", tanglish: "Chocolate" },
  Vanilla: { sinhala: "වැනිලා", tanglish: "Vanilla" },
  "Red Velvet": { sinhala: "රෙඩ් වෙල්වට්", tanglish: "Red Velvet" },
  Today: { sinhala: "අද", tanglish: "Ada" },
  Tomorrow: { sinhala: "හෙට", tanglish: "Heta" },
  "This weekend": { sinhala: "මේ සති අන්තය", tanglish: "Me weekend" },
  "Pick a date": {
    sinhala: "දිනයක් තෝරන්න",
    tanglish: "Date ekak select karanna",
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
