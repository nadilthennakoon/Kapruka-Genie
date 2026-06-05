"use client";

import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import {
  getJourneyChips,
  type ResolvedJourneyType,
} from "@/lib/journeys/journey-engine";
import { t } from "@/lib/i18n/labels";
import { cn } from "@/lib/utils";
import type { JourneyState, Language } from "@/lib/types/shopping";

/**
 * Quick reply chips (Phase 6 advisor flow + Phase 8 i18n).
 *
 * Two modes:
 *  - `showStarters`: conversation-empty starters (Need a gift / Show me flowers
 *    / Track my order). "Need a gift" also kicks off the Gift advisor journey.
 *  - default: chips for the active journey's current step, computed by
 *    `lib/journeys/journey-engine.ts` and localized to the session language.
 *
 * The component is presentational: each selection is reported via `onSelect`
 * with everything the chat surface needs to (a) update journey state in
 * `useShoppingStore` and (b) send the chat message.
 */

export interface ChipSelection {
  /** Localized text to send as the chat message. */
  message: string;
  /** Journey field this selection answers (journey-step chips only). */
  field?: string;
  /** Canonical English value to store in journey state. */
  value?: string;
  /** Start a fresh advisor journey (starter chips only). */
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

type QuickReplyChipsProps = {
  language: Language;
  journey: JourneyState;
  onSelect: (selection: ChipSelection) => void;
  showStarters?: boolean;
  className?: string;
};

export function QuickReplyChips({
  language,
  journey,
  onSelect,
  showStarters = false,
  className,
}: QuickReplyChipsProps) {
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
              className="border-primary/25 bg-primary/5 text-primary hover:border-primary/40 hover:bg-primary/10"
              key={starter.key}
              onClick={() =>
                onSelect({ message: label, startJourney: starter.startJourney })
              }
              suggestion={label}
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
    <Suggestions
      aria-label="Quick replies"
      className={cn("px-4 pb-2", className)}
    >
      {chips.map((chip) => (
        <Suggestion
          className="border-primary/25 bg-primary/5 text-primary hover:border-primary/40 hover:bg-primary/10"
          key={`${chip.field}:${chip.value}`}
          onClick={() =>
            onSelect({
              message: chip.label,
              field: chip.field,
              value: chip.value,
            })
          }
          suggestion={chip.label}
        />
      ))}
    </Suggestions>
  );
}
