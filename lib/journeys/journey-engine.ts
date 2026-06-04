import type { JourneyState, JourneyType, Language } from "@/lib/types/shopping";

const JOURNEY_FIELDS: Record<
  Exclude<JourneyType, null>,
  { field: string; chips: string[] }[]
> = {
  gift: [
    { field: "recipient", chips: ["Mother", "Father", "Friend", "Teacher"] },
    {
      field: "budget",
      chips: ["Under Rs.3000", "Rs.3000-5000", "Rs.5000-10000"],
    },
    {
      field: "occasion",
      chips: ["Birthday", "Anniversary", "Graduation"],
    },
    { field: "preferences", chips: ["Chocolates", "Perfume", "Personalized"] },
  ],
  cake: [
    { field: "occasion", chips: ["Birthday", "Wedding", "Anniversary"] },
    { field: "peopleCount", chips: ["2-4", "5-10", "10+"] },
    { field: "flavor", chips: ["Chocolate", "Vanilla", "Red Velvet"] },
    { field: "deliveryDate", chips: ["Today", "Tomorrow", "This weekend"] },
  ],
  flower: [
    { field: "purpose", chips: ["Birthday", "Love", "Sympathy"] },
    { field: "recipient", chips: ["Partner", "Mother", "Friend"] },
    {
      field: "budget",
      chips: ["Under Rs.3000", "Rs.3000-5000", "Rs.5000+"],
    },
    { field: "deliveryDate", chips: ["Today", "Tomorrow", "Pick a date"] },
  ],
};

export function startJourney(type: Exclude<JourneyType, null>): JourneyState {
  const steps = JOURNEY_FIELDS[type];
  return {
    type,
    step: 0,
    fields: {},
    missingFields: steps.map((s) => s.field),
  };
}

export function getJourneyChips(
  journey: JourneyState | null,
  _language: Language
): string[] {
  if (!journey?.type) return [];
  const steps = JOURNEY_FIELDS[journey.type];
  const current = steps[journey.step];
  return current?.chips ?? [];
}

export function advanceJourney(
  journey: JourneyState,
  field: string,
  value: string | number
): JourneyState {
  const steps = JOURNEY_FIELDS[journey.type!];
  const nextFields = { ...journey.fields, [field]: value };
  const missingFields = journey.missingFields.filter((f) => f !== field);
  const nextStep = Math.min(journey.step + 1, steps.length - 1);
  return {
    ...journey,
    step: nextStep,
    fields: nextFields,
    missingFields,
  };
}

export function isJourneyComplete(journey: JourneyState | null) {
  return journey != null && journey.missingFields.length === 0;
}
