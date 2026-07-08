import { buildPromptProductLines } from "@/lib/cache/product-search-cache";
import type { ProductSearchCache } from "@/lib/cache/product-search-cache";
import {
  describeContextDate,
  getContextDate,
  type ContextDate,
} from "@/lib/datetime/context-date";
import type { ShoppingState } from "@/lib/types/shopping";
import type { UserDeliveryProfile } from "@/lib/types/user-profile";
import {
  activateSkills,
  composeSkillPrompt,
  selectSkillsById,
} from "./skills";
import type { ActivationContext } from "./skills/types";

/**
 * System prompt builder for the Kapruka Genie.
 *
 * Uses the modular skills system to compose only the relevant prompt sections
 * for each request, reducing token usage by ~35-45% compared to the previous
 * monolithic BASE_PROMPT.
 *
 * Dynamic blocks (date, shopping state, profile, cache) are appended after
 * skill composition — this logic is unchanged from the original.
 */

function describeShoppingState(state?: Partial<ShoppingState>): string {
  if (!state) {
    return "No shopping context yet — this looks like the start of the session.";
  }

  const lines: string[] = [];
  if (state.language) {
    lines.push(`- Session language: ${state.language} (MANDATORY — write your entire reply in this language)`);
  }
  if (state.journey?.type) {
    const { type, step, fields, missingFields } = state.journey;
    lines.push(`- Active journey: ${type} (step ${step})`);
    const known = Object.entries(fields ?? {});
    if (known.length > 0) {
      lines.push(
        `  - Known fields: ${known
          .map(([k, v]) => `${k}=${v}`)
          .join(", ")}`
      );
    }
    if (missingFields?.length) {
      lines.push(`  - Still missing: ${missingFields.join(", ")}`);
    }
  }
  if (state.recipient) {
    lines.push(`- Recipient: ${state.recipient}`);
  }
  if (typeof state.budget === "number") {
    lines.push(`- Budget: Rs. ${state.budget}`);
  }
  if (state.deliveryCity) {
    lines.push(`- Delivery city: ${state.deliveryCity}`);
  }
  if (state.deliveryDate) {
    lines.push(`- Delivery date: ${state.deliveryDate}`);
  }
  const cart = state.cart ?? [];
  const cartCount = cart.reduce((n, i) => n + i.quantity, 0);
  lines.push(`- Cart: ${cartCount} item(s)`);
  if (cart.length > 0) {
    for (const item of cart) {
      const name = item.product?.name ?? "unknown product";
      lines.push(`  - ${item.productId} — ${name} (qty ${item.quantity})`);
    }
    lines.push(
      "  (These items are ALREADY in the cart — do NOT call add_to_cart for them again.)"
    );
  }

  return lines.length > 0
    ? lines.join("\n")
    : "No shopping context yet — this looks like the start of the session.";
}

function describeSavedProfile(profile?: UserDeliveryProfile | null): string {
  if (!profile) {
    return "";
  }

  return `# Saved delivery profile (signed-in customer)
- Name: ${profile.name}
- Phone: ${profile.phone}
- Address: ${profile.address}
- City: ${profile.city}
Use at checkout for self-purchases (see Checkout rules).`;
}

function describeCachedProducts(
  convCache?: ProductSearchCache | null,
  userCache?: ProductSearchCache | null,
  now?: Date
): string {
  const conv = convCache ?? { entries: [], byProductId: {} };
  const { conversation, userRecent } = buildPromptProductLines(
    conv,
    userCache ?? null,
    now
  );

  const blocks: string[] = [];

  if (conversation.length > 0) {
    blocks.push(
      `# Products already loaded this conversation
${conversation.join("\n")}
Use this list to answer factual questions (price, availability, description) WITHOUT calling kapruka_search_products.
HOWEVER — if the customer wants to SEE, BROWSE, or BUY products (e.g. "show me", "what are my options", "add to cart"), you MUST call kapruka_search_products so the UI can render product cards. Do not just describe products from memory when the customer expects a visual grid.`
    );
  }

  if (userRecent.length > 0) {
    blocks.push(
      `# Products from your recent Kapruka searches (other chats)
${userRecent.join("\n")}
These may be slightly outdated. Use them only to answer quick factual questions.
If the customer wants to SEE or BROWSE products, always call kapruka_search_products — do not rely on this list to substitute for a visible product grid.`
    );
  }

  return blocks.join("\n\n");
}

export interface SystemPromptOptions {
  now?: Date;
  savedProfile?: UserDeliveryProfile | null;
  convProductCache?: ProductSearchCache | null;
  userProductCache?: ProductSearchCache | null;
  /** Plain text of the most recent user message (enables keyword-triggered skills). */
  latestUserMessage?: string;
  /** Total message count in the conversation (enables phase-aware skills). */
  messageCount?: number;
}

/**
 * Build the full system prompt using the modular skills system.
 *
 * Skills are activated based on the ShoppingState, latest user message, and
 * conversation phase. Dynamic blocks (date, state, profile, cache) are
 * appended after skill composition.
 */
export function buildSystemPrompt(
  state?: Partial<ShoppingState>,
  options?: SystemPromptOptions
): string {
  const now = options?.now ?? new Date();
  const today: ContextDate = getContextDate(now);

  // Build the activation context for the skills engine
  const activationCtx: ActivationContext = {
    shoppingState: state,
    latestUserMessage: options?.latestUserMessage,
    messageCount: options?.messageCount,
  };

  // Activate relevant skills and compose the prompt
  const activeSkills = activateSkills(activationCtx);
  const skillPrompt = composeSkillPrompt(activeSkills, activationCtx);

  // Build dynamic blocks (unchanged from original)
  const profileBlock = describeSavedProfile(options?.savedProfile);
  const cacheBlock = describeCachedProducts(
    options?.convProductCache,
    options?.userProductCache,
    now
  );

  const dynamicBlocks = [
    `# Today's date
${describeContextDate(today)}`,
    `# Current shopping state
${describeShoppingState(state)}`,
    profileBlock,
    cacheBlock,
  ].filter(Boolean);

  return `${skillPrompt}

${dynamicBlocks.join("\n\n")}`;
}

// ---------------------------------------------------------------------------
// Agent-scoped prompt builder (subagent architecture)
// ---------------------------------------------------------------------------

/**
 * Build a system prompt for a specific subagent, including only the skills
 * whose IDs are listed in `skillIds`.
 *
 * Unlike `buildSystemPrompt` which runs the full activation engine, this
 * function picks skills by explicit ID — each subagent knows exactly which
 * skills it needs. Dynamic blocks (date, state, profile, cache) are still
 * appended.
 */
export function buildAgentSystemPrompt(
  skillIds: string[],
  state?: Partial<ShoppingState>,
  options?: SystemPromptOptions
): string {
  const now = options?.now ?? new Date();
  const today: ContextDate = getContextDate(now);

  const activationCtx: ActivationContext = {
    shoppingState: state,
    latestUserMessage: options?.latestUserMessage,
    messageCount: options?.messageCount,
  };

  // Select only the requested skills by ID
  const selectedSkills = selectSkillsById(skillIds, activationCtx);
  const skillPrompt = composeSkillPrompt(selectedSkills, activationCtx);

  // Build dynamic blocks (same as buildSystemPrompt)
  const profileBlock = describeSavedProfile(options?.savedProfile);
  const cacheBlock = describeCachedProducts(
    options?.convProductCache,
    options?.userProductCache,
    now
  );

  const dynamicBlocks = [
    `# Today's date
${describeContextDate(today)}`,
    `# Current shopping state
${describeShoppingState(state)}`,
    profileBlock,
    cacheBlock,
  ].filter(Boolean);

  return `${skillPrompt}

${dynamicBlocks.join("\n\n")}`;
}

/**
 * Get the list of active skill IDs for the given context (for logging).
 */
export { getActiveSkillIds } from "./skills";
