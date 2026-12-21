"use strict";
// The samples are previews only. A new story never inherits a sample image or a live flag.
let artDirections = [];
async function loadArtDirections() {
  if (!artDirections.length)
    artDirections = await request("/v1/content/templates");
  return artDirections;
}
const benefits = [
  ["percentage", "Percentage off", "10% off products", 1000, "subtotal"],
  ["fixed", "Fixed discount", "KSh 500 off products", 0, "subtotal"],
  ["delivery", "Free delivery", "100% of the delivery fee", 10000, "delivery"],
  [
    "shipping",
    "Delivery discount",
    "50% of the delivery fee",
    5000,
    "delivery",
  ],
  ["first", "First order", "10% off a first order", 1000, "subtotal"],
];
const directionFor = (id) => artDirections.find((t) => t.id === id);
const photoFor = (t) => `/admin/assets/${encodeURIComponent(t.photo)}.avif`;
function themeGallery() {
  return `<section class="marketing-library">
    <h2>Offer templates</h2>
    <p>Start with an example and set your own limits. New codes are disabled until you enable them.</p>
    <div class="benefit-grid">${benefits.map(([id, name, example]) => `<button data-benefit="${id}"><img src="/admin/assets/${{ percentage: "passion", fixed: "mocha", delivery: "fresh-fruit", shipping: "blueberry-delight", first: "simple-strawberry" }[id]}.avif" alt=""><strong>${name}</strong><span>${example}</span></button>`).join("")}</div>
    <div class="theme-heading"><h2>Campaign library</h2><label>Find a theme<input type="search" id="theme-search" placeholder="Christmas, school, delivery…"></label></div>
    <p>Choose a collection, add your own photo and set the dates. Save each variation as a separate draft.</p>
    <div class="theme-grid">${artDirections
      .map(
        (t) => `<article class="theme-card" data-theme="${t.id}">
      <img src="${photoFor(t)}" loading="lazy" alt="">
      <div><small>${esc(t.name)}</small><h3>${esc(t.title)}</h3>
      <select aria-label="${esc(t.name)} variation">${variantOptions(t, 0)}</select>
      <button data-start-theme="${t.id}">Create draft →</button></div>
    </article>`,
      )
      .join("")}</div>
    <p id="no-themes" hidden>No matching theme. Try another celebration.</p>
  </section>`;
}
function variantOptions(t, index) {
  return (t?.variations || ["Original"])
    .map(
      (v, i) =>
        `<option value="${i}" ${i === index ? "selected" : ""}>${esc(v)}</option>`,
    )
    .join("");
}
function themeFields(c) {
  const t = directionFor(c?.occasion);
  return `<label>Campaign theme<select name="occasion"><option value="">Standard Cake City</option>${artDirections.map((item) => `<option value="${item.id}" ${item === t ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></label>
    <label>Variation<select name="variation">${variantOptions(t, c?.variation || 0)}</select></label>
    <label>Where it appears<select name="placement">${[
      ["story", "Story only"],
      ["carousel", "Home carousel"],
      ["invitation", "Carousel + automatic pop-up"],
    ]
      .map(
        ([k, v]) =>
          `<option value="${k}" ${c?.placement === k ? "selected" : ""}>${v}</option>`,
      )
      .join("")}</select></label>
    <label>Story style<select name="template">${["spotlight", "celebration", "offer"].map((k) => `<option ${c?.template === k ? "selected" : ""}>${k}</option>`).join("")}</select></label>
    <div class="full" id="campaign-proof"></div>`;
}
function installThemePreview() {
  const fields = $("fields"),
    form = $("edit-form"),
    controls = form.elements;
  function paint() {
    const t = directionFor(controls.occasion.value);
    const proof = $("campaign-proof");
    if (!proof) return;
    const image = controls.image_url.value.trim();
    const valid =
      /^https:\/\//.test(image) ||
      /^\/v1\/content\/assets\/[a-f0-9]{64}$/.test(image);
    const title = controls.title.value || t?.title || "Your campaign";
    const label = t?.variations[Number(controls.variation.value)];
    proof.innerHTML = `<article class="theme-proof">${valid || t ? `<img alt="" src="${esc(valid ? image : photoFor(t))}">` : ""}<div><small>${esc(t?.name || "Cake City")} ${label ? " / " + esc(label) : ""}</small><h3>${esc(title)}</h3><p>${esc(controls.description.value)}</p></div></article>
    <p class="help">${valid ? "Your artwork" : "Sample only. Upload your artwork before publishing."} · ${esc(controls.placement.selectedOptions[0].textContent)}</p>`;
    colorTheme(proof.firstElementChild, t);
  }
  controls.occasion.onchange = () => {
    const t = directionFor(controls.occasion.value);
    controls.variation.innerHTML = variantOptions(t, 0);
    if (!t) controls.placement.value = "story";
    if (t && !controls.title.value) controls.title.value = t.title;
    if (t && !controls.description.value)
      controls.description.value = t.description;
    paint();
  };
  fields.oninput = paint;
  fields.onchange = paint;
  paint();
}
function colorTheme(node, t) {
  node.style.setProperty("--season", t?.ink || "#800642");
  node.style.setProperty("--highlight", t?.accent || "#ffe1ec");
}
document.addEventListener("input", (event) => {
  if (event.target.id !== "theme-search") return;
  const query = event.target.value.toLowerCase().trim();
  const cards = [...document.querySelectorAll("[data-theme]")];
  for (const card of cards)
    card.hidden = !card.textContent.toLowerCase().includes(query);
  $("no-themes").hidden = cards.some((card) => !card.hidden);
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || !canWrite()) return;
  const t = directionFor(button.dataset.startTheme);
  if (t) {
    const variation = Number(
      button.closest("article").querySelector("select").value,
    );
    campaignEditor({
      occasion: t.id,
      variation,
      title: t.title,
      description: t.description,
      placement: "carousel",
      template: "celebration",
      published: false,
    });
  }
  const copy = campaigns.find((c) => c.id === button.dataset.copyCampaign);
  if (copy) {
    campaignEditor({
      ...copy,
      id: undefined,
      revision: 0,
      published: false,
      variation: copy.occasion ? ((copy.variation || 0) + 1) % 3 : 0,
    });
  }
  const offer = benefits.find(([id]) => id === button.dataset.benefit);
  if (offer) {
    const [id, , title, bps, scope] = offer;
    promotionEditor({
      code: "",
      title,
      amount_minor: 50000,
      discount_type: bps ? "percentage" : "fixed",
      percentage_bps: bps,
      scope,
      first_order_only: id === "first",
      enabled: false,
      discoverable: false,
      usage_limit: 100,
      per_customer_limit: 1,
    });
  }
});
document.addEventListener("click", (event) => {
  const selected = event.target.closest("[data-marketing-view]");
  if (!selected) return;
  for (const button of document.querySelectorAll("[data-marketing-view]")) {
    button.setAttribute("aria-pressed", String(button === selected));
    $(button.dataset.marketingView).hidden = button !== selected;
  }
});
const originalMarketing = views.marketing;
views.marketing = async () => {
  const [overview, audiences] = await Promise.all([
    originalMarketing(),
    marketingAudiences(),
    loadArtDirections(),
  ]);
  if (!canWrite()) return overview;
  return `<div class="marketing-switch" role="group" aria-label="Marketing view"><button data-marketing-view="results" aria-pressed="true">Activity</button><button data-marketing-view="library" aria-pressed="false">Templates & offers</button><button data-marketing-view="audiences" aria-pressed="false">Audiences</button></div>
  <div id="results">${overview}</div><div id="audiences" hidden>${audiences}</div><div id="library" hidden>${themeGallery()}</div>`;
};
