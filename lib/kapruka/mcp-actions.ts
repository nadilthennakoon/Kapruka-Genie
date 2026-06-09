import { loadKaprukaTools } from "@/lib/ai/mcp-client";
import type { KaprukaToolName } from "@/lib/ai/tool-names";
import { logger } from "@/lib/logger";

const SCOPE = "mcp-actions";

/** Best-effort detection of rate-limit signals (HTTP 429 / common messages). */
export function isRateLimitSignal(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as Record<string, unknown>;
  const status = record.status ?? record.statusCode ?? record.code;
  if (status === 429 || status === "429") {
    return true;
  }
  const message =
    typeof record.message === "string" ? record.message.toLowerCase() : "";
  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("too many requests")
  );
}

/**
 * Server-only helper that invokes a single Kapruka MCP tool directly (outside of
 * a `streamText` chat turn) and always releases the MCP transport afterwards.
 *
 * Used by the checkout API routes (`app/api/order`, `app/api/delivery`) so the
 * structured checkout stepper can validate delivery and create orders without
 * re-streaming a chat response. The raw `CallToolResult` is returned unchanged
 * and must be normalized by `lib/kapruka/parsers.ts` before reaching the UI.
 */
export async function callKaprukaTool(
  name: KaprukaToolName,
  args: Record<string, unknown>
): Promise<unknown> {
  const { mcpClient, tools } = await loadKaprukaTools();
  try {
    const tool = tools[name];
    if (!tool) {
      logger.error(SCOPE, "Unknown Kapruka tool requested", { tool: name });
      throw new Error(`Unknown Kapruka tool: ${name}`);
    }
    const execute = tool.execute as unknown as (
      input: unknown,
      options: { toolCallId: string; messages: never[] }
    ) => PromiseLike<unknown>;
    return await execute(args, {
      toolCallId: `manual-${name}`,
      messages: [],
    });
  } catch (error) {
    if (isRateLimitSignal(error)) {
      logger.warn(SCOPE, "MCP tool call rate-limited", { tool: name, error });
    } else {
      logger.error(SCOPE, "MCP tool call failed", { tool: name, error });
    }
    throw error;
  } finally {
    try {
      await mcpClient.close();
    } catch (closeError) {
      logger.error(SCOPE, "Failed to close MCP client", {
        tool: name,
        error: closeError,
      });
    }
  }
}
