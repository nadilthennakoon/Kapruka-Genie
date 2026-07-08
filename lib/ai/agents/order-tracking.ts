/**
 * Order Tracking subagent.
 *
 * Handles order status lookups and tracking timeline presentation.
 * The most focused subagent — only needs the tracking tool and minimal
 * prompt context.
 *
 * Skills: core identity + language + tone + order tracking.
 * Tools:  kapruka_track_order.
 */

import { stepCountIs, streamText } from "ai";
import { getGenieModel } from "@/lib/ai/model";
import { buildAgentSystemPrompt } from "@/lib/ai/system-prompt";
import { logger } from "@/lib/logger";
import type { SubAgentContext } from "./types";

const SCOPE = "agent/order-tracking";

/**
 * Skills included in the Order Tracking agent's system prompt.
 *
 * Intentionally excludes `core-tools` — only kapruka_track_order is available.
 * A precise tool preamble is prepended instead.
 */
const SKILL_IDS = [
  "core-identity",
  "core-language-policy",
  "core-tone-policy",
  "flow-order-tracking",
];

/**
 * Accurate tool description for this agent's specific tool subset.
 * Prepended to the system prompt to replace the generic core-tools skill.
 */
const TOOL_PREAMBLE = `# Tools available to you
You have exactly this tool — do NOT attempt to call any others:
- kapruka_track_order — look up an existing order's status by order number.

IMPORTANT — tool call shape: the tool takes a single top-level "params" object.
Always set "response_format": "json" inside params:
  { params: { order_number: "…", response_format: "json" } }`;

/**
 * Run the Order Tracking subagent.
 *
 * Returns a `streamText` result whose stream the supervisor pipes back to
 * the client via `toUIMessageStreamResponse()`.
 */
export function runOrderTracking(ctx: SubAgentContext) {
  logger.info(SCOPE, "Running order tracking agent", {
    sessionId: ctx.sessionId,
    conversationId: ctx.conversationId,
    toolCount: Object.keys(ctx.tools).length,
    skillCount: SKILL_IDS.length,
  });

  const agentSystem = buildAgentSystemPrompt(SKILL_IDS, ctx.shoppingState, {
    savedProfile: ctx.savedProfile,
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
