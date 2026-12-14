const { test } = require("node:test");
const assert = require("node:assert/strict");
const Model = require("../js/coappearance-model.js");
const coc = Object.freeze({ id: "pc:coc", name: "同じPC", player: "PL", system: "CoC", table: "CoC-A", portraitUrl: "https://example.com/coc.png" });
const satasupe = Object.freeze({ id: "pc:sata", name: "同じPC", player: "PL", system: "サタスペ", table: "サタスペ-B", portraitUrl: "https://example.com/sata.png" });
const other = Object.freeze({ ...satasupe, id: "pc:sata-other", table: "サタスペ-C", portraitUrl: "https://example.com/other.png" });
const grouped = Object.freeze({ ...coc, variants: Object.freeze([coc, satasupe, other]), appearances: 5 });

test("merged portraits follow the related character's system and table without changing identity", () => {
  const before = JSON.stringify(grouped);
  assert.equal(Model.portraitVariant(grouped, { system: "サタスペ", table: "サタスペ-B" }), satasupe);
  assert.equal(Model.portraitVariant(grouped, { system: "CoC" }), coc);
  assert.equal(Model.portraitVariant(grouped, { system: "サタスペ", table: "サタスペ-C" }), other);
  assert.equal(JSON.stringify(grouped), before);
  assert.equal(grouped.appearances, 5);
});

test("actual shared-session variant IDs take precedence over an unrelated representative portrait", () => {
  assert.equal(Model.portraitVariant(grouped, { system: "CoC", members: [satasupe.id] }), satasupe);
  assert.equal(Model.portraitVariant(grouped, { system: "サタスペ", members: [coc.id, other.id] }), other);
  assert.equal(Model.portraitVariant(grouped, { system: "サタスペ", members: ["absent"] }), satasupe);
});

test("missing portraits use the matching variant's fallback rather than another system's face", () => {
  const missing = { ...satasupe, portraitUrl: "" };
  const pc = { ...grouped, variants: [coc, missing] };
  assert.equal(Model.portraitVariant(pc, { system: "サタスペ" }), missing);
  assert.equal(Model.portraitVariant(grouped, { system: "unavailable" }), coc);
  assert.equal(Model.portraitVariant(coc, { system: "サタスペ" }), coc);
  assert.equal(Model.portraitVariant({ kind: "player" }), null);
  assert.equal(Model.portraitVariant(null), null);
});

test("choosing contextual faces does not change sessions, counts, grouping or filters", () => {
  const data = { characters: [coc, satasupe, other], sessions: [
    { id: "1", system: "CoC", start: "2026-01-01", end: "2026-01-01", members: [coc.id] },
    { id: "2", system: "サタスペ", start: "2026-02-01", end: "2026-02-01", members: [satasupe.id, other.id] },
  ] };
  const view = Model.groupDataset(data, "name"), original = JSON.stringify(view), pc = view.characters[0];
  const before = Model.universeList(view, view.characters, { system: "サタスペ", minimumAppearances: 2 });
  for (const variant of pc.variants) Model.portraitVariant(pc, { system: variant.system, members: [variant.id] });
  assert.equal(JSON.stringify(view), original);
  assert.deepEqual(Model.universeList(view, view.characters, { system: "サタスペ", minimumAppearances: 2 }), before);
});
