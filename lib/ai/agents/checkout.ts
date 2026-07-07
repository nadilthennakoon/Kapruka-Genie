/**
 * Checkout subagent.
 *
 * Handles cart management, checkout flow, order placement, and profile
 * usage at checkout. Works with kapruka_create_order for placing orders
 * and the client-side add_to_cart tool for cart management.
 *
 * Skills: core identity + language + tone + checkout + delivery validation.
 * Tools:  kapruka_create_order, add_to_cart (client-side).
 */

import { stepCountIs, streamText } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { buildAgentSystemPrompt } from "@/lib/ai/system-prompt";
import { logger } from "@/lib/logger";
import type { SubAgentContext } from "./types";

const SCOPE = "agent/checkout";

/**
 * Skills included in the Checkout agent's system prompt.
 *
 * Intentionally excludes `core-tools` — that skill describes all 6 MCP tools
 * and add_to_cart, but this agent only has kapruka_create_order + add_to_cart.
 * Instead, a precise tool preamble is prepended to avoid confusing the model.
 */
const SKILL_IDS = [
  "core-identity",
  "core-language-policy",
  "core-tone-policy",
  "flow-checkout",
  "flow-delivery",
];

/**
 * Accurate tool description for this agent's specific tool subset.
 * This is prepended to the system prompt to replace the generic core-tools skill.
 */
const TOOL_PREAMBLE = `# Tools available to you
You have exactly these tools — do NOT attempt to call any others:
- add_to_cart — add a product to the customer's live shopping cart (runs in the
  browser). Provide product_id, name, price, currency (and image_url/quantity if
  known). The current cart contents are listed in the shopping state below.
- kapruka_list_delivery_cities — list available delivery destinations.
- kapruka_check_delivery — validate delivery (city, date, perishables) BEFORE ordering.
- kapruka_create_order — create an order (ONLY after delivery is validated with check_delivery).

IMPORTANT — tool call shape: every MCP tool takes a single top-level "params" object.
Always set "response_format": "json" inside params on every MCP tool call.

# Dates and calendar (CRITICAL)
- You do NOT have a built-in calendar. The **Today's date** block below is authoritative.
- All delivery dates must be today or in the future (YYYY-MM-DD).
- kapruka_check_delivery uses delivery_date at the TOP LEVEL of params:
  { params: { city: "Colombo 03", delivery_date: "YYYY-MM-DD", product_id?: "…", response_format: "json" } }
- kapruka_create_order uses date INSIDE the delivery object (NOT delivery_date):
  { params: { cart: [{ product_id, quantity }], recipient: { name, phone }, delivery: { address, city, date: "YYYY-MM-DD" }, sender: { name }, response_format: "json" } }
- Re-use the SAME date string you validated with check_delivery when calling create_order.`;

/**
 * Run the Checkout subagent.
 *
 * Returns a `streamText` result whose stream the supervisor pipes back to
 * the client via `toUIMessageStreamResponse()`.
 */
export function runCheckout(ctx: SubAgentContext) {
  logger.info(SCOPE, "Running checkout agent", {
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

  // Prepend the accurate tool preamble before the skill-composed prompt.
  const system = `${TOOL_PREAMBLE}\n\n${agentSystem}`;

  return streamText({
    model: getGenieModel(),
    system,
    messages: ctx.messages,
    tools: ctx.tools,
    stopWhen: stepCountIs(8),
  });
}
