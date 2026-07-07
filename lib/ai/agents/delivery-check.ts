/**
 * Delivery Check subagent.
 *
 * Handles delivery validation: checking if delivery to a given city/date is
 * available, listing delivery cities, and relaying perishable warnings.
 *
 * Skills: core identity + language + tone + delivery validation.
 * Tools:  kapruka_check_delivery, kapruka_list_delivery_cities.
 */

import { stepCountIs, streamText } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { buildAgentSystemPrompt } from "@/lib/ai/system-prompt";
import { logger } from "@/lib/logger";
import type { SubAgentContext } from "./types";

const SCOPE = "agent/delivery-check";

/**
 * Skills included in the Delivery Check agent's system prompt.
 *
 * Intentionally excludes `core-tools` — that skill describes all 6 MCP tools,
 * but this agent only has kapruka_check_delivery + kapruka_list_delivery_cities.
 * A precise tool preamble is prepended instead.
 */
const SKILL_IDS = [
  "core-identity",
  "core-language-policy",
  "core-tone-policy",
  "flow-delivery",
];

/**
 * Accurate tool description for this agent's specific tool subset.
 * Prepended to the system prompt to replace the generic core-tools skill.
 */
const TOOL_PREAMBLE = `# Tools available to you
You have exactly these tools — do NOT attempt to call any others:
- kapruka_check_delivery — validate delivery (city, date, perishables) BEFORE ordering.
- kapruka_list_delivery_cities — list/validate delivery destinations.

IMPORTANT — tool call shape: every tool takes a single top-level "params" object.
Always set "response_format": "json" inside params.

# Dates and calendar (CRITICAL)
- You do NOT have a built-in calendar. The **Today's date** block below is authoritative.
- All delivery dates must be today or in the future (YYYY-MM-DD).
- kapruka_check_delivery uses delivery_date at the TOP LEVEL of params:
  { params: { city: "Colombo 03", delivery_date: "YYYY-MM-DD", product_id?: "…", response_format: "json" } }`;

/**
 * Run the Delivery Check subagent.
 *
 * Returns a `streamText` result whose stream the supervisor pipes back to
 * the client via `toUIMessageStreamResponse()`.
 */
export function runDeliveryCheck(ctx: SubAgentContext) {
  logger.info(SCOPE, "Running delivery check agent", {
    sessionId: ctx.sessionId,
    conversationId: ctx.conversationId,
    toolCount: Object.keys(ctx.tools).length,
    skillCount: SKILL_IDS.length,
  });

  const agentSystem = buildAgentSystemPrompt(SKILL_IDS, ctx.shoppingState, {
    savedProfile: ctx.savedProfile,
    convProductCache: ctx.convProductCache,
    userProductCache: ctx.userProductCache,
    latestUserMessage: ctx.latestUserMessage,
    messageCount: ctx.messageCount,
  });

  const system = `${TOOL_PREAMBLE}\n\n${agentSystem}`;

  return streamText({
    model: getGenieModel(),
    system,
    messages: ctx.messages,
    tools: ctx.tools,
    stopWhen: stepCountIs(4),
  });
}
