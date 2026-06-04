import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { kaprukaToolSchemas } from "@/lib/ai/tool-schemas";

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
    throw new Error(
      "KAPRUKA_MCP_URL is not set. See .env.example / docs/vertex-ai.md."
    );
  }

  return createMCPClient({
    transport: { type: "http", url },
    clientName: "kapruka-genie",
  });
}

/**
 * Convenience helper: open a client and load the typed Kapruka tool set.
 * Returns both so the route can close the client when streaming finishes.
 */
export async function loadKaprukaTools() {
  const mcpClient = await createKaprukaMCPClient();
  const tools = await mcpClient.tools({ schemas: kaprukaToolSchemas });
  return { mcpClient, tools };
}
