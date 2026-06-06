"use client";

import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import {
  getJourneyChips,
  type ResolvedJourneyType,
} from "@/lib/journeys/journey-engine";
import { t } from "@/lib/i18n/labels";
import { cn } from "@/lib/utils";
import type { JourneyState, Language } from "@/lib/types/shopping";

export interface ChipSelection {
  message: string;
  field?: string;
  value?: string;
  startJourney?: ResolvedJourneyType;
}

const STARTERS: {
  key: "needGift" | "showFlowers" | "trackOrder";
  startJourney?: ResolvedJourneyType;
}[] = [
  { key: "needGift", startJourney: "gift" },
  { key: "showFlowers" },
  { key: "trackOrder" },
];

const HERO_CHIPS: {
  label: string;
  message: string;
  startJourney?: ResolvedJourneyType;
}[] = [
  { label: "Order a cake", message: "Show me birthday cakes" },
  { label: "Send flowers", message: "Show me flower bouquets" },
  { label: "Find a gift", message: "I need a gift", startJourney: "gift" },
  { label: "Track my order", message: "Track my order" },
  { label: "Grocery delivery", message: "I need groceries delivered" },
];

type QuickReplyChipsProps = {
  language: Language;
  journey: JourneyState;
  onSelect: (selection: ChipSelection) => void;
  showStarters?: boolean;
  variant?: "inline" | "cloud";
  className?: string;
};

export function QuickReplyChips({
  language,
  journey,
  onSelect,
  showStarters = false,
  variant = "inline",
  className,
}: QuickReplyChipsProps) {
  if (showStarters && variant === "cloud") {
    return (
      <div
        aria-label="Suggested ways to start"
        className={cn(
          "flex w-full max-w-md flex-wrap justify-center gap-2 px-4",
          className
        )}
        role="group"
      >
        {HERO_CHIPS.map((chip) => (
          <button
            className="kapruka-chip rounded-full px-4 py-2 text-sm whitespace-nowrap"
            key={chip.label}
            onClick={() =>
              onSelect({
                message: chip.message,
                startJourney: chip.startJourney,
              })
            }
            type="button"
          >
            {chip.label}
          </button>
        ))}
      </div>
    );
  }

  if (showStarters) {
    return (
      <Suggestions
        aria-label="Suggested ways to start"
        className={cn("px-4 pb-2", className)}
      >
        {STARTERS.map((starter) => {
          const label = t(language, starter.key);
          return (
            <Suggestion
              className="kapruka-chip font-medium"
              key={starter.key}
              onClick={() =>
                onSelect({ message: label, startJourney: starter.startJourney })
              }
              suggestion={label}
              variant="outline"
            />
          );
        })}
      </Suggestions>
    );
  }

  const chips = getJourneyChips(journey, language);
  if (chips.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Quick replies"
      className={cn(
        "flex flex-wrap gap-2 px-4 pb-2",
        className
      )}
      role="group"
    >
      {chips.map((chip) => (
        <Suggestion
          className="kapruka-chip font-medium"
          key={`${chip.field}:${chip.value}`}
          onClick={() =>
            onSelect({
              message: chip.label,
              field: chip.field,
              value: chip.value,
            })
          }
          suggestion={chip.label}
          variant="outline"
        />
      ))}
    </div>
  );
}
