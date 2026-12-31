require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { tokens } = require("../src/theme/tokens.ts");
const { darkColors, contrastColors } = require("../src/theme/appearance.ts");
const {
  memberBarcode,
  barcodeModules,
  membershipPalette,
  membershipCardPalette,
} = require("../src/features/account/member-card.ts");
function luminance(hex) {
  const c = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
test("small text and feedback remain readable on light and dark surfaces", () => {
  for (const colors of [tokens.color, darkColors])
    for (const fg of [
      "ink",
      "cocoa",
      "muted",
      "mutedSoft",
      "brandStrong",
      "success",
      "warning",
      "error",
    ])
      for (const bg of ["background", "surface", "surfaceRaised"])
        assert.ok(
          contrast(colors[fg], colors[bg]) >= 4.5,
          `${fg}/${bg}: ${contrast(colors[fg], colors[bg])}`,
        );
  assert.ok(contrast("#FFFFFF", tokens.color.brandStrong) >= 4.5);
});
test("Android Gold has distinct metallic stops and readable ink across the face", () => {
  const card = membershipCardPalette("gold", "android", false);
  assert.equal(card.gradient.length, card.locations.length);
  assert.ok(card.gradient.length > 3);
  assert.equal(card.locations[0], 0);
  assert.equal(card.locations.at(-1), 1);
  card.gradient.forEach((colour, i) => {
    if (i) assert.ok(card.locations[i] > card.locations[i - 1]);
    for (const text of [card.ink, card.muted])
      assert.ok(contrast(colour, text) >= 4.5);
  });
  assert.deepEqual(
    membershipCardPalette("Gold", "ios", false).gradient,
    membershipPalette("Gold").gradient,
  );
  assert.deepEqual(
    membershipCardPalette("Gold", "android", true).gradient,
    membershipPalette("Gold").gradient,
  );
});
test("branch barcode preserves exact UUID identity and includes quiet zones", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  const code = memberBarcode(id);
  assert.equal(
    code,
    "CC1:" + Buffer.from(id.replaceAll("-", ""), "hex").toString("base64url"),
  );
  assert.equal(code.length, 26);
  const modules = barcodeModules(code);
  assert.match(modules, /^0{10}1[01]+10{10}$/);
  assert.throws(() => memberBarcode("not-a-member"));
  assert.notDeepEqual(membershipPalette("Silver"), membershipPalette("Gold"));
});

test("filled actions retain readable labels in both appearances and high contrast strengthens text and edges", () => {
  for (const [base, dark] of [
    [tokens.color, false],
    [darkColors, true],
  ]) {
    assert.ok(contrast(base.action, base.onAction) >= 4.5);
    const enhanced = contrastColors(base, dark);
    for (const background of ["surface", "surfaceRaised", "background"]) {
      for (const foreground of ["ink", "muted", "mutedSoft"])
        assert.ok(
          contrast(enhanced[foreground], enhanced[background]) >= 7,
          `${foreground}/${background}`,
        );
      assert.ok(contrast(enhanced.border, enhanced[background]) >= 3);
    }
    assert.equal(enhanced.glass, base.surface);
  }
});

test("key text pairs keep contrast under approximate warm colour shifts", () => {
  // Stress cases only: these matrices do not reproduce an iPhone's calibrated display.
  const warm = (hex, green, blue) =>
    "#" +
    hex
      .slice(1)
      .match(/../g)
      .map((channel, index) =>
        Math.round(parseInt(channel, 16) * [1, green, blue][index])
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  for (const base of [tokens.color, darkColors]) {
    for (const [green, blue] of [
      [1, 1],
      [0.96, 0.86],
      [0.9, 0.7],
    ]) {
      for (const fg of [
        "ink",
        "muted",
        "mutedSoft",
        "brandStrong",
        "success",
        "error",
      ]) {
        assert.ok(
          contrast(
            warm(base[fg], green, blue),
            warm(base.surfaceRaised, green, blue),
          ) >= 4.5,
          fg,
        );
      }
      assert.ok(
        contrast(
          warm(base.action, green, blue),
          warm(base.onAction, green, blue),
        ) >= 4.5,
      );
    }
  }
});

test("personal Club tier backgrounds keep body text readable in both themes", () => {
  const {
    membershipSurface,
  } = require("../src/features/account/member-card.ts");
  for (const colors of [tokens.color, darkColors]) {
    for (const tier of ["Bronze", "Silver", "Gold", "Diamond", "Platinum"]) {
      const background = membershipSurface(tier, colors.background);
      assert.notEqual(background, colors.background);
      for (const foreground of [colors.ink, colors.muted])
        assert.ok(
          contrast(foreground, background) >= 4.5,
          `${tier}: ${foreground} on ${background}`,
        );
    }
  }
});

test("full Club palettes visibly follow tiers while preserving readable text", () => {
  const {
    membershipPagePalette,
  } = require("../src/features/account/member-card.ts");
  for (const dark of [false, true])
    for (const tier of ["Bronze", "Silver", "Gold", "Diamond", "Platinum"]) {
      const page = membershipPagePalette(tier, dark);
      for (const surface of [page.background, page.surface, page.surfaceRaised])
        for (const foreground of [page.ink, page.muted, page.brandStrong])
          assert.ok(
            contrast(foreground, surface) >= 4.5,
            `${tier} ${dark}: ${foreground} on ${surface}`,
          );
      assert.ok(contrast(page.onAction, page.action) >= 4.5);
    }
  const gold = membershipPagePalette("Gold", false);
  assert.notEqual(
    gold.background,
    membershipPagePalette("Silver", false).background,
  );
  assert.deepEqual(gold, membershipPagePalette("gold", false));
  assert.ok(
    parseInt(gold.background.slice(1, 3), 16) -
      parseInt(gold.background.slice(5, 7), 16) >
      70,
    "Gold must be visibly gold, not white with a tiny tint",
  );
});

test("primary actions keep the same Cake City pink and contrast at every size", () => {
  assert.equal(tokens.color.action, darkColors.action);
  for (const palette of [tokens.color, darkColors]) {
    assert.ok(contrast(palette.onAction, palette.action) >= 4.5);
    assert.ok(contrast(palette.brandStrong, palette.brandLight) >= 4.5);
    assert.ok(contrast(palette.mutedSoft, palette.surfaceTint) >= 4.5);
  }
});
