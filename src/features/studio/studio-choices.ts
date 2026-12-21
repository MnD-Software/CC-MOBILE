import { decorKind, numberCandleDigit } from "./diy-spec";

/** Uniced variants stay in Shop; a painted DIY cake needs an iced SKU. */
export function icedVariants<T extends { attributes?: unknown }>(
  variants: T[],
): T[] {
  return variants.filter(
    (variant) =>
      !(
        Array.isArray(variant.attributes) &&
        variant.attributes.some(
          (a) =>
            a &&
            /cream|icing|finish/i.test(String(a.name || a.attribute || "")) &&
            /^(?:without[-_ ]cream|no[-_ ](?:cream|icing)|uniced)$/i.test(
              String(a.value || ""),
            ),
        )
      ),
  );
}

/** Exclude Mud Cake only from new DIY selections, including search results. */
export function diyFlavours<
  T extends {
    name: string;
    slug: string;
    attributes?: unknown;
    variants: T[];
  },
>(items: T[]) {
  return items.flatMap((item) => {
    if (
      /(?:^|[^a-z])mud[\s_-]*cake(?:s)?(?:$|[^a-z])/i.test(
        `${item.name} ${item.slug}`,
      )
    )
      return [];
    const variants = icedVariants(item.variants ?? []);
    if (
      (item.variants?.length && !variants.length) ||
      !icedVariants([item]).length
    )
      return [];
    return [{ ...item, variants }];
  });
}

export function flavourPrice(item: {
  price_minor: number;
  variants?: { price_minor: number }[];
}) {
  if (!item.variants?.length) return item.price_minor;
  return Math.min(...item.variants.map((variant) => variant.price_minor));
}

/** A generic candle SKU supplies each digit; a product photo is not stock data. */
export function numberCandleChoices<
  T extends { name: string; image: string | null },
>(items: T[]) {
  const choices = new Map<string, T>();
  for (const item of items) {
    if (decorKind(item.name) !== "number") continue;
    const named = item.name.match(
      /(?:number\s*candles?\s*[-:#]?\s*(\d)\b|\b(\d)\s*number\s*candles?)/i,
    );
    if (named) choices.set(named[1] ?? named[2], item);
  }
  for (const item of items) {
    if (/^number\s*candles?$/i.test(item.name.trim())) {
      for (const digit of "0123456789")
        if (!choices.has(digit)) choices.set(digit, item);
    } else {
      const digit = numberCandleDigit(item);
      if (digit && !choices.has(digit)) choices.set(digit, item);
    }
  }
  return choices;
}
