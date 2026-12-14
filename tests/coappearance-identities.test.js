const { test } = require("node:test");
const assert = require("node:assert/strict");
const M = require("../js/coappearance-model.js");
const character = (id, name, player, system) => ({ id, name, player, system, table: system, alias: name });
const session = (id, members, system = "SW2.5") => ({ id, members, system, start: "2026-01-01", end: "2026-01-01" });
const dataset = {
  characters: [character("a", "青木 一", "PL", "SW2.5"), character("b", "青木一", "PL", "DX3"),
    character("c", "青木 一", "別PL", "SW2.5"), character("d", "別名", "PL", "ネクロニカ"),
    character("e", "仲間", "相手PL", "SW2.5")],
  sessions: [session("#1", ["a", "b", "e"]), session("#2", ["b", "e"], "DX3"), session("#3", ["d", "e"], "ネクロニカ")],
};
const conversions = [{ id: "converted", name: "青木／別名", player: "PL", members: ["b", "d"] }];

test("universe appearance thresholds use deduplicated lifetime counts after identity grouping", () => {
  const counted = { ...dataset, characters: dataset.characters.map(c => ({ ...c, appearances: dataset.sessions.filter(s => s.members.includes(c.id)).length })) };
  const before = JSON.stringify(counted);
  const individual = M.groupDataset(counted);
  assert.deepEqual(M.universeList(individual, individual.characters, { minimumAppearances: "2" }).map(c => c.id), ["b", "e"]);
  const merged = M.groupDataset(counted, "converted", conversions);
  assert.deepEqual(M.universeList(merged, merged.characters, { minimumAppearances: 3 }).map(c => c.id), ["a", "e"]);
  assert.equal(merged.characters.find(c => c.id === "a").appearances, 3, "two variants in the same holding count once");
  assert.deepEqual(M.universeList(merged, merged.characters, { system: "SW2.5", year: "2026", minimumAppearances: 3 }).map(c => c.id), ["a", "e"], "system/year select eligible PCs without recounting lifetime appearances");
  assert.deepEqual(M.universeList(merged, merged.characters, { year: "2025", minimumAppearances: 3 }), []);
  assert.deepEqual(M.universeList(merged, merged.characters, { minimumAppearances: 5 }), []);
  assert.deepEqual(M.universeList(individual, individual.characters).map(c => c.id), ["a", "b", "d", "e"], "all restores the original eligible PCs");
  assert.equal(JSON.stringify(counted), before);
  assert.equal(M.neighborhood(merged, "a")[0].count, 3, "universe filtering leaves relationship counts intact");
});

test("universe eligibility preserves roster PLs without sessions and applies combined filters", () => {
  const pcs = M.groupDataset(dataset, "name");
  const players = M.playerDataset(pcs);
  const rosterOnly = { id: "pl:roster", name: "名簿のみ", kind: "player", appearances: 0 };
  const characters = [...players.characters, rosterOnly];
  assert.ok(M.universeList(players, characters).includes(rosterOnly));
  assert.ok(!M.universeList(players, characters, { system: "SW2.5" }).includes(rosterOnly));
  assert.ok(!M.universeList(players, characters, { year: "2025" }).length);
});

test("record mode keeps identities intact and grouping does not mutate source data", () => {
  const before = JSON.stringify(dataset);
  assert.deepEqual(M.groupDataset(dataset).characters, dataset.characters);
  M.groupDataset(dataset, "converted", conversions);
  assert.equal(JSON.stringify(dataset), before);
});
test("same names merge across systems only within the same PL; aliases alone do not merge", () => {
  const view = M.groupDataset({ ...dataset, characters: dataset.characters.map(c => ({ ...c, alias: "共通の呼び名" })) }, "name");
  assert.equal(view.characters.length, 4);
  assert.equal(view.identityById.get("b"), "a");
  assert.equal(view.identityById.get("c"), "c");
  assert.equal(view.identityById.get("d"), "d");
  assert.deepEqual(view.characters.find(c => c.id === "a").systems, ["SW2.5", "DX3"]);
});
test("same-name records without PLs stay separate", () => {
  const view = M.groupDataset({ characters: [character("a", "同名", "", "CoC"), character("b", "同名", "", "CoC")], sessions: [] }, "name");
  assert.equal(view.characters.length, 2);
});
test("same holding is counted once and variants never become their own coappearance peers", () => {
  const view = M.groupDataset(dataset, "name");
  assert.deepEqual(view.sessions[0].members, ["a", "e"]);
  assert.equal(view.characters.find(c => c.id === "a").appearances, 2);
  assert.deepEqual(M.neighborhood(view, "a").map(p => [p.id, p.count]), [["e", 2]]);
  assert.equal(M.neighborhood(view, "a", { system: "SW2.5" })[0].count, 1);
  assert.equal(M.neighborhood(view, "a", { system: "DX3" })[0].count, 1);
});
test("registered conversions join transitively with names and preserve variant details", () => {
  const view = M.groupDataset(dataset, "converted", conversions);
  const merged = view.characters.find(c => c.id === "a");
  assert.equal(view.characters.length, 3);
  assert.equal(view.identityById.get("d"), "a");
  assert.equal(merged.name, "青木／別名");
  assert.equal(merged.variants.length, 3);
  assert.equal(M.neighborhood(view, "a")[0].count, 3);
  assert.equal(M.neighborhood(view, "a", { minimum: 4 }).length, 0);
});
test("conversion IDs must match the registered PL and absent members do not invent a variant", () => {
  const wrong = M.groupDataset(dataset, "converted", [{ ...conversions[0], player: "別PL" }]);
  assert.equal(wrong.identityById.get("d"), "d");
  const absent = M.groupDataset(dataset, "converted", [{ ...conversions[0], members: ["a", "missing"] }]);
  assert.equal(absent.characters.find(c => c.id === "a").name, "青木 一");
});
