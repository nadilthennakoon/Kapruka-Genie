import { loadKaprukaTools } from "@/lib/ai/mcp-client";
import type { KaprukaToolName } from "@/lib/ai/tool-schemas";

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
  } finally {
    await mcpClient.close();
  }
}
