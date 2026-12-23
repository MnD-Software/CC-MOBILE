import JsBarcode from "jsbarcode";

const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
/** Public member identifier only; never a payment or redemption credential. */
export function memberBarcode(id: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    throw new Error("Invalid member identifier");
  const hex = id.replace(/-/g, "");
  const bytes = Array.from({ length: 16 }, (_, index) =>
    parseInt(hex.slice(index * 2, index * 2 + 2), 16),
  );
  let encoded = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index],
      b = bytes[index + 1],
      c = bytes[index + 2];
    encoded += alphabet[a >> 2] + alphabet[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) encoded += alphabet[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (c !== undefined) encoded += alphabet[c & 63];
  }
  return `CC1:${encoded}`;
}

export function barcodeModules(value: string) {
  const output: { encodings?: { data: string }[] } = {};
  JsBarcode(output, value, {
    format: "CODE128",
    displayValue: false,
    margin: 0,
  });
  return (
    "0000000000" +
    output.encodings!.map((entry) => entry.data).join("") +
    "0000000000"
  );
}

// Keep the quiet zones and edge positions while drawing one view per black bar.
export function barcodeBars(modules: string) {
  return Array.from(modules.matchAll(/1+/g), (match) => ({
    start: match.index!,
    length: match[0].length,
  }));
}

export function clubLayout(width: number, height: number) {
  const tight = width < 360 || height < 640;
  const compact = tight || width < 390 || height < 760;
  // Scale the artwork between phone widths while keeping text readable at
  // both ends. Short screens use the next smaller set of proportions.
  const span = Math.max(
    0,
    Math.min(
      1,
      (Math.min(width, height < 640 ? 350 : height < 740 ? 382 : 440) - 320) /
        110,
    ),
  );
  const size = (small: number, large: number) =>
    Math.round(small + (large - small) * span);
  return {
    compact,
    tight,
    logoWidth: size(48, 68),
    detail: size(11, 12),
    medal: size(21, 24),
    gutter: tight ? 9 : compact ? 11 : 14,
    vertical: size(6, 8),
    points: size(18, 22),
    minHeight: size(154, 180),
    barcodeHeight: size(58, 70),
    welcomeSize: tight ? 72 : compact ? 82 : 96,
  };
}

export const membershipPalettes = {
  Bronze: {
    gradient: ["#F5D9BF", "#CE9B71", "#F1D1AF"],
    ink: "#442A1A",
    muted: "#5C3D29",
    accent: "#825331",
  },
  Silver: {
    gradient: ["#F3F5F8", "#BAC3D0", "#E8EDF2"],
    ink: "#263242",
    muted: "#455365",
    accent: "#52657D",
  },
  Gold: {
    gradient: ["#FFF2BE", "#E9C36B", "#FFEDB5"],
    ink: "#49330D",
    muted: "#604B24",
    accent: "#75500F",
  },
  Diamond: {
    gradient: ["#E8FBFF", "#A7D9EF", "#D1E7FF"],
    ink: "#15384D",
    muted: "#31586F",
    accent: "#17698F",
  },
  Platinum: {
    gradient: ["#343D50", "#121A2A", "#59657B"],
    ink: "#FFFFFF",
    muted: "#E0E7F3",
    accent: "#D4E6FF",
  },
} as const;

export function membershipPalette(tier: string) {
  return (
    Object.entries(membershipPalettes).find(
      ([name]) => name.toLowerCase() === tier.toLowerCase(),
    )?.[1] ?? membershipPalettes.Silver
  );
}

// Keep the reflective stops on the card itself. Page tints and medals use
// the regular three-colour palette, including in high contrast mode.
const androidGold = {
  gradient: [
    "#FFF0BB",
    "#E9BD5E",
    "#F9D981",
    "#E3AF4C",
    "#F6D479",
    "#FFF1BE",
    "#FFEA9F",
    "#E8B955",
    "#F6D678",
  ],
  locations: [0, 0.15, 0.29, 0.47, 0.59, 0.67, 0.71, 0.86, 1],
  ink: "#392306",
  muted: "#4B300A",
  accent: "#653D06",
} as const;

export function membershipCardPalette(
  tier: string,
  platform: string,
  highContrast: boolean,
) {
  const base = membershipPalette(tier);
  return platform === "android" &&
    !highContrast &&
    base === membershipPalettes.Gold
    ? androidGold
    : // Android retains old stop positions when locations is omitted. Its
      // shader skips redraws when the position and colour counts differ.
      { ...base, locations: [0, 0.5, 1] as const };
}

export function membershipPagePalette(tier: string, dark: boolean) {
  const palette = membershipPalette(tier);
  const blend = (colour: string, target: string, weight: number) =>
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(colour.slice(i, i + 2), 16) * (1 - weight) +
            parseInt(target.slice(i, i + 2), 16) * weight,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  const metallic = palette.gradient[1];
  const light =
    tier.toLowerCase() === "platinum" ? "#B7C2D6" : palette.gradient[0];
  const accent =
    (
      {
        bronze: "#49301D",
        silver: "#283A50",
        gold: "#523704",
        diamond: "#164353",
        platinum: "#27374D",
      } as Record<string, string>
    )[tier.toLowerCase()] || "#283A50";
  return {
    background: dark
      ? blend(metallic, "#141015", 0.84)
      : blend(metallic, light, tier.toLowerCase() === "platinum" ? 0.88 : 0.32),
    surface: dark
      ? blend(metallic, "#171319", 0.86)
      : blend(light, "#FFFFFF", 0.5),
    surfaceRaised: dark ? blend(metallic, "#211B24", 0.78) : light,
    border: dark
      ? blend(metallic, "#403240", 0.6)
      : blend(metallic, "#654719", 0.22),
    ink: dark ? "#FFF8EB" : "#302313",
    muted: dark ? "#E9DCC7" : "#49351F",
    mutedSoft: dark ? "#E9DCC7" : "#49351F",
    cocoa: dark ? "#FFF8EB" : "#302313",
    brandStrong: dark
      ? tier.toLowerCase() === "platinum"
        ? "#D4E6FF"
        : palette.gradient[0]
      : accent,
    brandLight: dark ? blend(metallic, "#211B24", 0.75) : light,
    action: accent,
    onAction: "#FFFFFF",
    success: dark ? "#9CE7BD" : "#075334",
    error: dark ? "#FFABB7" : "#852039",
    warning: dark ? "#FFD890" : "#523704",
  };
}

/** Subtle tier tint preserves the current theme's readable foregrounds, including Platinum. */
export function membershipSurface(tier: string, background: string) {
  const tint = membershipPalette(tier).gradient[1];
  const blend = [1, 3, 5].map((i) =>
    Math.round(
      parseInt(background.slice(i, i + 2), 16) * 0.94 +
        parseInt(tint.slice(i, i + 2), 16) * 0.06,
    )
      .toString(16)
      .padStart(2, "0"),
  );
  return "#" + blend.join("");
}
