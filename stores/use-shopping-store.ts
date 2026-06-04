"use client";

import { nanoid } from "nanoid";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  JourneyState,
  JourneyType,
  Language,
} from "@/lib/types/shopping";

const emptyJourney: JourneyState = {
  type: null,
  step: 0,
  fields: {},
  missingFields: [],
};

interface ShoppingStoreState {
  /** Stable per-browser session id, also used as the Vercel KV key. */
  sessionId: string;
  language: Language;
  journey: JourneyState;
  recipient?: string;
  budget?: number;
  deliveryCity?: string;
  deliveryDate?: string;

  setLanguage: (language: Language) => void;
  startJourney: (type: JourneyType) => void;
  setJourneyField: (key: string, value: string | number) => void;
  setJourney: (journey: Partial<JourneyState>) => void;
  resetJourney: () => void;
  setShoppingField: (
    field: Partial<
      Pick<
        ShoppingStoreState,
        "recipient" | "budget" | "deliveryCity" | "deliveryDate"
      >
    >
  ) => void;
}

export const useShoppingStore = create<ShoppingStoreState>()(
  persist(
    (set) => ({
      sessionId: nanoid(),
      language: "english",
      journey: emptyJourney,

      setLanguage: (language) => set({ language }),

      startJourney: (type) =>
        set({ journey: { ...emptyJourney, type, step: 1 } }),

      setJourneyField: (key, value) =>
        set((state) => ({
          journey: {
            ...state.journey,
            fields: { ...state.journey.fields, [key]: value },
          },
        })),

      setJourney: (journey) =>
        set((state) => ({ journey: { ...state.journey, ...journey } })),

      resetJourney: () => set({ journey: emptyJourney }),

      setShoppingField: (field) => set(field),
    }),
    {
      name: "kapruka-genie-shopping",
    }
  )
);
