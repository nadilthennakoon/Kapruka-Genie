import { z } from "zod";

/**
 * Explicit Zod input schemas for the 7 Kapruka MCP tools.
 *
 * Passing these to `mcpClient.tools({ schemas })` gives us:
 *  - type safety for tool inputs,
 *  - focused tool loading (only these 7 tools are exposed to the model),
 *  - a stable contract even if the MCP server's advertised schema drifts.
 *
 * Shape required by `@ai-sdk/mcp`: `Record<string, { inputSchema, outputSchema? }>`.
 * We intentionally omit `outputSchema` so raw tool output flows through and is
 * normalized by `lib/kapruka/parsers.ts` before reaching the UI.
 */
export const kaprukaToolSchemas = {
  kapruka_search_products: {
    inputSchema: z.object({
      query: z.string().describe("Free-text product search query"),
      category: z
        .string()
        .optional()
        .describe("Optional category slug or name to narrow the search"),
      minPrice: z.number().optional().describe("Minimum price in LKR"),
      maxPrice: z.number().optional().describe("Maximum price in LKR"),
      limit: z
        .number()
        .int()
        .optional()
        .describe("Max number of products to return (UI shows at most 5)"),
    }),
  },
  kapruka_get_product: {
    inputSchema: z.object({
      productId: z.string().describe("The Kapruka product id"),
    }),
  },
  kapruka_list_categories: {
    inputSchema: z.object({
      parent: z
        .string()
        .optional()
        .describe("Optional parent category to list sub-categories for"),
    }),
  },
  kapruka_list_delivery_cities: {
    inputSchema: z.object({
      query: z
        .string()
        .optional()
        .describe("Optional prefix/substring to filter delivery cities"),
    }),
  },
  kapruka_check_delivery: {
    inputSchema: z.object({
      city: z.string().describe("Destination delivery city in Sri Lanka"),
      date: z
        .string()
        .optional()
        .describe("Desired delivery date (ISO 8601, e.g. 2026-06-10)"),
      productId: z
        .string()
        .optional()
        .describe("Product to validate delivery for (esp. perishable items)"),
    }),
  },
  kapruka_create_order: {
    inputSchema: z.object({
      items: z
        .array(
          z.object({
            productId: z.string(),
            quantity: z.number().int().positive(),
          })
        )
        .describe("Line items to order"),
      deliveryCity: z.string().describe("Delivery city"),
      deliveryDate: z.string().describe("Delivery date (ISO 8601)"),
      recipientName: z.string().describe("Recipient full name"),
      recipientPhone: z.string().describe("Recipient phone number"),
      recipientAddress: z.string().describe("Recipient delivery address"),
      senderName: z.string().optional().describe("Sender / gifter name"),
      giftMessage: z.string().optional().describe("Optional gift message"),
    }),
  },
  kapruka_track_order: {
    inputSchema: z.object({
      orderNumber: z
        .string()
        .describe("The Kapruka order number, e.g. KP123456"),
    }),
  },
} as const;

export type KaprukaToolName = keyof typeof kaprukaToolSchemas;
