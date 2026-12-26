import { catalogueKind } from "./catalogue-kind";
import { type StoreProduct, productPrice } from "./contracts";
import { egglessIds, fitsPlan, type CakePlan } from "./shopping-tools";
import { cakeSizes } from "../celebrations/planning";

export function rankedMatches(
  products: StoreProduct[],
  plan: CakePlan,
  now = Date.now(),
  prices?: Record<string, number>,
) {
  const words = [
    ...new Set(
      [plan.occasion, plan.preference]
        .join(" ")
        .toLowerCase()
        .match(/[a-z0-9]{3,}/g),
    ),
  ];
  const score = (p: StoreProduct) => {
    const text = [
      p.name,
      p.slug,
      ...p.categories.map((c) => c.name),
      ...p.attributes.flatMap((a) => a.terms.map((t) => t.name)),
    ]
      .join(" ")
      .toLowerCase();
    return (
      words.filter((w) => text.includes(w)).length * 10 +
      Number(!!p.images[0]?.src)
    );
  };
  return products
    .filter((p) => fitsPlan(p, plan, now))
    .filter(
      (p) =>
        !prices ||
        (!plan.guests && !plan.eggless) ||
        planPrice(p, plan, prices) != null,
    )
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.p);
}

export function planPrice(
  product: StoreProduct,
  plan: CakePlan,
  prices?: Record<string, number>,
) {
  const starting = productPrice(product);
  if (!prices || !product.variations.length) return starting;
  const eligible = plan.eggless ? new Set(egglessIds(product)) : null;
  if (!plan.guests) {
    if (!eligible) return starting;
    const values = Array.from(eligible, (id) => prices[id]).filter(
      (price) => price > 0 && price <= (plan.budgetKes ?? Infinity),
    );
    return values.length ? Math.min(...values) : null;
  }
  const valid = cakeSizes(product).flatMap((size) => {
    if (size.kg == null || !size.serves) return [];
    const portions = size.serves.match(/\d+/g)?.map(Number) ?? [];
    if (!portions.some((n) => n >= plan.guests)) return [];
    return sizeIds(product, size.kg)
      .filter((id) => !eligible || eligible.has(id))
      .map((id) => prices[id])
      .filter((price) => price > 0 && price <= (plan.budgetKes ?? Infinity));
  });
  return valid.length ? Math.min(...valid) : null;
}
export function suggestedExtras(products: StoreProduct[], remaining?: number) {
  const kinds = new Set<string>();
  const first: StoreProduct[] = [],
    rest: StoreProduct[] = [];
  for (const p of products) {
    const price = productPrice(p),
      kind = catalogueKind(p);
    if (
      !p.images[0]?.src ||
      !p.is_in_stock ||
      !p.is_purchasable ||
      p.payment_test ||
      price == null ||
      price <= 0 ||
      (remaining != null && price > remaining)
    )
      continue;
    (kinds.has(kind) ? rest : first).push(p);
    kinds.add(kind);
  }
  return [...first, ...rest];
}
export function sizeIds(product: StoreProduct, kg: number) {
  return product.variations
    .filter((v) =>
      v.attributes.some((a) => {
        if (!/size|weight|kilogram/i.test(a.name)) return false;
        const weight = a.value?.match(
          /(?:^|[^\d])(\d+(?:[.-]\d+)?)\s*(kg|g)\b/i,
        );
        return (
          !!weight &&
          Number(weight[1].replace("-", ".")) /
            (weight[2].toLowerCase() === "g" ? 1000 : 1) ===
            kg
        );
      }),
    )
    .map((v) => v.id);
}
export function guestCost(
  product: StoreProduct,
  kg: number,
  prices: Map<number, number>,
) {
  const sizes = cakeSizes(product);
  const counts = [
    ...new Set(sizes.filter((s) => s.kg === kg).map((s) => s.serves)),
  ];
  if (
    counts.length !== 1 ||
    !counts[0] ||
    !/^\d+$/.test(counts[0]) ||
    !Number(counts[0])
  )
    return null;
  const candidates = product.variations.length
    ? sizeIds(product, kg).map((id) => prices.get(id))
    : sizes.length === 1
      ? [productPrice(product)]
      : [];
  const valid = candidates.filter((v): v is number => v != null && v > 0);
  return valid.length
    ? Math.ceil(Math.min(...valid) / Number(counts[0]))
    : null;
}
