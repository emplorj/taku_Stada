const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("js/enj_characters.js", "utf8");

test("list thumbnails fit the displayed width/density/zoom instead of always requesting 720px", () => {
  const context = vm.createContext({ devicePixelRatio: 1, portraitScaleOf: variant => variant.scale || 1,
    displayableImageUrl: (url, size) => url ? `${url}?w=${size}` : "" });
  vm.runInContext(source.slice(source.indexOf("  const cardBodyImageSizeOf ="), source.indexOf("  const cardIconCandidatesOf =")) +
    "\nthis.imageSize = cardBodyImageSizeOf; this.candidates = cardBodyImageCandidatesOf;", context);
  assert.equal(context.imageSize({}), 320);
  assert.equal(context.candidates({ fullBodyUrl: "portrait" })[0], "portrait?w=320");
  context.devicePixelRatio = 2;
  assert.equal(context.imageSize({ scale: 2 }), 512);
  assert.equal(context.imageSize({ scale: 5 }), 720);
});

function fixture(withObserver = true) {
  let observer;
  const createImage = (url, loaded = false, portrait = false) => ({
    dataset: url ? { deferredSrc: url } : {}, src: "", complete: loaded,
    naturalWidth: loaded ? 240 : 0, naturalHeight: loaded ? 320 : 0,
    classes: new Set(),
    classList: { add(value) { this.owner.classes.add(value); }, remove(value) { this.owner.classes.delete(value); } },
    style: { setProperty() {} }, matches() { return portrait; },
    closest(selector) { return selector === ".character-card__visual" ? (portrait ? null : visual) : card; },
  });
  const visual = { classList: { add(value) { visual[value] = true; }, remove() {} } };
  const icon = createImage(null, true), body = createImage("https://example.test/body.png", true, true);
  icon.src = "https://example.test/icon.png";
  for (const image of [icon, body]) image.classList.owner = image;
  const card = { dataset: { characterId: "164", cardVariantIndex: "0" },
    querySelectorAll(selector) { return [icon, body].filter(image => selector.includes("deferred") ? image.dataset.deferredSrc : image.src); },
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
  };
  class Observer {
    constructor(callback, options) { this.callback = callback; this.options = options; this.observed = new Set(); observer = this; }
    observe(element) { this.observed.add(element); }
    unobserve(element) { this.observed.delete(element); }
  }
  const context = vm.createContext({ window: withObserver ? { IntersectionObserver: Observer } : {}, IntersectionObserver: Observer,
    state: { characters: [{ id: "164", variants: [{}] }] }, listPortraitScaleFor: () => 1, portraitScaleOf: () => 1,
  });
  vm.runInContext(source.slice(source.indexOf("  // Observe the fixed-size card"), source.indexOf("  function appendCardBatch(")), context);
  return { context, card, icon, body, visual, observer };
}

test("first icons become visible from warm cache while portraits wait for the card to enter view", () => {
  const page = fixture();
  page.context.prepareCatalogCardImages(page.card);
  assert.ok(page.icon.classes.has("is-ready"));
  assert.equal(page.visual["is-image-ready"], true);
  assert.equal(page.body.src, "");
  assert.ok(page.observer.observed.has(page.card));
  assert.equal(page.observer.options.rootMargin, "240px 0px");
  page.observer.callback([{ target: page.card, isIntersecting: false }]);
  assert.equal(page.body.src, "");
  page.observer.callback([{ target: page.card, isIntersecting: true }]);
  assert.equal(page.body.src, "https://example.test/body.png");
  assert.equal(page.body.dataset.deferredSrc, undefined);
  assert.ok(page.body.classes.has("is-ready"));
  assert.equal(page.observer.observed.size, 0);
});

test("an unloaded zero-height portrait still starts from the card's intersection", () => {
  const page = fixture();
  page.body.complete = false;
  page.body.naturalWidth = page.body.naturalHeight = 0;
  page.context.prepareCatalogCardImages(page.card);
  page.observer.callback([{ target: page.card, isIntersecting: true }]);
  assert.equal(page.body.src, "https://example.test/body.png");
  assert.equal(page.body.classes.has("is-ready"), false);
  page.body.naturalWidth = 720;
  page.body.naturalHeight = 960;
  page.context.markCatalogImageReady(page.body);
  assert.ok(page.body.classes.has("is-ready"));
});

test("browsers without IntersectionObserver still receive their image sources", () => {
  const page = fixture(false);
  page.context.prepareCatalogCardImages(page.card);
  assert.equal(page.body.src, "https://example.test/body.png");
});

test("failed icons try their alternate image, then retain a visible initial", () => {
  let onError;
  const visual = { classList: { remove() {} }, innerHTML: "" };
  const card = { dataset: { characterId: "164", cardVariantIndex: "0" } };
  const urls = ["https://example.test/face.png", "https://example.test/body.png"];
  const image = { src: urls[0], dataset: { imageCandidates: JSON.stringify(urls) },
    closest(selector) { return selector.startsWith("img") ? image : selector === ".character-card__visual" ? visual : card; },
  };
  const context = vm.createContext({ grid: { addEventListener(event, callback) { onError = callback; } },
    state: { characters: [{ id: "164", registrationName: "貴之", variants: [{ name: "宇賀治 貴之" }] }] }, escapeHtml: value => value,
    representativeOf: character => character.variants[0],
  });
  vm.runInContext(source.slice(source.indexOf('  grid.addEventListener("error"'), source.indexOf('  grid.addEventListener("load"')), context);
  onError({ target: image });
  assert.equal(image.src, urls[1]);
  onError({ target: image });
  assert.match(visual.innerHTML, />宇<\/span>/);
});
