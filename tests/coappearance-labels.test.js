const { test } = require("node:test");
const assert = require("node:assert/strict");
const Names = require("../js/coappearance-labels.js");
const Model = require("../js/coappearance-model.js");

test("call names use catalog aliases, fall back to PC names, and retain distinct IDs", () => {
  assert.equal(Names.displayName({ name: "ゾロメ・ベストマン", alias: " ゾロメ " }), "ゾロメ");
  assert.equal(Names.displayName({ name: "カネサダ", alias: "  " }), "カネサダ");
  const characters = [{ id: "a", name: "ジェームス・カネサダ", alias: "カネサダ", player: "A" },
    { id: "b", name: "カネサダ", alias: "カネサダ", player: "B" }];
  const view = Model.groupDataset({ characters, sessions: [] }, "name");
  assert.equal(view.characters.length, 2);
  assert.deepEqual(view.characters.map(Names.displayName), ["カネサダ", "カネサダ"]);
});

test("grouped search aliases never leak into visible call names", () => {
  const characters = [{ id: "a", name: "シェリー", alias: "シェリー", player: "A" },
    { id: "b", name: "レイチェル・フォード", alias: "レイチェル", player: "A" }];
  const before = JSON.stringify(characters);
  const view = Model.groupDataset({ characters, sessions: [] }, "converted", [{ id: "pair", name: "シェリー／レイチェル", player: "A", members: ["a", "b"] }]);
  assert.ok(view.characters[0].alias.includes("レイチェル"), "all aliases remain searchable");
  assert.equal(Names.displayName(view.characters[0]), "シェリー");
  assert.equal(JSON.stringify(characters), before);
});

test("avatar labels wrap at most twice and shorten without splitting graphemes", () => {
  assert.deepEqual(Names.avatarLines("ゾロメ"), ["ゾロメ"]);
  assert.deepEqual(Names.avatarLines("カネサダ"), ["カネサダ"]);
  assert.deepEqual(Names.avatarLines("アンターレス"), ["アンタ", "ーレス"]);
  assert.deepEqual(Names.avatarLines("とてもとても長い呼称名"), ["とてもと", "ても長…"]);
  assert.equal(Names.shorten("👨‍👩‍👧‍👦がきくけこ", 4), "👨‍👩‍👧‍👦がき…");
  assert.deepEqual(Names.avatarLines("James Bestman"), ["James B", "estman"]);
});
