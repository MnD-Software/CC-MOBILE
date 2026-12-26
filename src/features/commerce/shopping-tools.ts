import { plainText, productPrice, type StoreProduct } from "./contracts";
import { catalogueKind } from "./catalogue-kind";
import type { ShopBrowseParams } from "./shop-browse";
import { cakeSizes, confirmedServings } from "../celebrations/planning";
import { validRequestTime } from "./preparation";

export type CakePlan = {
  mode: "pickup" | "delivery";
  time: string;
  slot: string;
  guests: number;
  occasion?: string;
  preference?: string;
  eggless?: boolean;
  budgetKes?: number;
  branchId?: string;
};

export function needsDay(product: StoreProduct) {
  return product.categories.some(
    (c) =>
      c.id === 123 ||
      /(?:custom(?:ised|ized)?|inspiration|inspo|diy)[\s_-]*cakes?/i.test(
        c.slug + " " + c.name,
      ),
  );
}

export function egglessOption(value: string | null | undefined) {
  return /^(eggless|without[ -]eggs?|no[ -]eggs?)$/i.test(value?.trim() ?? "");
}
export function egglessIds(product: StoreProduct) {
  return product.variations
    .filter((v) => v.attributes.some((a) => egglessOption(a.value)))
    .map((v) => v.id);
}
export function fitsPlan(
  product: StoreProduct,
  plan: CakePlan,
  now = Date.now(),
) {
  if (
    !product.is_purchasable ||
    !product.is_in_stock ||
    product.payment_test ||
    (plan.eggless &&
      !(product.variations.length
        ? egglessIds(product).length
        : product.attributes.some((a) =>
            a.terms.some((t) => egglessOption(t.name)),
          ))) ||
    (plan.budgetKes != null &&
      (productPrice(product) ?? Infinity) > plan.budgetKes) ||
    catalogueKind(product) !== "cake" ||
    !validRequestTime(plan.time, needsDay(product), now)
  )
    return false;
  if (!plan.guests) return true;
  const counts = confirmedServings(product)?.match(/\d+/g)?.map(Number) ?? [];
  return counts.some((count) => count >= plan.guests);
}

export function cakeFacts(product: StoreProduct) {
  const attr = (match: RegExp) =>
    product.attributes
      .filter((a) => match.test(a.name))
      .flatMap((a) => a.terms.map((t) => plainText(t.name)))
      .join(", ");
  const options = cakeSizes(product);
  const sizes =
    options.length > 1 && options.every((o) => o.kg !== null)
      ? options[0].kg + "–" + options[options.length - 1].kg + " kg"
      : options.length > 2
        ? options.length + " sizes"
        : options.map((o) => o.size).join(" · ");
  const flavour = attr(/flavou?r|recipe|sponge/i);
  return {
    flavour:
      flavour ||
      plainText(product.name).replace(/\s*[-?]?\s*\d+(\.\d+)?\s*kg$/i, ""),
    sizes: sizes || "Ask bakery",
    serves: confirmedServings(product) || "Ask bakery",
    prep: needsDay(product) ? "24 h minimum" : "Check time",
  };
}

// Align identical weights even when one catalogue uses grams and the other kilograms.
export function compareWeights(pair: StoreProduct[]) {
  const options = pair.map(cakeSizes);
  const weights = [
    ...new Set(
      options.flatMap((rows) =>
        rows.flatMap((row) => (row.kg === null ? [] : [row.kg])),
      ),
    ),
  ].sort((a, b) => a - b);
  return weights.map((kg) => ({
    kg,
    label: kg < 1 ? Math.round(kg * 1000) + " g" : kg + " kg",
    columns: options.map((rows) => {
      const matching = rows.filter((row) => row.kg === kg);
      if (!matching.length)
        return rows.some((r) => r.kg !== null) ? "Not listed" : "Check size";
      const counts = [
        ...new Set(matching.flatMap((row) => (row.serves ? [row.serves] : []))),
      ];
      return counts.length ? counts.join(" or ") : "Check servings";
    }),
  }));
}

// A cached selection is a snapshot of the last visit, never a stock reservation.
export function browseSnapshot(
  products: StoreProduct[],
  params: ShopBrowseParams,
) {
  const rows = products.filter((p) => {
    const kind = catalogueKind(p);
    const price = productPrice(p);
    return (
      (!params.categories?.length ||
        p.categories.some((c) => params.categories!.includes(c.id))) &&
      (!params.onSale || p.on_sale) &&
      (!params.excludeAccessories || kind !== "accessory") &&
      (!params.accessoriesOnly || kind === "accessory") &&
      (!params.excludeCookies || kind !== "cookie") &&
      (!params.cookiesOnly || kind === "cookie") &&
      (!params.excludeCupcakes || kind !== "cupcake") &&
      (params.minimumKes === undefined ||
        (price !== null && price >= params.minimumKes)) &&
      (params.maximumKes === undefined ||
        (price !== null && price <= params.maximumKes))
    );
  });
  if (params.sort === "name") rows.sort((a, b) => a.name.localeCompare(b.name));
  if (params.sort === "price-asc" || params.sort === "price-desc") {
    const direction = params.sort === "price-asc" ? 1 : -1;
    rows.sort((a, b) => {
      const x = productPrice(a),
        y = productPrice(b);
      return x === null
        ? Number(y !== null)
        : y === null
          ? -1
          : direction * (x - y);
    });
  }
  return rows;
}
