/**
 * Canonical names of the 7 Kapruka MCP tools.
 *
 * The Kapruka MCP client uses *schema discovery* (`mcpClient.tools()` with no
 * `schemas` override) so the AI SDK adopts the server's advertised input
 * schemas verbatim — including the top-level `params` wrapper every tool
 * requires. We only need the tool *names* here for typing manual callers
 * (`lib/kapruka/mcp-actions.ts`) and the generative-UI renderer
 * (`components/kapruka/message-renderer.tsx`).
 */
export const KAPRUKA_TOOL_NAMES = [
  "kapruka_search_products",
  "kapruka_get_product",
  "kapruka_list_categories",
  "kapruka_list_delivery_cities",
  "kapruka_check_delivery",
  "kapruka_create_order",
  "kapruka_track_order",
] as const;

export type KaprukaToolName = (typeof KAPRUKA_TOOL_NAMES)[number];
