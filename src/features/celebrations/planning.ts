import {
  plainText,
  productPrice,
  type StoreProduct,
} from "@/features/commerce/contracts";

export function nextCelebration(month: number, day: number, now = new Date()) {
  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > new Date(2000, month, 0).getDate()
  )
    throw new Error("Invalid celebration date");
  const date = (year: number) =>
    new Date(
      year,
      month - 1,
      Math.min(day, new Date(year, month, 0).getDate()),
    );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisYear = date(now.getFullYear());
  return thisYear >= today ? thisYear : date(now.getFullYear() + 1);
}
// Parse only stated portions. A weight alone never establishes a guest count.
export function servingRange(value: string, explicit = false) {
  const text = plainText(value).replace(/[_–—]/g, "-");
  const match =
    text.match(
      /\b(?:serves?|servings?|portions?|feeds?)\s*[:\-]?\s*(?:up to\s*)?(\d+)(?:\s*(?:-|to)\s*(\d+))?\b/i,
    ) ??
    text.match(
      /\b(\d+)(?:\s*(?:-|to)\s*(\d+))?[\s-]*(?:guests?|people|servings?|portions?|pax)\b/i,
    ) ??
    (explicit
      ? text.match(/^\s*(\d+)(?:\s*(?:-|to)\s*(\d+))?\s*\+?\s*$/i)
      : null);
  if (!match || !Number(match[1])) return null;
  const min = Number(match[1]),
    max = Number(match[2] ?? match[1]);
  return max >= min
    ? { min, max, label: min === max ? String(min) : min + "–" + max }
    : null;
}

function sizeLabels(product: StoreProduct) {
  const groups = product.attributes.filter((a) =>
    /size|weight|kilogram/i.test(a.name),
  );
  const labels = groups
    .flatMap((a) => a.terms.map((t) => plainText(t.name).trim()))
    .filter(Boolean);
  // Some imported options only carry the serving information in the variant slug.
  for (const variant of product.variations ?? []) {
    for (const a of variant.attributes) {
      if (!a.value || !/size|weight|kilogram/i.test(a.name)) continue;
      const term = groups
        .flatMap((g) => g.terms)
        .find((t) => t.slug === a.value);
      if (!term || (!servingRange(term.name) && servingRange(a.value)))
        labels.push(a.value);
    }
  }
  return [...new Set(labels)];
}
export function cakeSizes(product: StoreProduct) {
  const labels = sizeLabels(product);
  if (!labels.length) labels.push(plainText(product.name));
  const rows = labels
    .map((label) => {
      const weight = label.match(/\b(\d+(?:\.\d+)?)\s*(kgs?|g)\b/i);
      const kg = weight
        ? Number(weight[1]) / (weight[2].toLowerCase() === "g" ? 1000 : 1)
        : null;
      return {
        kg,
        size: weight ? weight[1] + weight[2].toLowerCase() : label,
        serves: servingRange(label)?.label,
      };
    })
    .filter((row) => row.kg !== null || row.size !== plainText(product.name));
  return [
    ...new Map(
      rows
        .filter(
          (r) =>
            r.serves ||
            !rows.some((other) => other.size === r.size && other.serves),
        )
        .map((r) => [r.size + "|" + r.serves, r]),
    ).values(),
  ].sort((a, b) => (a.kg ?? Infinity) - (b.kg ?? Infinity));
}

export function confirmedServings(product: StoreProduct) {
  const counts = product.attributes
    .filter((a) => !/size|weight|kilogram/i.test(a.name))
    .flatMap((a) =>
      a.terms.map((t) =>
        servingRange(t.name, /serving|portion|people|guest|pax/i.test(a.name)),
      ),
    );
  counts.push(
    servingRange(product.name),
    ...sizeLabels(product).map((label) => servingRange(label)),
  );
  const known = counts.filter((c) => c !== null);
  if (!known.length) return null;
  const low = Math.min(...known.map((c) => c.min)),
    high = Math.max(...known.map((c) => c.max));
  return low === high ? String(low) : low + "–" + high;
}
export function planningRecommendations(
  products: StoreProduct[],
  flavour: string,
  budget: number,
  guests: number,
) {
  return products
    .filter((product) => {
      const price = productPrice(product);
      return (
        product.is_in_stock &&
        product.is_purchasable &&
        price !== null &&
        price <= budget &&
        /cake|sponge|forest|velvet|lotus|biscoff/i.test(
          `${plainText(product.name)} ${(product.categories ?? []).map((category) => category.name).join(" ")}`,
        ) &&
        !/cupcake|candle|topper|stand|\bslices?\b|\bcookies?\b/i.test(
          plainText(product.name),
        ) &&
        (flavour === "Surprise me" ||
          `${plainText(product.name)} ${product.attributes
            .filter((item) => /flavou?r|recipe/i.test(item.name))
            .flatMap((item) => item.terms.map((term) => term.name))
            .join(" ")}`
            .toLowerCase()
            .includes(flavour.toLowerCase()))
      );
    })
    .map((product) => {
      const name = plainText(product.name).toLowerCase();
      const flavours =
        `${name} ${product.attributes.map((item) => item.terms.map((term) => term.name).join(" ")).join(" ")}`.toLowerCase();
      const matches =
        flavour === "Surprise me" || flavours.includes(flavour.toLowerCase());
      const servings = confirmedServings(product);
      const numbers = servings?.match(/\d+/g)?.map(Number);
      const fits = !!numbers?.length && Math.max(...numbers) >= guests;
      return {
        product,
        score: (matches ? 10 : 0) + (fits ? 3 : 0),
        explanation: `${matches ? (flavour === "Surprise me" ? "A little inspiration" : `${flavour} pick`) : "Another flavour to explore"} · ${servings ? `${servings} servings` : "Confirm servings with the bakery"}`,
      };
    })
    .sort((a, b) => b.score - a.score || a.product.id - b.product.id)
    .slice(0, 12);
}
export function combinedPlanTotal(
  cakePrice: number | null,
  extras: StoreProduct[],
) {
  if (cakePrice === null || !Number.isFinite(cakePrice) || cakePrice < 0)
    return null;
  const prices = extras.map(productPrice);
  if (prices.some((value) => value === null)) return null;
  return (
    Math.round(
      (cakePrice + prices.reduce<number>((sum, value) => sum + value!, 0)) *
        100,
    ) / 100
  );
}

export function suggestedOrderDate(
  celebration: string,
  preparationHours: number | null,
) {
  const date = Date.parse(celebration);
  if (
    !Number.isFinite(date) ||
    preparationHours === null ||
    preparationHours < 0 ||
    !Number.isFinite(preparationHours)
  )
    return null;
  return new Date(date - preparationHours * 3600000);
}
