import { bagLineSchema, lineKey, type BagLine } from "./contracts";

// Studio extras are individually priced inventory lines. The API verifies
// their category against the catalogue when it prices the whole bag.
export function fitsBag(lines: BagLine[]) {
  return (
    lines.length <= 30 || lines.filter((line) => !line.diy_extra).length <= 30
  );
}

/** A cake and its extras enter the bag together, or nothing changes. */
export function appendBagBundle(
  current: BagLine[],
  additions: BagLine[],
): BagLine[] | null {
  if (!additions.length) return null;
  const result = current.map((line) => ({ ...line }));
  for (const raw of additions) {
    const parsed = bagLineSchema.safeParse(raw);
    if (!parsed.success) return null;
    const line = parsed.data;
    const key = lineKey(line.slug, line.selection);
    const index = result.findIndex((item) => item.key === key);
    const quantity = line.quantity + (index < 0 ? 0 : result[index].quantity);
    if (quantity > 20) return null;
    if (index < 0) result.push({ ...line, key });
    else result[index] = { ...line, key, quantity };
  }
  return fitsBag(result) ? result : null;
}
