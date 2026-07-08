import type { Product } from "@/lib/types/shopping";

export type ProductAudience = "women" | "men" | "unisex" | "unknown";

export interface ProductFilterContext {
  searchQuery?: string;
  recipient?: string;
  preferences?: string;
  occasion?: string;
}

const WOMEN_RECIPIENTS = new Set([
  "mother",
  "mom",
  "mum",
  "wife",
  "sister",
  "daughter",
  "grandmother",
  "aunt",
  "girlfriend",
  "partner",
]);

const MEN_RECIPIENTS = new Set([
  "father",
  "dad",
  "husband",
  "brother",
  "son",
  "grandfather",
  "uncle",
  "boyfriend",
]);

/** Read the `q` string from a kapruka_search_products tool call payload. */
export function extractSearchQuery(toolInput: unknown): string | undefined {
  if (!toolInput || typeof toolInput !== "object") {
    return undefined;
  }

  const root = toolInput as Record<string, unknown>;
  const params =
    root.params && typeof root.params === "object"
      ? (root.params as Record<string, unknown>)
      : root;

  return typeof params.q === "string" ? params.q : undefined;
}

/** Read an optional `limit` from a kapruka_search_products tool call payload. */
export function extractSearchLimit(toolInput: unknown): number | undefined {
  if (!toolInput || typeof toolInput !== "object") {
    return undefined;
  }

  const root = toolInput as Record<string, unknown>;
  const params =
    root.params && typeof root.params === "object"
      ? (root.params as Record<string, unknown>)
      : root;

  const limit = params.limit;
  return typeof limit === "number" && limit > 0 ? limit : undefined;
}

/** Infer who a product is marketed to from its catalog title. */
export function inferProductAudience(productName: string): ProductAudience {
  const name = productName.toLowerCase();

  if (
    /\b(men'?s?|for men|homme|male|boy'?s?|gentlemen|for him)\b/.test(name) ||
    /\bhis edition\b/.test(name) ||
    /\bl men l\b/.test(name)
  ) {
    return "men";
  }

  if (
    /\b(women'?s?|for women|woman|ladies'?|lady|femme|female|for her|girl'?s?)\b/.test(
      name
    ) ||
    /\bl women l\b/.test(name)
  ) {
    return "women";
  }

  if (/\bunisex\b/.test(name)) {
    return "unisex";
  }

  return "unknown";
}

/** Infer the audience the customer is shopping for from journey + search context. */
export function inferTargetAudience(
  context: ProductFilterContext
): ProductAudience | null {
  const combined = [
    context.searchQuery,
    context.recipient,
    context.preferences,
    context.occasion,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (
    /\b(women|ladies|woman|female|for her|mother'?s?|mom|mum|perfume for (her|women|mother))\b/.test(
      combined
    )
  ) {
    return "women";
  }

  if (
    /\b(men|man|male|for him|father'?s?|dad|perfume for (him|men|father))\b/.test(
      combined
    )
  ) {
    return "men";
  }

  const recipient = context.recipient?.trim().toLowerCase();
  if (recipient) {
    if (WOMEN_RECIPIENTS.has(recipient)) {
      return "women";
    }
    if (MEN_RECIPIENTS.has(recipient)) {
      return "men";
    }
  }

  return null;
}

/**
 * Drop catalog items that clearly target the wrong gender for this search context.
 * Falls back to the original list if filtering would remove everything.
 */
export function filterProductsForContext(
  products: Product[],
  context: ProductFilterContext,
  maxItems = 6
): Product[] {
  const target = inferTargetAudience(context);
  // Honour the caller's limit directly — the agent sets it intentionally.
  // (The default of 5 applies only when no search limit was specified.)
  const limit = maxItems;

  if (!target || products.length === 0) {
    return products.slice(0, limit);
  }

  const filtered = products.filter((product) => {
    const audience = inferProductAudience(product.name);
    if (audience === "unknown" || audience === "unisex") {
      return true;
    }
    if (target === "women" && audience === "men") {
      return false;
    }
    if (target === "men" && audience === "women") {
      return false;
    }
    return true;
  });

  const ranked = (filtered.length > 0 ? filtered : products).slice();

  if (target === "women" || target === "men") {
    ranked.sort((a, b) => {
      const aScore = audienceMatchScore(inferProductAudience(a.name), target);
      const bScore = audienceMatchScore(inferProductAudience(b.name), target);
      return bScore - aScore;
    });
  }

  return ranked.slice(0, limit);
}

function audienceMatchScore(
  audience: ProductAudience,
  target: ProductAudience
): number {
  if (audience === target) {
    return 2;
  }
  if (audience === "unisex") {
    return 1;
  }
  if (audience === "unknown") {
    return 0;
  }
  return -1;
}
