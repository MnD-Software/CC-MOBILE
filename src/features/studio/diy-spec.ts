import { z } from "zod";

/**
 * The DIY build sheet: how the kitchen makes the purchased inventory cake.
 * The SKU (flavour + total weight) sets the price; this spec never does.
 * Tier maths mirrors backend/app/diy_spec.py so the studio, the 3D cake and
 * the kitchen always agree on sizes.
 */

export type CakeShape = "round" | "square";
export type Icing = "soft" | "hard";
export type Border = "rosettes" | "shells" | "pearls" | "ribbon" | "clean";
export type TierCount = 1 | 2 | 3;
export type TierPlan = { kg: number; width_cm: number; height_cm: number };

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const diySpecSchema = z.object({
  shape: z.enum(["round", "square"]),
  icing: z.enum(["soft", "hard"]),
  border: z.enum(["rosettes", "shells", "pearls", "ribbon", "clean"]),
  tiers: z
    .array(z.object({ colour: hex }))
    .min(1)
    .max(3),
  accent: hex,
  topper_text: z.string().max(24),
  number: z.string().regex(/^\d{0,3}$/),
  extras: z.array(z.number().int().positive()).max(13),
});
export type DiySpec = z.infer<typeof diySpecSchema>;
const planSchema = z
  .array(
    z.object({
      kg: z.number().positive(),
      width_cm: z.number().positive(),
      height_cm: z.number().positive(),
    }),
  )
  .min(1)
  .max(3);

/** Share of the purchased weight in each tier, bottom to top. */
export const TIER_SPLIT: Record<TierCount, number[]> = {
  1: [1],
  2: [0.65, 0.35],
  3: [0.5, 0.32, 0.18],
};
export const TIER_MIN_KG: Record<TierCount, number> = { 1: 0, 2: 2, 3: 3 };
export const BORDERS: Record<Icing, Border[]> = {
  soft: ["rosettes", "shells", "clean"],
  hard: ["pearls", "ribbon", "clean"],
};
export const TIER_NAMES = [
  ["Cake"],
  ["Bottom tier", "Top tier"],
  ["Bottom tier", "Middle tier", "Top tier"],
];
export const ICING_INFO: Record<Icing, { title: string; detail: string }> = {
  soft: {
    title: "Soft icing",
    detail: "Whipped cream or buttercream. Light, piped and soft to slice.",
  },
  hard: {
    title: "Hard icing",
    detail: "Fondant. A smooth, firm finish with crisp, clean edges.",
  },
};
export const BORDER_INFO: Record<Border, string> = {
  rosettes: "Piped rosettes",
  shells: "Shell border",
  pearls: "Sugar pearls",
  ribbon: "Ribbon band",
  clean: "Clean edges",
};
export const SHAPE_INFO: Record<CakeShape, string> = {
  round: "Round",
  square: "Square",
};

// Iced sponge, calibrated so a 1 kg single cake is about 20 cm across.
const DENSITY = 0.3745;
const halfUp = (value: number, places = 0) => {
  const scale = 10 ** places;
  return Math.floor(value * scale + 0.5) / scale;
};

export function tierHeightCm(totalKg: number, tiers: TierCount) {
  if (tiers === 1)
    return Math.min(
      13,
      Math.max(7.5, 8.5 + 1.6 * Math.log2(Math.max(totalKg, 0.25))),
    );
  return Math.min(
    12,
    Math.max(9, 9 + 0.8 * Math.log2(Math.max(totalKg / 2, 0.25))),
  );
}

/** Approximate weight and size of each tier, bottom first. */
export function tierPlan(
  totalKg: number,
  tiers: TierCount,
  shape: CakeShape,
): TierPlan[] {
  const height = tierHeightCm(totalKg, tiers);
  return TIER_SPLIT[tiers].map((share) => {
    const kg = totalKg * share;
    const diameter = 2 * Math.sqrt((kg * 1000) / (DENSITY * Math.PI * height));
    // A square of equal area has sides sqrt(pi)/2 of the round diameter.
    const width =
      shape === "square" ? (diameter * Math.sqrt(Math.PI)) / 2 : diameter;
    return {
      kg: halfUp(kg, 1),
      width_cm: halfUp(width),
      height_cm: halfUp(height * 2) / 2,
    };
  });
}

/** The most tiers the purchased weight supports (custom cakes start at 2 kg). */
export function maxTiers(totalKg: number | null | undefined): TierCount {
  const kg = totalKg ?? 0;
  return kg >= TIER_MIN_KG[3] ? 3 : kg >= TIER_MIN_KG[2] ? 2 : 1;
}

/** Cake City sizes say "serves-20"; otherwise ten portions per kilogram. */
export function servings(
  totalKg: number | null | undefined,
  attributes?: { value?: unknown }[] | null,
) {
  for (const attribute of attributes ?? []) {
    const match =
      typeof attribute?.value === "string" &&
      attribute.value.match(/serves?[-\s]*(\d{1,3})/i);
    if (match) return Number(match[1]);
  }
  return totalKg ? Math.round(totalKg * 10) : null;
}

export function sizeLabel(plan: TierPlan, shape: CakeShape) {
  return shape === "square"
    ? `${plan.width_cm} cm square`
    : `Ø ${plan.width_cm} cm`;
}

/** "Round · 2 tiers · Soft icing · Piped rosettes" */
export function specSummary(
  spec: Pick<DiySpec, "shape" | "icing" | "border" | "tiers">,
) {
  const count = spec.tiers.length;
  return [
    SHAPE_INFO[spec.shape],
    `${count} tier${count === 1 ? "" : "s"}`,
    ICING_INFO[spec.icing].title,
    BORDER_INFO[spec.border],
  ].join(" · ");
}

export function parseSpec(value: unknown): DiySpec | null {
  const parsed = diySpecSchema.safeParse(value);
  return parsed.success &&
    BORDERS[parsed.data.icing].includes(parsed.data.border)
    ? parsed.data
    : null;
}

export function parsePlan(value: unknown): TierPlan[] | null {
  const parsed = planSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Food-colour friendly icing shades. */
export const SWATCHES: { hex: string; name: string }[] = [
  { hex: "#FFFFFF", name: "Snow white" },
  { hex: "#FFF3D6", name: "Vanilla cream" },
  { hex: "#F7B6D2", name: "Blush pink" },
  { hex: "#EC6FA9", name: "Rose" },
  { hex: "#C2185B", name: "Raspberry" },
  { hex: "#FFC9A8", name: "Peach" },
  { hex: "#F3C958", name: "Honey gold" },
  { hex: "#FFF1A8", name: "Lemon" },
  { hex: "#B9E3DB", name: "Mint" },
  { hex: "#9CC5A1", name: "Sage" },
  { hex: "#B7D5F2", name: "Baby blue" },
  { hex: "#2F4A8A", name: "Royal blue" },
  { hex: "#CBB8E9", name: "Lilac" },
  { hex: "#7A4FA0", name: "Plum" },
  { hex: "#85523F", name: "Chocolate" },
  { hex: "#2B2330", name: "Midnight" },
];
export function swatchName(colour: string) {
  return (
    SWATCHES.find((s) => s.hex.toLowerCase() === colour.toLowerCase())?.name ??
    colour.toUpperCase()
  );
}

/** Ready-made schemes, bottom tier first; the accent is the piping/border. */
export const PALETTES: {
  name: string;
  tiers: [string, string, string];
  accent: string;
}[] = [
  {
    name: "Classic white",
    tiers: ["#FFFFFF", "#FFFFFF", "#FFFFFF"],
    accent: "#F3C958",
  },
  {
    name: "Blush ombré",
    tiers: ["#C2185B", "#EC6FA9", "#F7B6D2"],
    accent: "#FFFFFF",
  },
  {
    name: "Golden hour",
    tiers: ["#FFF3D6", "#F3C958", "#FFF3D6"],
    accent: "#F3C958",
  },
  {
    name: "Mint garden",
    tiers: ["#9CC5A1", "#B9E3DB", "#FFFFFF"],
    accent: "#FFFFFF",
  },
  {
    name: "Royal",
    tiers: ["#2F4A8A", "#B7D5F2", "#FFFFFF"],
    accent: "#F3C958",
  },
  {
    name: "Lavender dream",
    tiers: ["#7A4FA0", "#CBB8E9", "#FFFFFF"],
    accent: "#FFFFFF",
  },
  {
    name: "Chocolate & cream",
    tiers: ["#85523F", "#FFF3D6", "#85523F"],
    accent: "#FFF3D6",
  },
  {
    name: "Midnight glam",
    tiers: ["#2B2330", "#2B2330", "#2B2330"],
    accent: "#F3C958",
  },
];
/** Colours for the chosen number of tiers, bottom first. */
export function paletteColours(
  tiers: [string, string, string],
  count: TierCount,
) {
  return count === 1
    ? [tiers[0]]
    : count === 2
      ? [tiers[0], tiers[2]]
      : [...tiers];
}

export type DecorKind =
  | "classic"
  | "long"
  | "sparkler"
  | "flower"
  | "topper"
  | "number"
  | "sprinkles"
  | "balloons"
  | "party";

/** What an inventory decoration is, so the 3D cake can show it. */
export function decorKind(name: string): DecorKind {
  if (/number\s*cand/i.test(name)) return "number";
  if (/topper/i.test(name)) return "topper";
  if (/sparkl/i.test(name)) return "sparkler";
  if (/musical|flower|lotus/i.test(name)) return "flower";
  if (/long\s*cand/i.test(name)) return "long";
  if (/candle|candel/i.test(name)) return "classic";
  if (/sprinkle|hundreds|nonpareil|confetti/i.test(name)) return "sprinkles";
  if (/ballon|balloon/i.test(name)) return "balloons";
  return "party";
}

/** Balloons, hats and poppers go with the party, not on the cake. */
export const ON_CAKE = new Set<DecorKind>([
  "classic",
  "long",
  "sparkler",
  "flower",
  "topper",
  "number",
  "sprinkles",
]);

/** Number candles are one product per digit; the digit is in the photo name. */
export function numberCandleDigit(item: {
  name: string;
  image: string | null;
}) {
  if (decorKind(item.name) !== "number" || !item.image) return null;
  const match = item.image.match(/\/(\d)\.(?:jpe?g|png|webp)(?:[?#]|$)/i);
  return match ? match[1] : null;
}

/** What the 3D cake should draw for the chosen extras. */
export function decorScene(extras: { name: string }[]) {
  const kinds = new Set(extras.map((x) => decorKind(x.name)));
  return {
    candleStyle: kinds.has("sparkler")
      ? ("sparkler" as const)
      : kinds.has("long")
        ? ("long" as const)
        : kinds.has("classic")
          ? ("classic" as const)
          : null,
    flower: kinds.has("flower"),
    topper: kinds.has("topper"),
    sprinkles: kinds.has("sprinkles"),
    balloons: kinds.has("balloons"),
  };
}
