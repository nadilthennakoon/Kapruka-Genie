export type HeroCopy = {
  title: string;
  subtitle: string;
};

export const HERO_COPY_VARIANTS: HeroCopy[] = [
  {
    title: "What's the occasion? I've got you.",
    subtitle:
      "Cakes, flowers, gifts & more delivered anywhere in Sri Lanka. Just tell me the story.",
  },
  {
    title: "Need a gift? Start with the story.",
    subtitle:
      "Birthday, sorry, love, last minute panic. I'll pick something that actually fits.",
  },
  {
    title: "Your Kapruka shopping friend",
    subtitle:
      "Say who it's for and when you need it. I'll handle the rest. Search, cart, delivery.",
  },
];

/** Deterministic variant pick — stable for SSR/hydration, varies per session key. */
export function heroCopyFromSessionKey(sessionKey: string): HeroCopy {
  let hash = 0;
  for (let i = 0; i < sessionKey.length; i++) {
    hash = (hash * 31 + sessionKey.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % HERO_COPY_VARIANTS.length;
  return HERO_COPY_VARIANTS[index] ?? HERO_COPY_VARIANTS[0];
}
