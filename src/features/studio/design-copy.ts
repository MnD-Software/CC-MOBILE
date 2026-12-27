import { fromByteArray, toByteArray } from "base64-js";
import { z } from "zod";

const id = z.string().regex(/^[1-9]\d{0,14}$/);
const color = z.string().regex(/^#[\da-f]{6}$/i);
const text = (n: number) =>
  z
    .string()
    .max(n)
    .refine((s) => !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s));
const copy = z.tuple([
  text(180),
  id,
  id.nullable(),
  z.array(id).max(32),
  z.array(color).min(1).max(3),
  color,
  z.enum(["round", "square"]),
  z.enum(["1", "2", "3"]),
  z.enum(["soft", "hard"]),
  z.enum(["rosettes", "shells", "pearls", "ribbon", "clean"]),
  text(24),
  z.string().regex(/^\d{0,3}$/),
  text(32),
]);

// A copy is a recipe, never an order or a reference to the sender's account.
export function designCode(draft: {
  name: string;
  message: string;
  selections: Record<string, string[]>;
}) {
  const s = draft.selections;
  const data = copy.parse([
    draft.name,
    s.cake?.[0],
    s.variant?.[0] ?? null,
    s.extras ?? [],
    s.tier_colours?.length ? s.tier_colours : s.colour,
    s.accent?.[0] ?? "#FFFFFF",
    s.shape?.[0] ?? "round",
    s.tiers?.[0] ?? "1",
    s.icing?.[0] ?? "soft",
    s.border?.[0] ?? "rosettes",
    s.topper?.[0] ?? "",
    s.number?.[0] ?? "",
    draft.message,
  ]);
  const bytes = encodeURIComponent(JSON.stringify(data)).replace(
    /%([0-9a-f]{2})/gi,
    (_, hex) => String.fromCharCode(parseInt(hex, 16)),
  );
  return (
    "CC25-" +
    fromByteArray(Uint8Array.from(bytes, (c) => c.charCodeAt(0)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "")
  );
}

export function readDesignCode(value: string) {
  if (value.length > 4096) return null;
  const raw = value.match(/(?:^|\s)CC25-([\w-]{12,3900})(?=\s|$)/)?.[1];
  if (!raw) return null;
  try {
    const bytes = toByteArray(
      raw
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(Math.ceil(raw.length / 4) * 4, "="),
    );
    const json = decodeURIComponent(
      Array.from(bytes, (b) => "%" + b.toString(16).padStart(2, "0")).join(""),
    );
    const [
      name,
      cake,
      variant,
      extras,
      colours,
      accent,
      shape,
      tiers,
      icing,
      border,
      topper,
      number,
      message,
    ] = copy.parse(JSON.parse(json));
    if (
      !name.trim() ||
      colours.length !== Number(tiers) ||
      new Set(extras).size !== extras.length
    )
      return null;
    return {
      name,
      message,
      version: "inventory-v2",
      selections: {
        cake: [cake],
        variant: variant ? [variant] : [],
        extras,
        colour: [colours[0]],
        tier_colours: colours,
        accent: [accent],
        shape: [shape],
        tiers: [tiers],
        icing: [icing],
        border: [border],
        topper: topper ? [topper] : [],
        number: number ? [number] : [],
        saved_step: ["0"],
      },
    };
  } catch {
    return null;
  }
}

type DesignSnapshot = Parameters<typeof designCode>[0];
export function changedDetails(
  original: DesignSnapshot,
  edited: DesignSnapshot,
) {
  const fields = [
    ["Flavour", "cake"],
    ["Size or finish", "variant"],
    ["Tiers", "tiers"],
    ["Shape", "shape"],
    ["Colours", "tier_colours", "accent"],
    ["Frosting", "icing", "border"],
    ["Decorations", "extras", "number", "topper"],
  ];
  const changes = fields
    .filter(([, ...keys]) =>
      keys.some((key) => {
        const values = (d: DesignSnapshot) => {
          const a = d.selections[key] ?? [];
          return JSON.stringify(key === "extras" ? [...a].sort() : a);
        };
        return values(original) !== values(edited);
      }),
    )
    .map(([name]) => name);
  if (original.message !== edited.message) changes.push("Message");
  return changes;
}
