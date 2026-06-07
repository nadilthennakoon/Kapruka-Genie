"use client";

import type { ResolvedJourneyType } from "@/lib/journeys/journey-engine";
import { cn } from "@/lib/utils";

export interface HeroStarterSelection {
  message: string;
  startJourney?: ResolvedJourneyType;
}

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

type HeroStarterChipsProps = {
  onSelect: (selection: HeroStarterSelection) => void;
  className?: string;
};

export function HeroStarterChips({ onSelect, className }: HeroStarterChipsProps) {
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
