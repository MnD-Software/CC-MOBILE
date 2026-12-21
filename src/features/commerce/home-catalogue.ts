import { plainText, productPrice, type StoreProduct } from "./contracts";
import { catalogueKind, isPinkSimbaPackage } from "./catalogue-kind";
import { browseSearchIdeas } from "./search-intelligence";

export function searchPhoto(product: StoreProduct) {
  return product.images?.find((image) => image.src.trim())?.src;
}

type SearchIdea = { name: string; product?: StoreProduct; image?: string };

export function cakeSearchIdeas(
  products: readonly StoreProduct[],
  query = "",
): SearchIdea[] {
  const names = new Map<string, SearchIdea>();
  const prefix = query.trim().toLowerCase();
  for (const product of products) {
    if (
      !product.is_in_stock ||
      !product.is_purchasable ||
      isPinkSimbaPackage(product) ||
      catalogueKind(product) !== "cake"
    )
      continue;
    const name = plainText(product.name)
      .replace(/\s*[-–·]?\s*OFFERS?\s*$/i, "")
      .trim();
    if (!name || name.length > 42 || /\b(package|bundle|combo)\b/i.test(name))
      continue;
    const key = name.toLowerCase();
    if (prefix && !key.split(/\s+/).some((word) => word.startsWith(prefix)))
      continue;
    const image = searchPhoto(product);
    if (!names.has(key) || (!names.get(key)?.image && image))
      names.set(key, { name, product, image });
    if (names.size === 8) break;
  }
  if (!names.size && !prefix)
    return browseSearchIdeas.map((name) => ({ name }));
  const ideas = [...names.values()];
  const illustrated = ideas.filter((idea) => idea.image);
  return illustrated.length ? illustrated : ideas;
}

// One extra page on either side allows a single forward/backward swipe at the seam.
export function loopPages<T>(items: readonly T[]) {
  return items.length > 1
    ? [items[items.length - 1], ...items, items[0]]
    : items;
}

export function carouselPosition(offset: number, width: number, count: number) {
  if (count < 2 || width <= 0) return { index: 0, reset: null };
  const page = Math.max(0, Math.min(count + 1, Math.round(offset / width)));
  const index = (page - 1 + count) % count;
  return { index, reset: page === index + 1 ? null : (index + 1) * width };
}

/** Category membership is separate from app stock and payment availability. */
export function isDealsAndSteals(product: StoreProduct) {
  return product.categories.some(
    (category) =>
      category.id === 206 ||
      category.slug === "deals-and-steals" ||
      plainText(category.name).toLowerCase().replace(/&/g, "and") ===
        "deals and steals",
  );
}

/** Only real Deals & Steals records belong in this carousel. */
export function dealCarouselProducts(products: readonly StoreProduct[]) {
  return products
    .filter(
      (product) => isDealsAndSteals(product) && productPrice(product) !== null,
    )
    .sort(
      (a, b) =>
        // Pink Simba closes the carousel, even if its title names a flavour.
        Number(isPinkSimbaPackage(a)) - Number(isPinkSimbaPackage(b)) ||
        Number(
          !/caramel|chocolate|vanilla|velvet|forest|strawberry|blueberry|lemon|coffee|biscoff|lotus/i.test(
            a.name,
          ),
        ) -
          Number(
            !/caramel|chocolate|vanilla|velvet|forest|strawberry|blueberry|lemon|coffee|biscoff|lotus/i.test(
              b.name,
            ),
          ),
    );
}

export function carouselProductTitle(product: StoreProduct) {
  const name = plainText(product.name)
    .replace(/\s*[-–·]?\s*OFFERS?\s*$/i, "")
    .trim();
  const flavours = product.attributes
    .filter((a) => /flavou?r/i.test(a.name))
    .flatMap((a) => a.terms.map((t) => plainText(t.name)));
  return flavours.length === 1 &&
    !name.toLowerCase().includes(flavours[0].toLowerCase())
    ? `${flavours[0]} · ${name}`
    : name;
}
