/**
 * Product Discovery subagent.
 *
 * Handles product search, browsing, recommendations, and shopping journeys
 * (gift, cake, flower). This is also the default/fallback agent for general
 * conversation and ambiguous requests.
 *
 * Skills: all core + behavioral + journey skills.
 * Tools:  kapruka_search_products, kapruka_get_product.
 */

import { stepCountIs, streamText } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { buildAgentSystemPrompt } from "@/lib/ai/system-prompt";
import { logger } from "@/lib/logger";
import type { SubAgentContext } from "./types";

const SCOPE = "agent/product-discovery";

/**
 * Skills included in the Product Discovery agent's system prompt.
 *
 * Covers identity, personality, tool usage, language, tone, scope,
 * all behavioral skills, all journey skills, and behavioral examples.
 */
const SKILL_IDS = [
  // Core (always needed)
  "core-identity",
  // NOTE: core-tools is intentionally included here because product discovery
  // has all MCP search/detail tools plus the full date/params guidance.
  "core-tools",
  "core-language-policy",
  "core-tone-policy",
  "core-scope-boundaries",

  // Behavioral
  "behavioral-hidden-decision",
  "behavioral-decision-leadership",
  "behavioral-emotional-intelligence",
  "behavioral-recommendation",
  "behavioral-conversation-memory",

  // Journeys
  "journey-advisor",
  "journey-gift",
  "journey-cake",
  "journey-flower",

  // Examples (early conversation)
  "examples-behavioral",
];

/**
 * Run the Product Discovery subagent.
 *
 * Returns a `streamText` result whose stream the supervisor pipes back to
 * the client via `toUIMessageStreamResponse()`.
 */
export function runProductDiscovery(ctx: SubAgentContext) {
  logger.info(SCOPE, "Running product discovery agent", {
    sessionId: ctx.sessionId,
    conversationId: ctx.conversationId,
    toolCount: Object.keys(ctx.tools).length,
    skillCount: SKILL_IDS.length,
  });

  const system = buildAgentSystemPrompt(SKILL_IDS, ctx.shoppingState, {
    savedProfile: ctx.savedProfile,
    convProductCache: ctx.convProductCache,
    userProductCache: ctx.userProductCache,
    latestUserMessage: ctx.latestUserMessage,
    messageCount: ctx.messageCount,
  });

  return streamText({
    model: getGenieModel(),
    system,
    messages: ctx.messages,
    tools: ctx.tools,
    stopWhen: stepCountIs(8),
  });
}
