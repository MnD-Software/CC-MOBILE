import { z } from "zod";
import { api, ApiError, isApiError } from "@/api/client";
import {
  isAppProductVisible,
  addressSchema,
  categorySchema,
  storeProductSchema,
  mobileConfigSchema,
  deliveryQuoteSchema,
  quoteSchema,
  paymentSchema,
  paymentStatusSchema,
  orderSchema,
  orderSummarySchema,
  moneyValue,
  selectionSchema,
  type CheckoutInput,
  type SavedAddress,
  type StoreProduct,
} from "./contracts";
import {
  cachedLiveCatalogueProducts,
  rememberLiveCatalogueProducts,
} from "./catalogue-cache";
import { browseSnapshot } from "./shopping-tools";
import { shopBrowseQuery, type ShopBrowseParams } from "./shop-browse";

async function validated<T>(
  promise: Promise<unknown>,
  schema: z.ZodType<T>,
): Promise<T> {
  const result = schema.safeParse(await promise);
  if (!result.success)
    throw new ApiError(
      "Cake City returned incomplete information. Please refresh and try again.",
      { code: "INVALID_RESPONSE" },
    );
  return result.data;
}
const CATALOGUE_PAGE_SIZE = 24;
const PRODUCT_LOOKUP_PAGE_SIZE = 100;
const CATALOGUE_TIMEOUT_MS = 15_000;
export const CATALOGUE_STALE_TIME_MS = 5 * 60_000;
export const CATALOGUE_GC_TIME_MS = 30 * 60_000;

const productCache = new Map<string, StoreProduct>();
export function clearProductLookup() {
  productCache.clear();
}

function rememberProducts(products: StoreProduct[]) {
  products = products.filter(isAppProductVisible);
  const previous = productCache.values().next().value;
  if (
    previous &&
    products.length &&
    previous.slug.startsWith("woo-preview-") !==
      products[0].slug.startsWith("woo-preview-")
  ) {
    productCache.clear();
  }
  for (const product of products) {
    productCache.set(String(product.id), product);
    productCache.set(product.slug, product);
  }
  return products;
}

/**
 * The backend selects the published catalogue. Offline browsing uses the
 * latest snapshot received through that same API.
 */
type CatalogueParams = {
  page?: number;
  search?: string;
  slug?: string;
  perPage?: number;
  category?: number;
};

function categoryId(value: number | undefined) {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || value < 1)
    throw new ApiError("A valid Cake City category is required.", {
      code: "INVALID_CATEGORY",
    });
  return value;
}

// A database outage can leave the network online. Only public catalogue reads
// can fall back to a recent snapshot, never quotes, payments or account data.
function canBrowseSaved(error: unknown, signal?: AbortSignal) {
  return (
    !signal?.aborted &&
    isApiError(error) &&
    (error.code === "NETWORK_ERROR" ||
      error.code === "REQUEST_TIMEOUT" ||
      [500, 502, 503, 504].includes(error.status ?? 0))
  );
}

async function catalogueProducts(
  params: CatalogueParams,
  signal?: AbortSignal,
) {
  const page = Math.max(1, params.page ?? 1);
  const perPage = Math.max(
    1,
    Math.min(PRODUCT_LOOKUP_PAGE_SIZE, params.perPage ?? CATALOGUE_PAGE_SIZE),
  );
  const query = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });
  const category = categoryId(params.category);
  if (category !== undefined) query.set("category", String(category));
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.slug) query.set("slug", params.slug);

  try {
    const data = await validated(
      api.get(`/v1/catalogue/products?${query.toString()}`, {
        signal,
        timeoutMs: CATALOGUE_TIMEOUT_MS,
      }),
      z.array(storeProductSchema),
    );
    const products = rememberProducts(
      params.slug || params.search?.trim()
        ? data
        : data.filter((p) => p.images.length > 0),
    );
    rememberLiveCatalogueProducts(products);

    // The current proxy intentionally does not forward WooCommerce totals. A
    // short final page ends pagination; a full final page incurs one harmless,
    // empty confirmation request instead of inventing a total client-side.
    return {
      data: products,
      total: products.length,
      pages: data.length === perPage ? page + 1 : page,
    };
  } catch (error) {
    if (params.slug || !canBrowseSaved(error, signal)) throw error;
    const cached = await cachedLiveCatalogueProducts({
      page,
      perPage,
      search: params.search,
      category,
    });
    if (!cached?.length) throw error;
    return {
      data: rememberProducts(
        params.search?.trim()
          ? cached
          : cached.filter((p) => p.images.length > 0),
      ),
      total: cached.length,
      // Do not turn a partial on-device snapshot into a fake paginated shop.
      pages: page,
    };
  }
}

function matchingProduct(
  products: z.infer<typeof storeProductSchema>[],
  idOrSlug: string,
) {
  return (
    products.find(
      (product) =>
        isAppProductVisible(product) &&
        (String(product.id) === idOrSlug || product.slug === idOrSlug),
    ) ?? null
  );
}

async function findProducts(
  identifiers: readonly string[],
  signal?: AbortSignal,
) {
  const wanted = new Set(identifiers.filter(Boolean));
  const found = new Map<string, StoreProduct>();

  for (const identifier of wanted) {
    const cached = productCache.get(identifier);
    if (cached) found.set(identifier, cached);
  }

  const missing = [...wanted].filter((identifier) => !found.has(identifier));
  const numeric = missing.filter((identifier) =>
    /^[1-9][0-9]*$/.test(identifier),
  );
  if (numeric.length) {
    const data = await validated(
      api.get(
        `/v1/catalogue/products?include=${numeric.join(",")}&per_page=100`,
        { signal, timeoutMs: CATALOGUE_TIMEOUT_MS },
      ),
      z.array(storeProductSchema),
    );
    rememberProducts(data);
    for (const identifier of numeric) {
      const match = matchingProduct(data, identifier);
      if (match) found.set(identifier, match);
    }
  }
  // Deep links and saved cakes look up their exact slug instead of downloading
  // every page of the catalogue before opening one product.
  await Promise.all(
    missing
      .filter((identifier) => !numeric.includes(identifier))
      .map(async (identifier) => {
        const result = await catalogueProducts(
          { slug: identifier, perPage: 24 },
          signal,
        );
        const match = matchingProduct(result.data, identifier);
        if (match) found.set(identifier, match);
      }),
  );

  return identifiers.flatMap((identifier) => {
    const product = found.get(identifier);
    return product ? [product] : [];
  });
}

function normaliseCategoryName(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function hasCategoryName(
  product: StoreProduct,
  categoryNames: readonly string[],
) {
  const expected = categoryNames.map(normaliseCategoryName).filter(Boolean);
  return product.categories.some((category) => {
    const actual = normaliseCategoryName(category.name);
    return expected.some(
      (name) =>
        actual === name || actual.includes(name) || name.includes(actual),
    );
  });
}

function hasCategoryId(product: StoreProduct, category: number) {
  return product.categories.some((item) => item.id === category);
}

/**
 * Category IDs are the fastest, server-authoritative catalogue selector. Use
 * Cake City's public Store API first because a category response is much
 * smaller than the deployed mobile proxy's general catalogue response. The
 * proxy remains a live fallback if the Store API is temporarily unavailable.
 */
async function productsByCategory(category: number, signal?: AbortSignal) {
  return (await catalogueProducts({ category, perPage: 24 }, signal)).data;
}

/**
 * The deployed mobile proxy exposes live WooCommerce records but not a
 * category filter. Scan only as far as needed for a named collection instead
 * of substituting display-only products when the first page lacks it.
 */
async function productsForCategory(
  categoryNames: readonly string[],
  signal?: AbortSignal,
) {
  const found = new Map<number, StoreProduct>();

  for (let page = 1; page <= 20; page += 1) {
    const result = await catalogueProducts(
      { page, perPage: PRODUCT_LOOKUP_PAGE_SIZE },
      signal,
    );
    for (const product of result.data) {
      if (hasCategoryName(product, categoryNames))
        found.set(product.id, product);
    }
    // A full, image-led home rail does not need to download the entire shop.
    if (found.size >= 10 || result.pages <= page) break;
  }

  return [...found.values()];
}

async function publicStoreRead(path: string, signal?: AbortSignal) {
  const route = path.startsWith("products/categories")
    ? "/v1/catalogue/categories"
    : "/v1/catalogue/" + path;
  return {
    body: await api.get(route, { signal, timeoutMs: CATALOGUE_TIMEOUT_MS }),
    pages: null,
  };
}

export const shopApi = {
  // The deployed mobile proxy does not forward price filters yet. This public,
  // read-only Store API boundary preserves server ordering across every page.
  browseProducts: async (params: ShopBrowseParams, signal?: AbortSignal) => {
    const visible = (p: StoreProduct) =>
      p.images.length > 0 ||
      !!(params.includeUnpictured && params.search?.trim());
    let result;
    try {
      result = await publicStoreRead(
        `products?${shopBrowseQuery(params)}`,
        signal,
      );
    } catch (error) {
      if (!canBrowseSaved(error, signal)) throw error;
      const snapshot = await cachedLiveCatalogueProducts({
        page: params.page ?? 1,
        perPage: 100,
        search: params.search,
      });
      if (!snapshot?.length) throw error;
      return {
        data: rememberProducts(
          browseSnapshot(snapshot, params).filter(visible),
        ),
        offline: true,
        nextPage: undefined,
      };
    }
    const raw = await validated(
      Promise.resolve(result.body),
      z.array(storeProductSchema),
    );
    const data = rememberProducts(raw.filter(visible));
    rememberLiveCatalogueProducts(data);
    const page = params.page ?? 1;
    const totalPages = result.pages === null ? NaN : Number(result.pages);
    return {
      data,
      offline: false,
      nextPage:
        Number.isSafeInteger(totalPages) && totalPages >= 0
          ? page < totalPages
            ? page + 1
            : undefined
          : raw.length === (params.perPage ?? 16)
            ? page + 1
            : undefined,
    };
  },
  categories: async (signal?: AbortSignal) => {
    const result = await publicStoreRead(
      "products/categories?per_page=100&hide_empty=true",
      signal,
    );
    return validated(Promise.resolve(result.body), z.array(categorySchema));
  },
  cachedProduct: (idOrSlug: string) => productCache.get(idOrSlug) ?? null,
  products: (params: CatalogueParams, signal?: AbortSignal) =>
    catalogueProducts(params, signal),
  productsByCategory: (category: number, signal?: AbortSignal) =>
    productsByCategory(category, signal),
  productsByIdentifier: (
    identifiers: readonly string[],
    signal?: AbortSignal,
  ) => findProducts(identifiers, signal),
  productsForCategory: (
    categoryNames: readonly string[],
    signal?: AbortSignal,
  ) => productsForCategory(categoryNames, signal),
  product: async (id: string, signal?: AbortSignal) => {
    const cached = productCache.get(id);
    if (cached) return cached;

    // Cold deep links use a targeted ID lookup; normal taps use the records
    // already validated by Home/Shop.
    const [product] = await findProducts([id], signal);
    if (!product)
      throw new ApiError("This cake is no longer available.", {
        code: "PRODUCT_UNAVAILABLE",
        status: 404,
      });
    return product;
  },
  config: (signal?: AbortSignal) =>
    validated(api.get("/v1/mobile/config", { signal }), mobileConfigSchema),
  quote: (input: CheckoutInput, signal?: AbortSignal) =>
    validated(api.post("/v1/checkout/quote", input, { signal }), quoteSchema),
  delivery: (
    input: {
      branch_id: string;
      latitude: number;
      longitude: number;
      items: CheckoutInput["items"];
    },
    signal?: AbortSignal,
  ) =>
    validated(
      api.post("/v1/delivery/quote", input, { signal }),
      deliveryQuoteSchema,
    ),
  studioQuote: (
    input: {
      configuration_version: string;
      selections: Record<string, string[]>;
      message: string;
      branch_id?: string;
    },
    signal?: AbortSignal,
  ) =>
    validated(
      api.post("/v1/custom-cakes/quote", input, { signal }),
      z.object({
        id: z.string(),
        expires_at: z.string().datetime({ offset: true }),
        product_slug: z.string(),
        name: z.string(),
        subtotal: moneyValue,
        selection: selectionSchema,
      }),
    ),
};
export const customerApi = {
  addresses: () =>
    validated(
      api.get("/v1/account/addresses", { auth: true }),
      z.array(addressSchema),
    ),
  saveAddress: (input: Omit<SavedAddress, "id">, id?: string) =>
    validated(
      id
        ? api.put("/v1/account/addresses/" + encodeURIComponent(id), input, {
            auth: true,
          })
        : api.post("/v1/account/addresses", input, { auth: true }),
      addressSchema,
    ),
  deleteAddress: (id: string) =>
    api.delete<void>("/v1/account/addresses/" + encodeURIComponent(id), {
      auth: true,
    }),
  orders: () =>
    validated(
      api.get("/v1/account/orders", { auth: true }),
      z.array(orderSummarySchema),
    ),
  order: (reference: string) =>
    validated(
      api.get("/v1/account/orders/" + encodeURIComponent(reference), {
        auth: true,
      }),
      orderSchema,
    ),
  reorder: (reference: string) =>
    validated(
      api.post(
        "/v1/account/orders/" + encodeURIComponent(reference) + "/reorder",
        {},
        { auth: true },
      ),
      z.object({
        message: z.string(),
        available: z.array(
          z.object({
            slug: z.string(),
            name: z.string(),
            price_kes: moneyValue,
            image_url: z.string().nullable(),
            quantity: z.number().int().min(1).max(20),
            configuration: selectionSchema,
          }),
        ),
        unavailable: z.array(
          z.object({ product_name: z.string(), reason: z.string() }),
        ),
      }),
    ),
  favourites: () =>
    validated(
      api.get("/v1/account/saved/cakes", { auth: true }),
      z.array(
        z.object({
          slug: z.string(),
          name: z.string(),
          image_url: z.string().nullable(),
          price_kes: moneyValue,
          in_stock: z.boolean(),
        }),
      ),
    ),
  favourite: (slug: string, saved: boolean) =>
    saved
      ? api.delete("/v1/account/saved/cakes/" + encodeURIComponent(slug), {
          auth: true,
        })
      : api.put(
          "/v1/account/saved/cakes/" + encodeURIComponent(slug),
          {},
          { auth: true },
        ),
  redeem: (points: number, key: string) =>
    validated(
      api.post(
        "/v1/account/rewards/redeem",
        { points },
        { auth: true, headers: { "Idempotency-Key": key } },
      ),
      z.object({
        redeemed_points: z.number(),
        wallet_credit: moneyValue,
        currency: z.literal("KES"),
      }),
    ),
  moments: () =>
    validated(
      api.get("/v1/account/moments", { auth: true }),
      z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          relationship: z.string(),
          occasion: z.string(),
          event_date: z.string(),
          reminder_days: z.array(z.number()),
          notes: z.string().nullable(),
        }),
      ),
    ),
  saveMoment: (input: {
    name: string;
    relationship: string;
    occasion: string;
    event_date: string;
    reminder_days: number[];
  }) => api.post("/v1/account/moments", input, { auth: true }),
  deleteMoment: (id: string) =>
    api.delete("/v1/account/moments/" + encodeURIComponent(id), { auth: true }),
  messages: (ref: string) =>
    validated(
      api.get(
        "/v1/account/orders/" + encodeURIComponent(ref) + "/delivery/messages",
        { auth: true },
      ),
      z.array(
        z.object({
          id: z.string(),
          sender_role: z.string(),
          body: z.string(),
          created_at: z.string(),
        }),
      ),
    ),
  sendMessage: (ref: string, body: string) =>
    api.post(
      "/v1/account/orders/" + encodeURIComponent(ref) + "/delivery/messages",
      { body },
      { auth: true },
    ),
};
export const payments = {
  // Existing Safaricom / Flutterwave provider boundary. Never send a client total.
  create: (
    input: {
      method: "mpesa" | "card" | "wallet";
      checkout: CheckoutInput;
      customer: { email: string; phone: string; name: string };
      delivery_address?: {
        line1: string;
        area: string;
        city: string;
        notes?: string;
      };
    },
    key: string,
  ) =>
    validated(
      api.post("/v1/payments/intents", input, {
        auth: true,
        headers: { "Idempotency-Key": key },
        timeoutMs: 45000,
      }),
      paymentSchema,
    ),
  status: (id: string, secret: string) =>
    validated(
      api.get("/v1/payments/intents/" + encodeURIComponent(id), {
        headers: { "X-Payment-Secret": secret },
      }),
      paymentStatusSchema,
    ),
};
