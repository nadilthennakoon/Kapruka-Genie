import { createClient, type VercelKV } from "@vercel/kv";
import { parseSearchResults } from "@/lib/kapruka/parsers";
import { logger } from "@/lib/logger";
import type { Product } from "@/lib/types/shopping";

const SCOPE = "product-search-cache";

export const CONV_CACHE_TTL_SECONDS = 60 * 60 * 24;
export const USER_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7;
export const L1_MAX_ENTRIES = 20;
export const L2_MAX_ENTRIES = 50;
export const PROMPT_PRODUCT_LIMIT = 30;

export interface ProductSearchCacheEntry {
  cacheKey: string;
  query: string;
  category?: string;
  products: Product[];
  rawOutput: unknown;
  fetchedAt: string;
}

export interface ProductSearchCache {
  entries: ProductSearchCacheEntry[];
  byProductId: Record<string, Product>;
}

export function emptyProductSearchCache(): ProductSearchCache {
  return { entries: [], byProductId: {} };
}

export function convCacheKey(id: string): string {
  return `kapruka:search-cache:conv:${id}`;
}

export function userCacheKey(userId: string): string {
  return `kapruka:search-cache:user:${userId}`;
}

let client: VercelKV | null | undefined;
let warnedMissingEnv = false;

function getClient(): VercelKV | null {
  if (client !== undefined) {
    return client;
  }

  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    if (!warnedMissingEnv) {
      warnedMissingEnv = true;
      logger.warn(
        SCOPE,
        "KV env not configured; product search cache disabled"
      );
    }
    client = null;
    return client;
  }

  client = createClient({ url, token });
  return client;
}

export async function loadProductSearchCache(
  key: string
): Promise<ProductSearchCache> {
  const kv = getClient();
  if (!kv) {
    return emptyProductSearchCache();
  }

  try {
    const data = await kv.get<ProductSearchCache>(key);
    return data ?? emptyProductSearchCache();
  } catch (error) {
    logger.error(SCOPE, "KV get failed", { key, error });
    return emptyProductSearchCache();
  }
}

export async function saveProductSearchCache(
  key: string,
  cache: ProductSearchCache,
  ttlSeconds: number
): Promise<void> {
  const kv = getClient();
  if (!kv) {
    return;
  }

  try {
    await kv.set(key, cache, { ex: ttlSeconds });
  } catch (error) {
    logger.error(SCOPE, "KV set failed", { key, error });
  }
}

type SearchParams = {
  q?: string;
  category?: string;
  min_price?: number;
  max_price?: number;
  limit?: number;
};

function extractSearchParams(input: unknown): SearchParams {
  if (!input || typeof input !== "object") {
    return {};
  }

  const root = input as Record<string, unknown>;
  const params =
    root.params && typeof root.params === "object"
      ? (root.params as Record<string, unknown>)
      : root;

  return {
    q: typeof params.q === "string" ? params.q : undefined,
    category: typeof params.category === "string" ? params.category : undefined,
    min_price:
      typeof params.min_price === "number" ? params.min_price : undefined,
    max_price:
      typeof params.max_price === "number" ? params.max_price : undefined,
    limit: typeof params.limit === "number" ? params.limit : undefined,
  };
}

export function normalizeSearchCacheKey(input: unknown): string {
  const { q, category, min_price, max_price, limit } =
    extractSearchParams(input);
  const parts = [
    (q ?? "").trim().toLowerCase(),
    category?.trim().toLowerCase() ?? "",
    min_price ?? "",
    max_price ?? "",
    limit ?? "",
  ];
  return parts.join("|");
}

export function findCacheEntry(
  cache: ProductSearchCache,
  input: unknown
): ProductSearchCacheEntry | undefined {
  const key = normalizeSearchCacheKey(input);
  return cache.entries.find((entry) => entry.cacheKey === key);
}

/** Best-effort match when exact key misses (e.g. rate-limit fallback). */
export function findPartialCacheEntry(
  cache: ProductSearchCache,
  input: unknown
): ProductSearchCacheEntry | undefined {
  const exact = findCacheEntry(cache, input);
  if (exact) {
    return exact;
  }

  const { q } = extractSearchParams(input);
  if (!q) {
    return undefined;
  }

  const normalized = q.trim().toLowerCase();
  let best: ProductSearchCacheEntry | undefined;
  let bestScore = 0;

  for (const entry of cache.entries) {
    const entryQ = entry.query.trim().toLowerCase();
    if (entryQ === normalized) {
      return entry;
    }
    if (entryQ.includes(normalized) || normalized.includes(entryQ)) {
      const score = Math.min(entryQ.length, normalized.length);
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }
  }

  return best;
}

function mergeProductsIntoIndex(
  byProductId: Record<string, Product>,
  products: Product[]
): Record<string, Product> {
  const next = { ...byProductId };
  for (const product of products) {
    next[product.id] = product;
  }
  return next;
}

function evictEntries(
  entries: ProductSearchCacheEntry[],
  maxEntries: number
): ProductSearchCacheEntry[] {
  if (entries.length <= maxEntries) {
    return entries;
  }
  return [...entries]
    .sort(
      (a, b) =>
        new Date(a.fetchedAt).getTime() - new Date(b.fetchedAt).getTime()
    )
    .slice(entries.length - maxEntries);
}

export function addSearchResultToCache(
  cache: ProductSearchCache,
  input: unknown,
  rawOutput: unknown,
  maxEntries: number
): ProductSearchCache {
  const params = extractSearchParams(input);
  const query = params.q?.trim() ?? "";
  if (!query) {
    return cache;
  }

  const products = parseSearchResults(rawOutput, "kapruka_search_products");
  const cacheKey = normalizeSearchCacheKey(input);
  const fetchedAt = new Date().toISOString();

  const withoutDuplicate = cache.entries.filter(
    (entry) => entry.cacheKey !== cacheKey
  );

  const entry: ProductSearchCacheEntry = {
    cacheKey,
    query,
    category: params.category,
    products,
    rawOutput,
    fetchedAt,
  };

  const entries = evictEntries([...withoutDuplicate, entry], maxEntries);
  const byProductId = mergeProductsIntoIndex(cache.byProductId, products);

  return { entries, byProductId };
}

export function copyEntryToCache(
  cache: ProductSearchCache,
  entry: ProductSearchCacheEntry,
  maxEntries: number
): ProductSearchCache {
  const withoutDuplicate = cache.entries.filter(
    (e) => e.cacheKey !== entry.cacheKey
  );
  const entries = evictEntries([...withoutDuplicate, entry], maxEntries);
  const byProductId = mergeProductsIntoIndex(cache.byProductId, entry.products);
  return { entries, byProductId };
}

export function formatFetchedAt(iso: string, now = new Date()): string {
  const then = new Date(iso).getTime();
  const diffMs = now.getTime() - then;
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) {
    return "just now";
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return "yesterday";
  }
  return `${diffDays} days ago`;
}

export interface PromptProductLine {
  product: Product;
  query: string;
  fetchedAt: string;
  source: "conversation" | "user";
}

export function buildPromptProductLines(
  convCache: ProductSearchCache,
  userCache: ProductSearchCache | null,
  now = new Date()
): { conversation: string[]; userRecent: string[] } {
  const seen = new Set<string>();
  const conversation: string[] = [];

  for (const entry of convCache.entries) {
    for (const product of entry.products) {
      if (seen.has(product.id) || conversation.length >= PROMPT_PRODUCT_LIMIT) {
        continue;
      }
      seen.add(product.id);
      conversation.push(
        `- [${product.id}] ${product.name} — Rs. ${product.price.toLocaleString()} (search: "${entry.query}", fetched ${formatFetchedAt(entry.fetchedAt, now)})`
      );
    }
  }

  const userRecent: string[] = [];
  if (userCache) {
    for (const entry of userCache.entries) {
      for (const product of entry.products) {
        if (seen.has(product.id) || userRecent.length >= PROMPT_PRODUCT_LIMIT) {
          continue;
        }
        seen.add(product.id);
        userRecent.push(
          `- [${product.id}] ${product.name} — Rs. ${product.price.toLocaleString()} (search: "${entry.query}", fetched ${formatFetchedAt(entry.fetchedAt, now)})`
        );
      }
    }
  }

  return { conversation, userRecent };
}
