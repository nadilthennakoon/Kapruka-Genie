import { logger, truncate } from "@/lib/logger";
import type {
  DeliveryQuote,
  OrderResult,
  OrderTimeline,
  OrderTimelineStep,
  Product,
} from "@/lib/types/shopping";

const SCOPE = "parsers";

/**
 * Log a parser fallback/failure with the originating tool and a truncated
 * snippet of the raw input, so malformed MCP responses are recognizable in logs
 * without dumping large/sensitive payloads.
 */
function logParseFallback(parser: string, output: unknown, tool?: string): void {
  logger.warn(SCOPE, `${parser} could not parse tool output`, {
    parser,
    tool,
    snippet: truncate(extractText(output)),
  });
}

/**
 * Parsers that normalize Kapruka MCP tool output into typed domain objects.
 *
 * MCP tools may return JSON in `structuredContent`, JSON-as-text, or markdown.
 * These parsers are defensive: they try structured data first, then JSON in
 * text, then fall back to regex extraction. The UI should ONLY ever receive the
 * typed shapes produced here — never raw MCP output.
 */

type UnknownRecord = Record<string, unknown>;

/** Extract the concatenated plain-text content from an MCP CallToolResult. */
export function extractText(output: unknown): string {
  if (output == null) {
    return "";
  }
  if (typeof output === "string") {
    return output;
  }
  if (typeof output === "object") {
    const obj = output as UnknownRecord;
    // MCP CallToolResult: { content: [{ type: 'text', text }, ...] }
    if (Array.isArray(obj.content)) {
      return obj.content
        .map((part) => {
          if (part && typeof part === "object" && "text" in part) {
            return String((part as UnknownRecord).text ?? "");
          }
          return "";
        })
        .join("\n")
        .trim();
    }
    if (typeof obj.text === "string") {
      return obj.text;
    }
  }
  return "";
}

/**
 * Unwrap a Kapruka payload envelope.
 *
 * The Kapruka MCP server returns `structuredContent` as `{ result: "<string>" }`
 * where the string is either markdown (default) or a JSON document (when the
 * tool was called with `response_format: "json"`). Unwrap the `result` string
 * and JSON-parse it when possible; otherwise return the value unchanged so the
 * text / regex fallbacks downstream still apply.
 */
function unwrapResult(value: unknown): unknown {
  if (typeof value === "string") {
    return tryParseJSON(value) ?? value;
  }
  if (value && typeof value === "object") {
    const obj = value as UnknownRecord;
    if (typeof obj.result === "string") {
      const parsed = tryParseJSON(obj.result);
      if (parsed !== null) {
        return parsed;
      }
    }
  }
  return value;
}

/** Pull the most "structured" representation we can from a tool result. */
export function extractStructured(output: unknown): unknown {
  if (output && typeof output === "object") {
    const obj = output as UnknownRecord;
    if (obj.structuredContent !== undefined) {
      return unwrapResult(obj.structuredContent);
    }
    if (obj.toolResult !== undefined) {
      return unwrapResult(obj.toolResult);
    }
  }
  // Fall back to JSON embedded in the text content.
  const text = extractText(output);
  return tryParseJSON(text) ?? output;
}

export function tryParseJSON(text: string): unknown {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    // Try to locate a JSON object/array inside surrounding prose.
    const match = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[^\d.]/g, "");
    const n = Number.parseFloat(cleaned);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function asString(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return undefined;
}

/**
 * Read a price that may be a flat number (`price`/`amount`/`cost`) or the
 * Kapruka nested shape (`price: { amount, currency }`).
 */
function readPrice(raw: UnknownRecord): { amount: number; currency?: string } {
  const price = raw.price;
  if (price && typeof price === "object") {
    const p = price as UnknownRecord;
    return {
      amount: asNumber(p.amount ?? p.value) ?? 0,
      currency: asString(p.currency),
    };
  }
  return {
    amount: asNumber(raw.price ?? raw.amount ?? raw.cost) ?? 0,
    currency: asString(raw.currency),
  };
}

/** First usable image URL from a Kapruka product's `images` array, if any. */
function firstImage(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = asString(item);
      if (url) {
        return url;
      }
    }
  }
  return undefined;
}

function coerceProduct(raw: UnknownRecord, index: number): Product {
  const { amount, currency } = readPrice(raw);
  const inStock =
    typeof raw.inStock === "boolean"
      ? raw.inStock
      : typeof raw.in_stock === "boolean"
        ? raw.in_stock
        : raw.availability !== "out_of_stock";
  return {
    id: asString(raw.id ?? raw.productId ?? raw.product_id ?? raw.sku) ??
      `product-${index}`,
    name: asString(raw.name ?? raw.title) ?? "Unnamed product",
    price: amount,
    currency: currency ?? asString(raw.currency) ?? "LKR",
    imageUrl:
      asString(raw.imageUrl ?? raw.image ?? raw.image_url ?? raw.thumbnail) ??
      firstImage(raw.images),
    inStock,
    url: asString(
      raw.url ??
        raw.link ??
        raw.product_url ??
        raw.productUrl ??
        raw.web_url ??
        raw.webUrl ??
        raw.href ??
        raw.canonical_url ??
        raw.product_link
    ),
    reason: asString(raw.reason ?? raw.recommendation),
    deliveryInfo: asString(raw.deliveryInfo ?? raw.delivery),
  };
}

/** Parse a search-products tool result into a list of products. */
export function parseSearchResults(output: unknown, tool?: string): Product[] {
  const structured = extractStructured(output);

  let list: unknown[] = [];
  if (Array.isArray(structured)) {
    list = structured;
  } else if (structured && typeof structured === "object") {
    const obj = structured as UnknownRecord;
    const candidate = obj.products ?? obj.results ?? obj.items ?? obj.data;
    if (Array.isArray(candidate)) {
      list = candidate;
    }
  }

  const products = list
    .filter((item): item is UnknownRecord => !!item && typeof item === "object")
    .map((item, i) => coerceProduct(item, i));

  if (products.length === 0) {
    logParseFallback("parseSearchResults", output, tool);
  }

  // MCP search can return the same product_id more than once — dedupe so React
  // keys in the carousel stay unique.
  return dedupeProductsById(products);
}

/** Keep the first occurrence of each product id. */
export function dedupeProductsById(products: Product[]): Product[] {
  const seen = new Set<string>();
  return products.filter((product) => {
    if (seen.has(product.id)) {
      return false;
    }
    seen.add(product.id);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Guards for parseProduct
// ---------------------------------------------------------------------------

/**
 * Return true when an object looks like an error envelope rather than a product.
 * The Kapruka MCP sometimes returns `{ error: "...", code: 404 }` on failure.
 * We must not coerce those into product cards.
 */
function looksLikeErrorObject(obj: UnknownRecord): boolean {
  // Explicit error flag from MCP
  if (obj.isError === true) return true;
  // Error-shaped objects with no product-like fields
  const hasProductFields =
    obj.name != null ||
    obj.title != null ||
    obj.id != null ||
    obj.product_id != null ||
    obj.productId != null ||
    obj.sku != null ||
    obj.price != null ||
    obj.amount != null ||
    obj.product != null;
  const hasErrorFields = obj.error != null || obj.message != null;
  return hasErrorFields && !hasProductFields;
}

/**
 * A product is "valid" if it has a real name (not the fallback "Unnamed product")
 * OR a real ID (not the generated "product-0" fallback).
 * This prevents error envelopes that slip through coerceProduct from being
 * rendered as blank product cards.
 */
function isValidProduct(product: Product): boolean {
  const hasRealName = product.name !== "Unnamed product";
  const hasRealId = !product.id.startsWith("product-");
  return hasRealName || hasRealId;
}

/** Parse a single-product tool result. */
export function parseProduct(output: unknown, tool?: string): Product | null {
  // Guard: if the MCP flagged this as an error, never render a product card.
  if (isToolError(output)) {
    logParseFallback("parseProduct", output, tool);
    return null;
  }

  const structured = extractStructured(output);
  if (Array.isArray(structured)) {
    const first = structured[0];
    if (first && typeof first === "object") {
      const product = coerceProduct(first as UnknownRecord, 0);
      // Reject placeholder products with no real data.
      if (!isValidProduct(product)) {
        logParseFallback("parseProduct", output, tool);
        return null;
      }
      return product;
    }
    logParseFallback("parseProduct", output, tool);
    return null;
  }
  if (structured && typeof structured === "object") {
    const obj = structured as UnknownRecord;
    // Guard against coercing an error envelope (e.g. { error: "...", isError: true }).
    if (looksLikeErrorObject(obj)) {
      logParseFallback("parseProduct", output, tool);
      return null;
    }
    const candidate = (obj.product ?? obj.data ?? obj) as UnknownRecord;
    const product = coerceProduct(candidate, 0);
    if (!isValidProduct(product)) {
      logParseFallback("parseProduct", output, tool);
      return null;
    }
    return product;
  }
  logParseFallback("parseProduct", output, tool);
  return null;
}

/** Parse a delivery-check tool result into a delivery quote. */
export function parseDeliveryQuote(
  output: unknown,
  tool?: string
): DeliveryQuote | null {
  const structured = extractStructured(output);
  if (!structured || typeof structured !== "object") {
    logParseFallback("parseDeliveryQuote", output, tool);
    return null;
  }
  const obj = (
    "delivery" in (structured as UnknownRecord)
      ? (structured as UnknownRecord).delivery
      : structured
  ) as UnknownRecord;

  const city = asString(obj.city ?? obj.destination);
  if (!city) {
    logParseFallback("parseDeliveryQuote", output, tool);
    return null;
  }

  // The Kapruka server reports feasibility via `available`; treat an explicit
  // `false` as "no quote" so callers surface the unavailable-delivery message.
  if (obj.available === false) {
    return null;
  }

  return {
    city,
    date:
      asString(obj.date ?? obj.deliveryDate ?? obj.checked_date) ?? "",
    rate: asNumber(obj.rate ?? obj.fee ?? obj.charge) ?? 0,
    currency: asString(obj.currency) ?? "LKR",
    perishableWarning: asString(
      obj.perishableWarning ?? obj.perishable_warning ?? obj.warning
    ),
  };
}

/** Parse a list-delivery-cities tool result into a list of city names. */
export function parseDeliveryCities(output: unknown, tool?: string): string[] {
  const structured = extractStructured(output);

  let list: unknown[] = [];
  if (Array.isArray(structured)) {
    list = structured;
  } else if (structured && typeof structured === "object") {
    const obj = structured as UnknownRecord;
    const candidate = obj.cities ?? obj.results ?? obj.items ?? obj.data;
    if (Array.isArray(candidate)) {
      list = candidate;
    }
  }

  const names = list
    .map((item) => {
      if (typeof item === "string") {
        return item;
      }
      if (item && typeof item === "object") {
        const obj = item as UnknownRecord;
        return asString(obj.name ?? obj.city ?? obj.label);
      }
      return undefined;
    })
    .filter((name): name is string => Boolean(name && name.trim()));

  if (names.length === 0) {
    logParseFallback("parseDeliveryCities", output, tool);
  }

  // De-duplicate while preserving order.
  return Array.from(new Set(names));
}


/** Parse a create-order tool result into an order result. */
export function parseOrderResult(
  output: unknown,
  tool?: string
): OrderResult | null {
  const structured = extractStructured(output);
  if (structured && typeof structured === "object") {
    const obj = structured as UnknownRecord;
    const orderNumber = asString(
      obj.orderNumber ??
        obj.orderId ??
        obj.order_ref ??
        obj.order_no ??
        obj.reference
    );
    const paymentUrl = asString(
      obj.paymentUrl ?? obj.checkout_url ?? obj.payment_url ?? obj.url
    );
    if (orderNumber || paymentUrl) {
      return {
        orderNumber: orderNumber ?? "",
        paymentUrl: paymentUrl ?? "",
      };
    }
  }

  // Regex fallback over text.
  const text = extractText(output);
  const orderMatch = text.match(/\b([A-Z]{2}\d{4,})\b/);
  const urlMatch = text.match(/https?:\/\/\S+/);
  if (orderMatch || urlMatch) {
    logger.warn(SCOPE, "parseOrderResult used regex fallback over text", {
      parser: "parseOrderResult",
      tool,
      matchedOrderNumber: Boolean(orderMatch),
      matchedPaymentUrl: Boolean(urlMatch),
    });
    return {
      orderNumber: orderMatch?.[1] ?? "",
      paymentUrl: urlMatch?.[0] ?? "",
    };
  }
  logParseFallback("parseOrderResult", output, tool);
  return null;
}

/** Parse a track-order tool result into a human-friendly timeline. */
export function parseOrderTimeline(
  output: unknown,
  tool?: string
): OrderTimeline | null {
  const structured = extractStructured(output);
  if (!structured || typeof structured !== "object") {
    logParseFallback("parseOrderTimeline", output, tool);
    return null;
  }
  const obj = structured as UnknownRecord;
  const orderNumber =
    asString(obj.orderNumber ?? obj.orderId ?? obj.order_number ?? obj.reference) ??
    "";
  const currentStatus =
    asString(obj.status ?? obj.currentStatus ?? obj.status_display) ?? "";

  let steps: OrderTimelineStep[] = [];
  const rawSteps = obj.steps ?? obj.timeline ?? obj.history ?? obj.progress;
  if (Array.isArray(rawSteps)) {
    steps = rawSteps
      .filter((s): s is UnknownRecord => !!s && typeof s === "object")
      .map((s) => ({
        status: asString(s.status ?? s.code ?? s.step) ?? "",
        label: asString(s.label ?? s.name ?? s.status ?? s.step) ?? "",
        date: asString(s.date ?? s.timestamp),
        completed:
          typeof s.completed === "boolean"
            ? s.completed
            : Boolean(s.done ?? s.complete ?? s.timestamp),
      }));
  }

  if (!orderNumber && steps.length === 0 && !currentStatus) {
    logParseFallback("parseOrderTimeline", output, tool);
    return null;
  }

  return { orderNumber, currentStatus, steps };
}

/** Detect whether an MCP tool result represents an error. */
export function isToolError(output: unknown): boolean {
  if (output && typeof output === "object") {
    return Boolean((output as UnknownRecord).isError);
  }
  return false;
}
