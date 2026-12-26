import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";
import { env } from "@/config/env";
import { recordPerformanceMetric } from "@/observability/commerce-events";
import {
  isAppProductVisible,
  storeProductSchema,
  type StoreProduct,
} from "./contracts";

// Accounts share public artwork within a catalogue, never across test/live servers.
const CATALOGUE_CACHE_KEY = env.reviewCheckout
  ? "cakecity.review-catalogue.v2"
  : "cakecity.live-catalogue.v2";
const MAX_PRODUCTS = 72;
const MAX_CACHE_AGE_MS = 24 * 60 * 60_000;

const cacheSchema = z.object({
  savedAt: z.number().finite().positive(),
  products: z.array(storeProductSchema).max(MAX_PRODUCTS),
});

type CachedCatalogue = z.infer<typeof cacheSchema>;
type CacheQuery = {
  page: number;
  perPage: number;
  search?: string;
  category?: number;
};

let inMemoryCache: CachedCatalogue | null = null;
let writeFlight: Promise<void> | null = null;
let writeQueued = false;
let clearing: Promise<void> | null = null;
let generation = 0;

// Account storage and the bag live under separate keys. Drain an in-flight
// snapshot before removal so a late write cannot restore the cleared entry.
export function clearCatalogueCache() {
  if (clearing) return clearing;
  generation++;
  inMemoryCache = null;
  writeQueued = false;
  clearing = Promise.resolve(writeFlight)
    .then(() => AsyncStorage.removeItem(CATALOGUE_CACHE_KEY))
    .then(async () => {
      if ((await AsyncStorage.getItem(CATALOGUE_CACHE_KEY)) != null)
        throw new Error("Catalogue cache still present.");
    })
    .finally(() => {
      clearing = null;
    });
  return clearing;
}

function isFresh(cache: CachedCatalogue) {
  const age = Date.now() - cache.savedAt;
  return age >= 0 && age < MAX_CACHE_AGE_MS;
}

function normalise(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function mergeProducts(
  current: readonly StoreProduct[],
  incoming: readonly StoreProduct[],
) {
  const merged = new Map<number, StoreProduct>();
  // A successful refresh after a catalogue switch replaces the offline range.
  const preview = incoming[0]?.slug.startsWith("woo-preview-");
  for (const product of incoming) merged.set(product.id, product);
  for (const product of current) {
    if (product.slug.startsWith("woo-preview-") !== preview) continue;
    if (!merged.has(product.id)) merged.set(product.id, product);
  }
  return [...merged.values()].slice(0, MAX_PRODUCTS);
}

async function readCache() {
  if (clearing) return null;
  const started = generation;
  if (inMemoryCache && isFresh(inMemoryCache)) {
    recordPerformanceMetric("cache_hit", 1, { source: "catalogue_memory" });
    return inMemoryCache;
  }
  inMemoryCache = null;
  try {
    const raw = await AsyncStorage.getItem(CATALOGUE_CACHE_KEY);
    if (started !== generation) return null;
    // A server response may have arrived while the disk read was pending.
    if (inMemoryCache && isFresh(inMemoryCache)) return inMemoryCache;
    if (!raw) {
      recordPerformanceMetric("cache_miss", 1, { source: "catalogue_disk" });
      return null;
    }
    const parsed = cacheSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || !isFresh(parsed.data)) {
      await AsyncStorage.removeItem(CATALOGUE_CACHE_KEY);
      recordPerformanceMetric("cache_miss", 1, { source: "catalogue_expired" });
      return null;
    }
    inMemoryCache = parsed.data;
    recordPerformanceMetric("cache_hit", 1, { source: "catalogue_disk" });
    return inMemoryCache;
  } catch {
    // Local browse caching is progressive enhancement, never a prerequisite
    // for shopping or server-side checkout verification.
    recordPerformanceMetric("cache_miss", 1, { source: "catalogue_error" });
    return null;
  }
}

/**
 * Stores only records that arrived from Cake City's live catalogue boundary.
 * Writes are intentionally detached from rendering so a slow device store
 * cannot hold up first paint or scrolling.
 */
export function rememberLiveCatalogueProducts(products: StoreProduct[]) {
  if (clearing || !products.length) return;
  const next: CachedCatalogue = {
    savedAt: Date.now(),
    products: mergeProducts(inMemoryCache?.products ?? [], products),
  };
  inMemoryCache = next;
  if (writeFlight) {
    writeQueued = true;
    return;
  }
  writeFlight = (async () => {
    do {
      writeQueued = false;
      const snapshot = inMemoryCache;
      if (snapshot)
        await AsyncStorage.setItem(
          CATALOGUE_CACHE_KEY,
          JSON.stringify(snapshot),
        );
    } while (writeQueued);
  })()
    .catch(() => undefined)
    .finally(() => {
      writeFlight = null;
    });
}

function matches(product: StoreProduct, query: CacheQuery) {
  if (
    query.category !== undefined &&
    !product.categories.some((category) => category.id === query.category)
  )
    return false;
  const term = normalise(query.search ?? "");
  if (!term) return true;
  const haystack = normalise(
    [
      product.name,
      product.slug,
      product.short_description,
      ...(product.tags ?? []).map((tag) =>
        typeof tag === "string" ? tag : tag.name,
      ),
      ...(Array.isArray(product.keywords)
        ? product.keywords
        : [product.keywords]),
      ...product.attributes.flatMap((attribute) =>
        attribute.terms.map((term) => term.name),
      ),
      ...product.categories.map((category) => category.name),
    ].join(" "),
  );
  const compact = haystack.replace(/ /g, "");
  return term
    .split(" ")
    .every((word) => compact.includes(word === "cakes" ? "cake" : word));
}

/**
 * Read-only, offline catalogue fallback. Cached prices are for browsing only;
 * the checkout flow always recreates a Cake City server cart before payment.
 */
export async function cachedLiveCatalogueProducts(query: CacheQuery) {
  const cache = await readCache();
  if (!cache || query.page !== 1) return null;
  return cache.products
    .filter(
      (product) => isAppProductVisible(product) && matches(product, query),
    )
    .slice(0, query.perPage);
}

export async function recentCatalogueProducts(slugs: readonly string[]) {
  if (!slugs.length) return [];
  const cache = await readCache();
  if (!cache) return [];
  const products = new Map(
    cache.products.filter(isAppProductVisible).map((p) => [p.slug, p]),
  );
  return slugs.slice(0, 6).flatMap((slug) => products.get(slug) ?? []);
}
