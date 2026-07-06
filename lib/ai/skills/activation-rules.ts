/**
 * Reusable activation rule factories.
 *
 * Each factory returns an `ActivationRule` (a pure predicate over
 * `ActivationContext`). Rules are composed with `or()` / `and()` for
 * complex conditions.
 */

import type { JourneyType } from "@/lib/types/shopping";
import type { ActivationContext, ActivationRule } from "./types";

// ---------------------------------------------------------------------------
// Primitive rules
// ---------------------------------------------------------------------------

/** Always active — used by core skills. */
export function alwaysActive(): ActivationRule {
  return () => true;
}

/** Active when `shoppingState.journey.type` matches the given type exactly. */
export function journeyIs(type: NonNullable<JourneyType>): ActivationRule {
  return (ctx: ActivationContext) =>
    ctx.shoppingState?.journey?.type === type;
}

/** Active when the journey type is any non-null value. */
export function anyJourneyActive(): ActivationRule {
  return (ctx: ActivationContext) =>
    ctx.shoppingState?.journey?.type != null;
}

/** Active when the cart has at least one item. */
export function cartHasItems(): ActivationRule {
  return (ctx: ActivationContext) => {
    const cart = ctx.shoppingState?.cart ?? [];
    return cart.length > 0;
  };
}

/**
 * Active when the latest user message contains ANY of the given keywords
 * (case-insensitive, word-boundary aware).
 */
export function messageContains(...keywords: string[]): ActivationRule {
  // Pre-compile patterns once per rule creation
  const patterns = keywords.map(
    (kw) => new RegExp(`\\b${escapeRegex(kw)}\\b`, "i")
  );
  return (ctx: ActivationContext) => {
    const msg = ctx.latestUserMessage ?? "";
    return patterns.some((p) => p.test(msg));
  };
}

/** Active during the first N messages of the conversation. */
export function earlyConversation(maxMessages: number): ActivationRule {
  return (ctx: ActivationContext) =>
    (ctx.messageCount ?? 0) <= maxMessages;
}

// ---------------------------------------------------------------------------
// Combinators
// ---------------------------------------------------------------------------

/** Active when ANY of the given rules match. */
export function or(...rules: ActivationRule[]): ActivationRule {
  return (ctx: ActivationContext) => rules.some((r) => r(ctx));
}

/** Active when ALL of the given rules match. */
export function and(...rules: ActivationRule[]): ActivationRule {
  return (ctx: ActivationContext) => rules.every((r) => r(ctx));
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
