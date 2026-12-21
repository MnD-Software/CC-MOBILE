require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  dealCarouselProducts,
  cakeSearchIdeas,
  loopPages,
  carouselPosition,
  isDealsAndSteals,
} = require("../src/features/commerce/home-catalogue.ts");
const cake = (id, categories, available = true) => ({
  id,
  name: "Cake",
  categories: categories.map((id) => ({ id, name: "", slug: "" })),
  is_in_stock: available,
  is_purchasable: available,
  prices: {
    price: "250000",
    regular_price: "250000",
    currency_minor_unit: 2,
    currency_code: "KES",
  },
});

test("home wraps a single page in both directions with one dot per offer", () => {
  const offers = ["first", "second", "last"];
  const pages = loopPages(offers);
  assert.deepEqual(pages, ["last", ...offers, "first"]);
  for (const width of [288, 358.5, 568]) {
    for (const page of [0, 1, 2, 3, 4]) {
      const { index, reset } = carouselPosition(
        page * width,
        width,
        offers.length,
      );
      assert.equal(pages[page], offers[index]);
      if (page === 0 || page === 4) {
        assert.equal(pages[reset / width], pages[page]);
        assert.equal(reset, page === 0 ? width * 3 : width);
      } else assert.equal(reset, null);
    }
  }
  assert.deepEqual(loopPages([]), []);
  assert.deepEqual(loopPages(["only"]), ["only"]);
  assert.deepEqual(carouselPosition(0, 300, 1), { index: 0, reset: null });
});

test("search advertises distinct orderable cakes without accessories or draft packages", () => {
  const products = [
    { ...cake(1, [229]), name: "Lotus Biscoff" },
    { ...cake(2, [229]), name: "Lotus Biscoff - Offer" },
    { ...cake(3, [229], false), name: "Unavailable" },
    { ...cake(4, [109]), name: "Candles" },
    { ...cake(5, [206]), name: "Pink Simba" },
    { ...cake(6, [229]), name: "Black Forest" },
  ];
  assert.deepEqual(
    cakeSearchIdeas(products).map((idea) => idea.name),
    ["Lotus Biscoff", "Black Forest"],
  );
  assert.ok(cakeSearchIdeas([]).length > 1);
});

test("search photos, prices and navigation use the same available product", () => {
  const lotus = { ...cake(1, [229]), name: "Lotus Biscoff", images: [] };
  const pictured = {
    ...lotus,
    id: 2,
    name: "Lotus Biscoff - Offer",
    images: [{ src: "" }, { src: "lotus.jpg" }],
  };
  const forest = {
    ...cake(3, [229]),
    name: "Black Forest",
    images: [{ src: "forest.jpg" }],
  };
  const products = [
    lotus,
    pictured,
    forest,
    { ...forest, id: 4, name: "Berry", is_in_stock: false },
  ];
  const ideas = cakeSearchIdeas(products);
  assert.deepEqual(
    ideas.map(({ name, image, product }) => [name, image, product.id]),
    [
      ["Lotus Biscoff", "lotus.jpg", 2],
      ["Black Forest", "forest.jpg", 3],
    ],
  );
  assert.deepEqual(cakeSearchIdeas(products, " F "), [ideas[1]]);
  assert.deepEqual(cakeSearchIdeas(products, "z"), []);
  assert.equal(cakeSearchIdeas([lotus])[0].product, lotus);
  assert.equal(cakeSearchIdeas([])[0].product, undefined);
});

test("carousel shows Deals & Steals only, with no Signature or generic offer substitution", () => {
  const deal = cake(1, [206]),
    signature = cake(2, [229]),
    offer = cake(3, [98]);
  assert.deepEqual(
    dealCarouselProducts([signature, deal, offer]).map((p) => p.id),
    [1],
  );
  assert.deepEqual(dealCarouselProducts([signature, offer]), []);
});
test("a catalogue deal remains browsable while app ordering is disabled", () => {
  const deal = cake(1, [206], false);
  assert.deepEqual(dealCarouselProducts([deal]), [deal]);
  assert.equal(deal.is_purchasable, false);
  assert.equal(
    isDealsAndSteals({
      ...cake(2, []),
      categories: [
        { id: 900, name: "Deals &amp; Steals", slug: "deals-and-steals" },
      ],
    }),
    true,
  );
});
