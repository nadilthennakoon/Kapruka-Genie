"use client";

import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { getJourneyChips } from "@/lib/journeys/journey-engine";
import { t } from "@/lib/i18n/labels";
import type { JourneyState, Language } from "@/lib/types/shopping";

const STARTER_CHIPS: { key: "needGift" | "showFlowers" | "trackOrder"; message: string }[] = [
  { key: "needGift", message: "I need a gift" },
  { key: "showFlowers", message: "Show me flowers under Rs.5000" },
  { key: "trackOrder", message: "Track my order" },
];

type QuickReplyChipsProps = {
  language: Language;
  journey: JourneyState;
  onSelect: (message: string) => void;
  showStarters?: boolean;
};

export function QuickReplyChips({
  language,
  journey,
  onSelect,
  showStarters = false,
}: QuickReplyChipsProps) {
  const journeyChips = getJourneyChips(journey, language);
  const chips = showStarters
    ? STARTER_CHIPS.map((s) => t(language, s.key))
    : journeyChips;

  if (chips.length === 0) return null;

  return (
    <Suggestions className="px-4 pb-2">
      {chips.map((chip) => (
        <Suggestion
          key={chip}
          onClick={() =>
            onSelect(
              showStarters
                ? (STARTER_CHIPS.find((s) => t(language, s.key) === chip)
                    ?.message ?? chip)
                : chip
            )
          }
          suggestion={chip}
        />
      ))}
    </Suggestions>
  );
}
