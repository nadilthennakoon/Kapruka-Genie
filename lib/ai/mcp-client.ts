import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { logger } from "@/lib/logger";

const SCOPE = "mcp-client";

/**
 * Creates an MCP client connected to the Kapruka MCP server over HTTP.
 *
 * Docs: https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools
 *
 * The caller is responsible for closing the client (we do this in the
 * `streamText` `onFinish` callback in `app/api/chat/route.ts`).
 */
export async function createKaprukaMCPClient(): Promise<MCPClient> {
  const url = process.env.KAPRUKA_MCP_URL;
  if (!url) {
    logger.error(SCOPE, "KAPRUKA_MCP_URL is not configured");
    throw new Error(
      "KAPRUKA_MCP_URL is not set. See .env.example / docs/vertex-ai.md."
    );
  }

  try {
    return await createMCPClient({
      transport: { type: "http", url },
      clientName: "kapruka-genie",
    });
  } catch (error) {
    logger.error(SCOPE, "Failed to connect to Kapruka MCP server", { error });
    throw error;
  }
}

/**
 * Convenience helper: open a client and load the Kapruka tool set.
 * Returns both so the route can close the client when streaming finishes.
 *
 * We use *schema discovery* (no `schemas` argument): the AI SDK adopts the
 * server's advertised input schemas verbatim. This is essential because every
 * Kapruka tool wraps its arguments in a top-level `params` object — a shape a
 * hand-written override previously got wrong, causing the server to reject
 * calls with `Field required ... params`. The server only exposes 7 tools, so
 * loading all of them is cheap.
 */
export async function loadKaprukaTools() {
  const mcpClient = await createKaprukaMCPClient();
  try {
    const tools = await mcpClient.tools();
    return { mcpClient, tools };
  } catch (error) {
    logger.error(SCOPE, "Failed to load Kapruka MCP tools", { error });
    throw error;
  }
}
