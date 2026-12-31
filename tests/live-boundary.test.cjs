const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

test("catalogue has one live mobile boundary and no bundled product fallback", () => {
  const api = read("src", "features", "commerce", "api.ts");
  const home = read("src", "features", "commerce", "HomeScreen.tsx");
  const shop = read("src", "features", "commerce", "ShopScreen.tsx");
  const product = read("src", "features", "commerce", "ProductScreen.tsx");

  assert.match(api, /\/v1\/catalogue\/products\?/);
  assert.match(api, /CATALOGUE_TIMEOUT_MS = 15_000/);
  assert.match(api, /cachedLiveCatalogueProducts/);
  assert.match(api, /rememberLiveCatalogueProducts/);
  assert.match(api, /CATALOGUE_STALE_TIME_MS = 5 \* 60_000/);
  assert.match(api, /productCache/);
  assert.match(api, /findProducts/);
  assert.match(api, /category\?: number/);
  assert.match(api, /productsByCategory/);
  assert.doesNotMatch(api, /STORE_CATEGORY_FALLBACK_URL|cakecity\.co\.ke/);
  assert.match(api, /category, perPage: 24/);

  for (const source of [home, shop, product]) {
    assert.doesNotMatch(source, /reference-catalogue|referenceCakes/);
    assert.match(source, /staleTime: CATALOGUE_STALE_TIME_MS/);
    assert.match(source, /refetchOnMount: false/);
    if (source === home) {
      assert.match(
        source,
        /refetchOnWindowFocus:[\s\S]*?query.state.status === "error" \? "always" : false/,
      );
      assert.match(source, /catalogue.data \?\? previewRows.deals/);
      assert.match(source, /signatures.data \?\? previewRows.signatures/);
    } else assert.match(source, /refetchOnWindowFocus: false/);
  }

  assert.equal(
    fs.existsSync(
      path.join(root, "src", "features", "commerce", "reference-catalogue.ts"),
    ),
    false,
  );
});

test("registration form matches the deployed email-auth contract", () => {
  const screen = read("src", "features", "auth", "AuthScreen.tsx");
  const authApi = read("src", "auth", "api.ts");

  assert.match(screen, /password\.length < 8/);
  assert.match(screen, /if \(!last\.trim\(\)\)/);
  assert.match(screen, /maxLength=\{80\}/);
  assert.match(authApi, /AUTH_TIMEOUT_MS = 45_000/);
  assert.match(authApi, /timeoutMs: AUTH_TIMEOUT_MS/);
});

test("EAS preview and production builds embed the live mobile endpoint", () => {
  const eas = JSON.parse(read("eas.json"));
  for (const profile of ["preview", "production"]) {
    assert.equal(
      eas.build[profile].env.EXPO_PUBLIC_API_URL,
      "https://cc-mobile-1.onrender.com",
    );
  }
});

test("unconnected routes fail honestly and legacy website orders retain their server contract", () => {
  const unavailable = read(
    "src",
    "components",
    "ui",
    "UnavailableExperience.tsx",
  );
  const commerce = read("src", "components", "ui", "Commerce.tsx");
  const routes = ["offers.tsx"].map((route) => read("app", route));

  assert.match(unavailable, /Browse cakes/);
  assert.match(unavailable, /does not provide yet/);
  assert.doesNotMatch(commerce, /right === undefined \? <BagButton/);

  for (const source of routes) {
    assert.match(source, /UnavailableExperience/);
    assert.doesNotMatch(source, /api\.|customerApi|shopApi|useQuery/);
  }
  assert.match(read("app", "_layout.tsx"), /OrderUpdateBanner/);

  assert.match(read("app", "addresses.tsx"), /AddressesScreen/);
  const branches = read("app", "branches.tsx");
  assert.match(branches, /pickup_stores/);
  assert.match(branches, /maps\/dir/);
  assert.match(branches, /Search branches/);
  const cart = read("app", "cart.tsx");
  const checkout = read("app", "checkout.tsx");
  const checkoutScreen = read(
    "src",
    "features",
    "commerce",
    "LegacyWebsiteCheckoutForm.tsx",
  );
  const websiteCheckout = read(
    "src",
    "features",
    "commerce",
    "website-checkout.ts",
  );
  const orders = read("src", "features", "account", "OrdersScreen.tsx");
  assert.match(cart, /CartScreen/);
  assert.match(checkout, /CheckoutScreen/);
  assert.match(
    checkoutScreen,
    /prepareWebsiteCheckoutCart\(lines, fingerprint, ownerScope\)/,
  );
  assert.match(checkoutScreen, /useMutation/);
  assert.doesNotMatch(checkoutScreen, /useQuery/);
  assert.match(checkoutScreen, /submitWebsiteCheckout/);
  assert.match(websiteCheckout, /for \(const line of lines\)/);
  assert.match(websiteCheckout, /\/cart\/add-item/);
  assert.match(websiteCheckout, /"\/checkout"/);
  assert.match(websiteCheckout, /\/order\/\$\{order\.id\}/);
  assert.match(orders, /AppOrdersScreen/);
  assert.doesNotMatch(orders, /fetchWebsiteOrder|Linking/);
  assert.doesNotMatch(cart, /UnavailableExperience/);
  assert.doesNotMatch(checkout, /UnavailableExperience/);
});

test("Club only shows real offers and has no empty coupon sync controls", () => {
  const rewards = read("src", "features", "account", "RewardsScreen.tsx");
  const checkout = read("src", "features", "commerce", "CheckoutCoupons.tsx");
  assert.match(rewards, /PromotionsShelf/);
  assert.match(rewards, /ClubMembership/);
  assert.doesNotMatch(
    rewards,
    /Coupons across your devices|Sync saved codes|Guest codes|Ready when you have a code/,
  );
  assert.match(checkout, /Enter a coupon code/);
  assert.match(checkout, /Show all available coupons/);
});

test("account hub uses authenticated and device-local data without invented account state", () => {
  const account = read("src", "features", "account", "AccountScreen.tsx");

  assert.match(account, /ProfileAvatar/);
  assert.match(account, /selectSavedSlugs/);
  assert.match(account, /state\.designs\[customer\?\.id \?\? "guest"\]/);
  assert.match(account, /tel:\+254141248648/);
  assert.match(account, /Cake City Club/);
  assert.match(account, /clubApi.overview/);
  assert.match(
    account,
    /membershipCardPalette\(\s*membership\.data\.tier,\s*Platform\.OS,\s*highContrast/,
  );
  assert.match(account, /customerApi.addresses/);
  assert.match(account, /My addresses/);
  assert.doesNotMatch(account, /accountCommerceApi|points_balance|redeem/);
});

test("catalogue browsing keeps search and bag controls outside the product scroll", () => {
  const commerce = read("src", "components", "ui", "Commerce.tsx");
  const home = read("src", "features", "commerce", "HomeScreen.tsx");
  const shop = read("src", "features", "commerce", "ShopScreen.tsx");

  assert.match(commerce, /export function CommerceBrowseHeader/);
  assert.match(commerce, /<BagButton\s*\/>/);
  assert.match(home, /<Screen\s+scroll=\{false\}[\s\S]*?<CommerceBrowseHeader/);
  assert.match(
    home,
    /<\/CommerceBrowseHeader>[\s\S]*?<HomeWelcome\s*\/>[\s\S]*?<Motion\.ScrollView\b/,
  );
  assert.equal(home.match(/<HomeWelcome\b/g)?.length, 1);
  // The home header remains static. Rewards react on the UI thread only.
  assert.match(home, /const trackPageScroll = useAnimatedScrollHandler\(/);
  assert.doesNotMatch(
    home,
    /headerCompact|updateHeader|<ScrollView\b[^>]*\bonScroll=/,
  );
  assert.deepEqual(home.match(/\bonScroll=\{\w+\}/g), [
    "onScroll={trackPageScroll}",
  ]);
  assert.match(
    home,
    /onScroll=\{Platform.OS === "web" \? trackSlide : undefined\}/,
  );
  assert.match(home, /onMomentumScrollEnd=\{\(event\) =>\s*finishSlide/);
  assert.match(commerce, /height: 44/);
  assert.match(shop, /<Screen\s+scroll=\{false\}[\s\S]*?<CommerceBrowseHeader/);
  assert.match(shop, /ref=\{searchInputRef\}/);
  assert.match(shop, /keyboardDismissMode="on-drag"/);
});

test("home puts live Deals & Steals ahead of a visual collection navigator", () => {
  const home = read("src", "features", "commerce", "HomeScreen.tsx");
  const collection = read(
    "src",
    "features",
    "commerce",
    "collection-artwork.ts",
  );
  assert.match(home, /isDealsAndSteals/);
  assert.match(home, /is_in_stock/);
  assert.match(home, /is_purchasable/);
  assert.match(home, /deals-and-steals/);
  assert.doesNotMatch(home, /productsForCategory/);
  assert.match(home, /productsByCategory\(229/);
  assert.match(home, /Signature Cakes/);
  assert.match(home, /occasionIdeas/);
  assert.match(home, /Birthday/);
  assert.match(home, /Pink Simba/);
  assert.match(home, /Anniversary/);
  assert.match(
    home,
    /id: "anniversary",\s+title: "Anniversary",[\s\S]+query: "romantic red floral"/,
  );
  assert.match(home, /department: "Anniversary cakes"/);
  assert.match(home, /FLORAL-27\.avif/);
  const occasions = home.slice(
    home.indexOf("const occasionIdeas:"),
    home.indexOf("type OccasionProps"),
  );
  const ids = [...occasions.matchAll(/id: "([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.equal(ids[0], "pink-simba");
  assert.equal(ids.at(-1), "graduation");
  assert.match(occasions, /image: schoolPartyPhoto/);
  assert.match(home, /<SimbaSlide/);
  assert.doesNotMatch(home, /QuickAction/);
  assert.match(home, /OccasionRail/);
  assert.match(home, /styles\.occasionChip/);
  assert.match(home, /styles\.occasionArtwork/);
  assert.match(home, /recyclingKey=\{`occasion-\$\{occasion\.id\}`\}/);
  assert.match(home, /useSafeAreaInsets/);
  assert.doesNotMatch(home, /Math\.max\(280/);
  assert.match(home, /key=\{carouselLayoutKey\}/);
  assert.match(collection, /Signature Cakes/);
  assert.match(collection, /Custom Cakes/);
  assert.match(collection, /Chocolate Base Sponge/);
  assert.match(collection, /Vanilla Base Sponge/);
  assert.match(collection, /Pound Cakes/);
  assert.match(collection, /Cheese Cakes/);
  assert.doesNotMatch(home, /PremiumProductCarousel/);
});

test("catalogue proxy validates and forwards a numeric category filter", () => {
  const routes = read("backend", "app", "routes.py");
  assert.match(routes, /category: str \| None = Query/);
  assert.match(routes, /from \.app_catalogue import products/);
  assert.match(routes, /params\["category"\] = category/);
});

test("custom-cake fallback shares a picked inspiration without claiming an unverified API upload", () => {
  const studio = read("src", "features", "studio", "StudioScreen.tsx");
  const brief = read("src", "features", "studio", "CustomCakeBrief.tsx");
  assert.match(studio, /CustomCakeBrief/);
  assert.match(brief, /ImagePicker\.launchImageLibraryAsync/);
  assert.match(brief, /ImagePicker\.getPendingResultAsync/);
  assert.match(brief, /Sharing\.shareAsync/);
  assert.match(brief, /pathname: "\/requests"/);
  assert.doesNotMatch(brief, /wa\.me|Linking\.openURL/);
  assert.doesNotMatch(brief, /\/v1\/custom-cakes/);
});

test("variable cakes use live Store API records instead of parent-price guesses", () => {
  const product = read("src", "features", "commerce", "ProductScreen.tsx");
  const variations = read("src", "features", "commerce", "store-variations.ts");
  const contracts = read("src", "features", "commerce", "contracts.ts");
  const checkout = read("src", "features", "commerce", "website-checkout.ts");

  assert.match(variations, /include: ids\.join\(","\)/);
  assert.match(variations, /type: "variation"/);
  assert.match(variations, /is_in_stock/);
  assert.match(variations, /is_purchasable/);
  assert.match(product, /fetchLiveVariations/);
  assert.match(
    product,
    /price = variationRequired \? selectedVariationPrice : basePrice/,
  );
  assert.match(product, /variationCartAttributes/);
  assert.match(contracts, /variation_attributes/);
  assert.match(checkout, /function lineVariation/);
  assert.match(checkout, /\.\.\.\(variation \? \{ variation \} : \{\}\)/);
});

test("search, account identity and checkout location stay customer-controlled", () => {
  const shop = read("src", "features", "commerce", "ShopScreen.tsx");
  const checkout = read(
    "src",
    "features",
    "commerce",
    "LegacyWebsiteCheckoutForm.tsx",
  );
  const billing = read("src", "features", "commerce", "billing-profile.ts");
  const tabs = read("app", "(tabs)", "_layout.tsx");
  const help = read("app", "help.tsx");
  const appConfig = read("app.json");

  assert.match(shop, /perPage: 24/);
  assert.match(shop, /const changeSearch/);
  assert.match(shop, /setCategory\(undefined\)/);
  assert.match(shop, /rememberSearch\(search\.trim\(\)\)/);
  assert.match(shop, /shopApi\.browseProducts/);
  assert.match(shop, /getNextPageParam:.*last\.nextPage/);
  assert.match(shop, /numColumns=\{columns\}/);
  assert.match(shop, /columnWrapperStyle=\{columns > 1/);
  assert.match(shop, /key=\{columns\}/);
  assert.match(shop, /styles\.sidebar/);
  assert.match(shop, /ShopOptionsSheet/);
  assert.match(shop, /initialNumToRender=\{compact \? 4 : 6\}/);
  assert.match(
    shop,
    /maxToRenderPerBatch=\{\s*lite \? 2 : compact \|\| Platform\.OS === "android" \? 3 : 6\s*\}/,
  );
  assert.match(shop, /removeClippedSubviews=\{Platform\.OS === "android"\}/);
  assert.match(shop, /useSafeAreaInsets/);
  assert.match(shop, /paddingBottom: insets\.bottom \+ 128/);
  const locationPicker = read(
    "src",
    "features",
    "commerce",
    "DeliveryLocationPicker.tsx",
  );
  assert.match(checkout, /DeliveryLocationPicker/);
  assert.match(locationPicker, /Location\.requestForegroundPermissionsAsync/);
  assert.match(locationPicker, /Location\.reverseGeocodeAsync/);
  assert.match(checkout, /loadBillingProfile/);
  assert.match(checkout, /saveBillingProfile/);
  assert.match(billing, /getStorageItem/);
  assert.match(billing, /setStorageItem/);
  assert.match(billing, /PROFILE_PREFIX/);
  assert.doesNotMatch(checkout, /requestBackgroundPermissionsAsync/);
  assert.doesNotMatch(checkout, /startGeofencingAsync/);
  assert.doesNotMatch(
    locationPicker,
    /requestBackgroundPermissionsAsync|startGeofencingAsync/,
  );
  const locationPlugin = JSON.parse(appConfig).expo.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "expo-location",
  );
  assert.equal(locationPlugin[1].isIosBackgroundLocationEnabled, true);
  assert.equal(locationPlugin[1].isAndroidBackgroundLocationEnabled, true);
  assert.match(
    read("src", "native", "rider-background.ts"),
    /requestBackgroundPermissionsAsync/,
  );
  assert.match(tabs, /import \{ Tabs \} from "expo-router"/);
  assert.match(
    tabs,
    /<Tabs\.Screen name="custom" options=\{\{ title: "Cake playground" \}\}/,
  );
  assert.match(
    tabs,
    /<Tabs\.Screen name="search" options=\{\{ title: "Search" \}\}/,
  );
  assert.match(help, /tel:\+254141248648/);
  assert.doesNotMatch(help, /contact-us/);
});

test("preview launch keeps tabs and updates compatible with the installed build", () => {
  const tabs = read("app", "(tabs)", "_layout.tsx");
  const boundary = read("src", "components", "ui", "Commerce.tsx");
  const appConfig = read("app.json");

  assert.match(tabs, /import \{ Tabs \} from "expo-router"/);
  assert.doesNotMatch(tabs, /unstable-native-tabs/);
  assert.match(
    tabs,
    /<Tabs\.Screen name="custom" options=\{\{ title: "Cake playground" \}\}/,
  );
  assert.match(
    tabs,
    /<Tabs\.Screen name="search" options=\{\{ title: "Search" \}\}/,
  );
  assert.match(appConfig, /"runtimeVersion": \{\s+"policy": "appVersion"/);
  assert.match(boundary, /componentDidCatch\(error: Error, info: ErrorInfo\)/);
  assert.match(boundary, /\[Cake City\] Screen render failed/);
});

test("product tiles are one continuous fitted card surface", () => {
  const commerce = read("src", "components", "ui", "Commerce.tsx");
  const artwork = read("src", "components", "ui", "ReferenceArtwork.tsx");
  const card = read("src", "components", "ui", "ProductCard.tsx");
  const tile = commerce.slice(
    commerce.indexOf("export const ProductTile"),
    commerce.indexOf("const ToastContext"),
  );

  assert.match(tile, /memo\(function ProductTile/);
  assert.match(tile, /const photos = product.images/);
  assert.ok(
    tile.includes(
      "const photo = photos[Math.min(index, photos.length - 1)]?.src",
    ),
  );
  assert.ok(tile.includes("if (!searchResult && !photo) return null;"));
  assert.ok(tile.includes('recyclingKey={product.id + ":" + photo}'));
  assert.match(tile, /PRODUCT_TILE_CANVAS/);
  assert.doesNotMatch(tile, /margin: 8,/);
  assert.doesNotMatch(tile, /marginBottom: 0,/);
  assert.doesNotMatch(tile, /backgroundColor: "rgba\(255,245,250,0\.74\)"/);
  assert.match(artwork, /contentFit=\{fillFrame \? "cover" : "contain"\}/);
  assert.match(
    tile,
    /<CakeArtwork\s+source=\{photo\}[^>]*fillFrame=\{fillPhoto\}/,
  );
  assert.equal(tile.split("{artwork}").length - 1, 2);
  assert.match(card, /contentFit="cover"/);
  assert.match(artwork, /contentPosition="center"/);
  assert.match(artwork, /cachePolicy="memory-disk"/);
  assert.match(artwork, /recyclingKey=\{recyclingKey \?\? source\}/);
  assert.match(card, /cachePolicy="memory-disk"/);
  assert.match(
    card,
    /recyclingKey=\{`\$\{product\.id\}:\$\{product\.image\}`\}/,
  );
  const product = read("src", "features", "commerce", "ProductScreen.tsx");
  assert.match(product, /width - insets\.left - insets\.right/);
  assert.match(product, /key=\{`\$\{cake\.id\}:\$\{viewportWidth\}`\}/);
});
