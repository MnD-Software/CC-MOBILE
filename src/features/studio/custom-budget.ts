export const CUSTOM_CAKE_MIN_KES = 7400;
export const DEFAULT_BUDGET = String(CUSTOM_CAKE_MIN_KES);
export const BUDGET_PRESETS = [DEFAULT_BUDGET, "10000", "15000"];
// Keep fine steps for everyday cakes and larger jumps for event budgets.
export function cakeBudgetChoices(current: string): number[] {
  const amounts = new Set<number>();
  let amount = CUSTOM_CAKE_MIN_KES;
  for (const [limit, step] of [
    [20_000, 100],
    [50_000, 500],
    [100_000, 1000],
    [500_000, 5000],
    [1_000_000, 10_000],
    [10_000_000, 100_000],
  ]) {
    for (; amount < limit; amount += step) amounts.add(amount);
  }
  amounts.add(10_000_000);
  if (validCakeBudget(current)) amounts.add(Number(current));
  return [...amounts].sort((a, b) => a - b);
}

export const CUSTOM_CAKE_PRICE_NOTE =
  "Custom cakes start at KES 7,400. The final price depends on your design.";

export function validCakeBudget(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    Number(value) >= CUSTOM_CAKE_MIN_KES &&
    Number(value) <= 10_000_000
  );
}

export function preferredCakeDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return "";
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : "";
}

export function customRequestDetails(
  notes: string,
  budget: string,
  date: string,
) {
  const preferred = preferredCakeDate(date);
  return [
    validCakeBudget(budget)
      ? "Budget: KES " + Number(budget).toLocaleString("en-KE")
      : "",
    preferred ? "Preferred date: " + preferred : "",
    notes.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}
