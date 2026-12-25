import { catalogueKind, isPinkSimbaPackage } from "./catalogue-kind";
import { isAppProductVisible, plainText, type StoreProduct } from "./contracts";
import { suggestedSearchTerm } from "./search-intelligence";

export function packSearch(query: string) {
  const term = suggestedSearchTerm(query) ?? query;
  if (/\bcupcakes?\b/i.test(term) && !/\bbento\b/i.test(term)) return "cupcake";
  if (/\bcookies?\b/i.test(term) && !/\b(?:cakes?|cream)\b/i.test(term))
    return "cookie";
  return null;
}

export function matchesSearchIntent(product: StoreProduct, search: string) {
  const query = suggestedSearchTerm(search) ?? search;
  if (!search.trim()) return true;
  if (!product.images.some((image) => image.src.trim()) || !product.name.trim())
    return false;
  const pack = packSearch(query);
  if (pack === "cupcake")
    return product.categories.some((category) => category.id === 110);
  if (pack === "cookie") return catalogueKind(product) === "cookie";
  if (
    !/\b(birthday|wedding|anniversary|baby shower|graduation|valentines?|christmas|bridal|engagement|gender reveal)\b/i.test(
      query,
    ) ||
    /\b(accessor\w*|candles?|toppers?|balloons?|cookies?|plates?|hats?|banners?|sparklers?|knives|knife|decorations?)\b/i.test(
      query,
    )
  )
    return true;
  return ["cake", "cupcake"].includes(catalogueKind(product));
}

function words(value: string) {
  return (
    plainText(value)
      .normalize("NFKD")
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? []
  );
}

// Keep spelling comparisons bounded even for pasted sentences and long SKUs.
function similar(a: string, b: string) {
  if (a.length < 4 || a.length > 24 || Math.abs(a.length - b.length) > 2)
    return false;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(
        Math.min(
          next[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + Number(a[i - 1] !== b[j - 1]),
        ),
      );
    }
    previous = next;
  }
  return previous[b.length] <= (a.length >= 6 ? 2 : 1);
}

const related: Record<string, string[]> = {
  birthday: ["celebration", "party", "custom", "signature"],
  wedding: ["bridal", "tier", "engagement"],
  anniversary: ["love", "heart", "romantic"],
  graduation: ["graduate", "celebration", "custom"],
  baby: ["shower", "reveal", "christening"],
  kids: ["children", "cartoon", "themed"],
  chocolate: ["cocoa", "truffle", "fudge", "mocha"],
  valentine: ["heart", "love", "red", "velvet"],
};

export function rankedIdeas<T>(
  items: readonly T[],
  term: string,
  labels: (item: T) => string,
) {
  const keys = words(suggestedSearchTerm(term) ?? term)
    .filter((w) => !/^(cakes?|for|a|the|and|with|my)$/.test(w))
    .slice(0, 10);
  const ranked = items
    .map((item) => {
      const tokens = [...new Set(words(labels(item)))];
      const compact = tokens.join("");
      let score = 0;
      for (const key of keys) {
        if (tokens.includes(key)) score += 10;
        else if (tokens.some((w) => w.startsWith(key))) score += 7;
        else if (key.length > 3 && compact.includes(key)) score += 6;
        else if (tokens.some((w) => similar(key, w))) score += 4;
        else if (
          Object.hasOwn(related, key) &&
          related[key].some((w) => tokens.includes(w))
        )
          score += 2;
      }
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);
  const matched = ranked.filter((row) => row.score > 0);
  return {
    related: matched.length > 0,
    items: (matched.length ? matched : ranked).map((row) => row.item),
  };
}

export function closestCakes(items: readonly StoreProduct[], term: string) {
  const kind = packSearch(term) ?? "cake";
  const cakes = items.filter(
    (p) =>
      isAppProductVisible(p) &&
      !isPinkSimbaPackage(p) &&
      p.is_in_stock &&
      p.is_purchasable &&
      catalogueKind(p) === kind &&
      p.images.some((i) => i.src.trim()) &&
      p.name.trim(),
  );
  return rankedIdeas(cakes, term, (p) =>
    [
      p.name,
      p.slug,
      ...p.categories.map((c) => c.name),
      ...(p.tags ?? []).map((tag) =>
        typeof tag === "string" ? tag : tag.name,
      ),
      ...(Array.isArray(p.keywords) ? p.keywords : [p.keywords]),
      ...p.attributes.flatMap((a) => a.terms.map((t) => t.name)),
    ].join(" "),
  );
}
