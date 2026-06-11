import type { Tool } from "ai";
import {
  addSearchResultToCache,
  copyEntryToCache,
  findCacheEntry,
  findPartialCacheEntry,
  L1_MAX_ENTRIES,
  L2_MAX_ENTRIES,
  type ProductSearchCache,
} from "@/lib/cache/product-search-cache";
import { isToolError, parseOrderResult } from "@/lib/kapruka/parsers";
import { isRateLimitSignal } from "@/lib/kapruka/mcp-actions";
import { trySaveProfileFromOrder } from "@/lib/profile/save-from-order";
import { logger } from "@/lib/logger";

const SCOPE = "cached-mcp-tools";

export interface ProductCacheState {
  convKey: string;
  userId?: string;
  l1: ProductSearchCache;
  l2: ProductSearchCache | null;
  l1Dirty: boolean;
  l2Dirty: boolean;
}

type ToolExecute = (
  input: unknown,
  options: { toolCallId: string; messages: unknown[] }
) => PromiseLike<unknown>;

function wrapExecute(
  tool: Tool,
  execute: ToolExecute
): Tool {
  return { ...tool, execute };
}

function extractCreateOrderDetails(input: unknown): {
  name: string;
  phone: string;
  address: string;
  city: string;
  senderName?: string;
} | null {
  if (!input || typeof input !== "object") {
    return null;
  }

  const root = input as Record<string, unknown>;
  const params =
    root.params && typeof root.params === "object"
      ? (root.params as Record<string, unknown>)
      : root;

  const recipient =
    params.recipient && typeof params.recipient === "object"
      ? (params.recipient as Record<string, unknown>)
      : null;
  const delivery =
    params.delivery && typeof params.delivery === "object"
      ? (params.delivery as Record<string, unknown>)
      : null;
  const sender =
    params.sender && typeof params.sender === "object"
      ? (params.sender as Record<string, unknown>)
      : null;

  const name = typeof recipient?.name === "string" ? recipient.name : "";
  const phone = typeof recipient?.phone === "string" ? recipient.phone : "";
  const address =
    typeof delivery?.address === "string" ? delivery.address : "";
  const city = typeof delivery?.city === "string" ? delivery.city : "";
  const senderName =
    typeof sender?.name === "string" ? sender.name : undefined;

  if (!name || !phone || !address || !city) {
    return null;
  }

  return { name, phone, address, city, senderName };
}

/**
 * Wrap Kapruka MCP tools with tiered product search caching and profile
 * auto-save on successful chat-originated orders.
 */
export function wrapKaprukaToolsWithCache(
  tools: Record<string, Tool>,
  cacheState: ProductCacheState
): Record<string, Tool> {
  const wrapped = { ...tools };

  const searchTool = tools.kapruka_search_products;
  if (searchTool?.execute) {
    const originalExecute = searchTool.execute.bind(searchTool) as ToolExecute;

    wrapped.kapruka_search_products = wrapExecute(
      searchTool,
      async (input, options) => {
        const l1Hit = findCacheEntry(cacheState.l1, input);
        if (l1Hit) {
          logger.info(SCOPE, "L1 search cache hit", {
            query: l1Hit.query,
            convKey: cacheState.convKey,
          });
          return l1Hit.rawOutput;
        }

        if (cacheState.l2) {
          const l2Hit = findCacheEntry(cacheState.l2, input);
          if (l2Hit) {
            logger.info(SCOPE, "L2 search cache hit", {
              query: l2Hit.query,
              userId: cacheState.userId,
            });
            cacheState.l1 = copyEntryToCache(
              cacheState.l1,
              l2Hit,
              L1_MAX_ENTRIES
            );
            cacheState.l1Dirty = true;
            return l2Hit.rawOutput;
          }
        }

        try {
          const output = await originalExecute(input, options);
          cacheState.l1 = addSearchResultToCache(
            cacheState.l1,
            input,
            output,
            L1_MAX_ENTRIES
          );
          cacheState.l1Dirty = true;

          if (cacheState.l2 && cacheState.userId) {
            const entry = findCacheEntry(cacheState.l1, input);
            if (entry) {
              cacheState.l2 = copyEntryToCache(
                cacheState.l2,
                entry,
                L2_MAX_ENTRIES
              );
              cacheState.l2Dirty = true;
            }
          }

          return output;
        } catch (error) {
          if (!isRateLimitSignal(error)) {
            throw error;
          }

          logger.warn(SCOPE, "Search rate-limited; trying stale cache", {
            convKey: cacheState.convKey,
            userId: cacheState.userId,
          });

          const stale =
            findPartialCacheEntry(cacheState.l1, input) ??
            (cacheState.l2
              ? findPartialCacheEntry(cacheState.l2, input)
              : undefined);

          if (stale) {
            return stale.rawOutput;
          }

          throw error;
        }
      }
    );
  }

  const orderTool = tools.kapruka_create_order;
  if (orderTool?.execute && cacheState.userId) {
    const originalExecute = orderTool.execute.bind(orderTool) as ToolExecute;
    const userId = cacheState.userId;

    wrapped.kapruka_create_order = wrapExecute(
      orderTool,
      async (input, options) => {
        const output = await originalExecute(input, options);

        if (!isToolError(output)) {
          const order = parseOrderResult(output, "kapruka_create_order");
          const details = extractCreateOrderDetails(input);
          if (order && (order.orderNumber || order.paymentUrl) && details) {
            await trySaveProfileFromOrder(
              userId,
              {
                name: details.name,
                phone: details.phone,
                address: details.address,
                city: details.city,
              },
              { senderName: details.senderName }
            );
          }
        }

        return output;
      }
    );
  }

  return wrapped;
}
