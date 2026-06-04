"use client";

import {
  defaultShoppingState,
  type JourneyState,
  type Language,
  type ShoppingState,
} from "@/lib/types/shopping";
import { create } from "zustand";

interface ShoppingStore extends ShoppingState {
  setLanguage: (language: Language) => void;
  setJourney: (journey: JourneyState | null) => void;
  updateJourneyFields: (fields: Record<string, string | number>) => void;
  setSessionId: (sessionId: string) => void;
  mergeState: (partial: Partial<ShoppingState>) => void;
  getShoppingState: () => ShoppingState;
  reset: () => void;
}

export const useShoppingStore = create<ShoppingStore>((set, get) => ({
  ...defaultShoppingState(),
  setLanguage: (language) => set({ language }),
  setJourney: (journey) => set({ journey }),
  updateJourneyFields: (fields) =>
    set((state) => ({
      journey: state.journey
        ? {
            ...state.journey,
            fields: { ...state.journey.fields, ...fields },
            missingFields: state.journey.missingFields.filter(
              (f) => !(f in fields)
            ),
          }
        : null,
    })),
  setSessionId: (sessionId) => set({ sessionId }),
  mergeState: (partial) => set((state) => ({ ...state, ...partial })),
  getShoppingState: () => {
    const { language, journey, recipient, budget, deliveryQuote, sessionId } =
      get();
    return { language, journey, recipient, budget, deliveryQuote, sessionId };
  },
  reset: () => set(defaultShoppingState()),
}));
