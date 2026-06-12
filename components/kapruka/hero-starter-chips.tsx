"use client";

import type { ResolvedJourneyType } from "@/lib/journeys/journey-engine";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";

export interface HeroStarterSelection {
  message: string;
  startJourney?: ResolvedJourneyType;
}

type HeroChip = {
  label: string;
  message: string;
  startJourney?: ResolvedJourneyType;
};

/** Rotating sets of five starter chips — same slots, fresh suggestions over time. */
const HERO_CHIP_SETS: HeroChip[][] = [
  [
    { label: "Order a cake", message: "Show me birthday cakes" },
    { label: "Send flowers", message: "Show me flower bouquets" },
    { label: "Find a gift", message: "I need a gift", startJourney: "gift" },
    { label: "Track my order", message: "Track my order" },
    { label: "Grocery delivery", message: "I need groceries delivered" },
  ],
  [
    { label: "Birthday surprise", message: "I need a birthday gift — help me pick" },
    { label: "Say sorry with flowers", message: "I want to send apology flowers" },
    { label: "Gift for amma", message: "I need a gift for my mother", startJourney: "gift" },
    { label: "Last-minute gift", message: "I need a gift delivered soon" },
    { label: "Romantic bouquet", message: "Show me romantic flower bouquets" },
  ],
];

const ROTATE_MIN_MS = 10_000;
const ROTATE_MAX_MS = 20_000;

function randomRotateDelay(): number {
  return ROTATE_MIN_MS + Math.random() * (ROTATE_MAX_MS - ROTATE_MIN_MS);
}

type HeroStarterChipsProps = {
  onSelect: (selection: HeroStarterSelection) => void;
  className?: string;
};

export function HeroStarterChips({ onSelect, className }: HeroStarterChipsProps) {
  const [setIndex, setSetIndex] = useState(0);

  const advanceSet = useCallback(() => {
    setSetIndex((current) => (current + 1) % HERO_CHIP_SETS.length);
  }, []);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleNext = () => {
      timeoutId = setTimeout(() => {
        advanceSet();
        scheduleNext();
      }, randomRotateDelay());
    };

    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, [advanceSet]);

  const chips = HERO_CHIP_SETS[setIndex] ?? HERO_CHIP_SETS[0];

  return (
    <div aria-label="Suggested ways to start" aria-live="polite" className={cn("flex w-full max-w-md flex-wrap justify-center gap-2 px-4", className)} role="group">
      <AnimatePresence mode="popLayout">
        {chips.map((chip, index) => (
          <motion.button
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            className="kapruka-chip rounded-full px-4 py-2 text-sm whitespace-nowrap"
            exit={{ opacity: 0, y: -8, scale: 0.92, filter: "blur(4px)" }}
            initial={{ opacity: 0, y: 10, scale: 0.92, filter: "blur(4px)" }}
            key={`${setIndex}-${chip.label}`}
            layout
            onClick={() =>
              onSelect({
                message: chip.message,
                startJourney: chip.startJourney,
              })
            }
            transition={{
              duration: 0.38,
              delay: index * 0.045,
              ease: [0.22, 1, 0.36, 1],
            }}
            type="button"
          >
            {chip.label}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
