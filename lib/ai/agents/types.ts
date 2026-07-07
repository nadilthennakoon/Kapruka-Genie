/**
 * Shared types for the subagent architecture.
 *
 * `SubAgentContext` is the standard payload the supervisor builds and passes
 * to each subagent's `run()` function. It contains everything the subagent
 * needs: messages, state, tools, and prompt-building inputs.
 */

import type { ModelMessage, Tool } from "ai";
import type { ProductSearchCache } from "@/lib/cache/product-search-cache";
import type { ShoppingState } from "@/lib/types/shopping";
import type { UserDeliveryProfile } from "@/lib/types/user-profile";

// ---------------------------------------------------------------------------
// Agent identifiers
// ---------------------------------------------------------------------------

export const AGENT_NAMES = [
  "product_discovery",
  "delivery_check",
  "checkout",
  "order_tracking",
] as const;

export type AgentName = (typeof AGENT_NAMES)[number];

// ---------------------------------------------------------------------------
// Context passed from the supervisor to every subagent
// ---------------------------------------------------------------------------

export interface SubAgentContext {
  /** Conversation messages already converted to model format. */
  messages: ModelMessage[];

  /** Current shopping state (journey, cart, language, etc.). */
  shoppingState?: Partial<ShoppingState>;

  /** Signed-in user's saved delivery profile, if any. */
  savedProfile?: UserDeliveryProfile | null;

  /** L1 (conversation-scoped) product search cache. */
  convProductCache?: ProductSearchCache | null;

  /** L2 (user-scoped) product search cache. */
  userProductCache?: ProductSearchCache | null;

  /** The subset of MCP + client-side tools this subagent should use. */
  tools: Record<string, Tool>;

  /** Plain text of the most recent user message. */
  latestUserMessage: string;

  /** Total number of messages in the conversation (all roles). */
  messageCount: number;

  /** Session ID for logging. */
  sessionId?: string;

  /** Conversation ID for logging. */
  conversationId?: string;
}
