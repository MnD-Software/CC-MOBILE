require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  matchesShopSelection,
  shopDepartments,
  departmentForCategory,
  hasPhotoDepartment,
  departmentPhoto,
} = require("../src/features/commerce/shop-departments.ts");
const product = (name, categories, description = "", attributes = []) => ({
  name,
  images: [{ src: "cake.jpg" }],
  categories: categories.map((id) => ({ id, name: "" })),
  description,
  short_description: "",
  attributes,
});
test("Cookies and Accessories open their photo departments from either picker", () => {
  const fs = require("node:fs");
  const previous = require.extensions[".webp"];
  require.extensions[".webp"] = (module, filename) => {
    const bytes = fs.readFileSync(filename);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    module.exports = filename;
  };
  try {
    for (const [category, name, photo] of [
      [109, "accessories", "party-mask.webp"],
      [111, "cookies", "butter-cookies.webp"],
    ]) {
      assert.equal(hasPhotoDepartment(category), true);
      assert.equal(departmentForCategory(category), name);
      const item = shopDepartments.find((d) => d.id === name);
      assert.ok(departmentPhoto(item).endsWith(photo));
    }
    assert.equal(hasPhotoDepartment(110), true);
    assert.equal(hasPhotoDepartment(229), false);
  } finally {
    if (previous) require.extensions[".webp"] = previous;
    else delete require.extensions[".webp"];
  }
});

test("all browse filters omit products without real photos", () => {
  const department = shopDepartments.find((item) => item.id === "accessories");
  const photographed = {
    ...product("Birthday Hats", [109]),
    images: [{ src: "hats.jpg" }],
  };
  const missing = { ...product("Party Plates", [109]), images: [] };
  for (const src of [
    "",
    " ",
    "https://example.com/placeholder.jpg",
    "no_image.png",
  ]) {
    assert.equal(
      matchesShopSelection(
        { ...product("Chocolate cake", [170]), images: [{ src }] },
        "all",
        "all",
      ),
      false,
    );
  }
  const filter = department.filters[0].id;
  assert.equal(matchesShopSelection(photographed, department.id, filter), true);
  assert.equal(matchesShopSelection(missing, department.id, filter), false);
  assert.equal(matchesShopSelection(missing, department.id, "all"), false);
  assert.equal(
    matchesShopSelection(
      { ...photographed, images: [{ src: " " }] },
      department.id,
      filter,
    ),
    false,
  );
});

test("flavour and cake-base filters cannot leak other pound cakes or signatures", () => {
  assert.equal(
    matchesShopSelection(
      product("Vanilla Pound Cake", [170]),
      "vanilla",
      "pound",
    ),
    true,
  );
  assert.equal(
    matchesShopSelection(
      product("Chocolate Orange", [170]),
      "vanilla",
      "pound",
    ),
    false,
  );
  assert.equal(
    matchesShopSelection(
      product("Chocolate Orange", [170]),
      "chocolate",
      "pound",
    ),
    true,
  );
  assert.equal(
    matchesShopSelection(
      product("Milk Chocolate", [168, 229]),
      "signature",
      "chocolate",
    ),
    true,
  );
  assert.equal(
    matchesShopSelection(
      product("Milk Chocolate", [168]),
      "signature",
      "chocolate",
    ),
    false,
  );
  assert.equal(
    matchesShopSelection(
      product("Vanilla sponge", [169]),
      "signature",
      "vanilla",
    ),
    false,
  );
});
test("prep-time and cupcake filters require published evidence", () => {
  assert.equal(
    matchesShopSelection(product("Cheesecake", [171]), "cheesecakes", "24"),
    false,
  );
  assert.equal(
    matchesShopSelection(
      product("Cheesecake", [171], "", [
        { name: "Preparation time", terms: [{ name: "48 hours" }] },
      ]),
      "cheesecakes",
      "48",
    ),
    true,
  );
  assert.equal(
    matchesShopSelection(
      product("Cheesecake", [171], "48 hours"),
      "cheesecakes",
      "24",
    ),
    false,
  );
  assert.equal(
    matchesShopSelection(
      product("Assorted (Plain)", [110]),
      "cupcakes",
      "plain",
    ),
    true,
  );
  assert.equal(
    matchesShopSelection(
      product("Assorted (Frosted)", [110]),
      "cupcakes",
      "plain",
    ),
    false,
  );
  assert.equal(
    matchesShopSelection(
      product("Custom Cupcakes", [110]),
      "cupcakes",
      "filled",
    ),
    false,
  );
});

test("opening a category shows its whole range before applying flavour subfilters", () => {
  const signature = product("Signature Chocolate", [229, 168]);
  assert.equal(matchesShopSelection(signature, "signature", "all"), true);
  assert.equal(matchesShopSelection(signature, "signature", "vanilla"), false);
  assert.equal(
    matchesShopSelection(product("Signature cake", [229]), "signature", "all"),
    true,
  );
  for (const id of ["vanilla", "chocolate", "signature"])
    assert.equal(shopDepartments.find((d) => d.id === id).filters[0].id, "all");
  assert.equal(
    shopDepartments.find((d) => d.id === "all").categories.length,
    0,
  );
  assert.equal(
    matchesShopSelection(product("Floral cake", [249]), "all", "all"),
    true,
  );
});

test("custom and pound retain their categories while Deals & Steals includes offers", () => {
  for (const [category, department] of [
    [123, "custom"],
    [170, "pound"],
    [206, "deals"],
  ]) {
    assert.equal(departmentForCategory(category), department);
    assert.deepEqual(
      shopDepartments.find((d) => d.id === department).categories,
      department === "deals" ? [206, 98] : [category],
    );
    assert.equal(
      matchesShopSelection(product("Cake", [category]), department, "all"),
      true,
    );
    assert.equal(
      matchesShopSelection(product("Other cake", [229]), department, "all"),
      false,
    );
  }
  assert.equal(
    matchesShopSelection(product("Other offer", [98]), "deals", "all"),
    true,
  );
});

test("All cakes excludes cookies and accessories including old cached uncategorized records", () => {
  for (const accessory of [
    product("Party Popper Small", [109]),
    product("Number Candles", []),
    product("Face Mask", []),
  ]) {
    assert.equal(matchesShopSelection(accessory, "all", "all"), false);
    assert.equal(matchesShopSelection(accessory, "accessories", "all"), true);
  }
  assert.equal(departmentForCategory(111), "cookies");
  assert.equal(
    matchesShopSelection(product("Butter Cookies", [111]), "all", "all"),
    false,
  );
  assert.equal(
    matchesShopSelection(product("Butter Cookies", [111]), "cookies", "all"),
    true,
  );
  for (const cake of [
    product("Colorful Balloons Car Cake", [267]),
    product("Cookies and Cream Cake", [229]),
  ]) {
    assert.equal(matchesShopSelection(cake, "all", "all"), true);
    assert.equal(matchesShopSelection(cake, "accessories", "all"), false);
    assert.equal(matchesShopSelection(cake, "cookies", "all"), false);
  }
});

test("product units preserve cookie packs, accessory items and the Pink Simba package cake weight", () => {
  const {
    catalogueSelectionSize,
  } = require("../src/features/commerce/catalogue-kind.ts");
  const { selectionSchema } = require("../src/features/commerce/contracts.ts");
  for (const [name, categories, expected] of [
    ["Butter Cookies", [111], "Pack"],
    ["Custom Cupcakes (6 per pack)", [110], "Pack"],
    ["Assorted Cupcakes (Plain)", [110], "Pack"],
    ["Number Candles", [], "Item"],
    ["Pink Simba School Birthday Party", [123, 206], "3kg"],
    ["Car Cake 5kg", [267], "5kg"],
  ]) {
    const value = catalogueSelectionSize({
      ...product(name, categories),
      slug: name,
    });
    assert.equal(value, expected);
    assert.equal(
      selectionSchema.parse({ size: value, message: "", add_ons: [] }).size,
      expected,
    );
  }
});

test("cupcakes stay in their department and never appear in All cakes", () => {
  const cupcakes = shopDepartments.find((d) => d.id === "cupcakes");
  assert.equal(departmentForCategory(110), cupcakes.id);
  assert.deepEqual(
    cupcakes.filters.map((f) => f.id),
    ["all", "4", "6", "frosted", "custom"],
  );
  const assorted = product("Assorted &#8211; 4 per Pack (Frosted)", [110]);
  assert.equal(matchesShopSelection(assorted, "cupcakes", "4"), true);
  assert.equal(matchesShopSelection(assorted, "cupcakes", "6"), false);
  assert.equal(
    matchesShopSelection(
      product("Custom Cupcakes (6 per Pack)", [110]),
      "cupcakes",
      "custom",
    ),
    true,
  );
  for (const entry of [
    product("Vanilla Cupcakes", [110]),
    product("Chocolate cupcakes", []),
  ]) {
    assert.equal(matchesShopSelection(entry, "all", "all"), false);
  }
  assert.equal(
    matchesShopSelection(product("Vanilla Cupcakes", [110]), "cupcakes", "all"),
    true,
  );
});
