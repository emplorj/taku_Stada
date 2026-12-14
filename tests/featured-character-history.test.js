const { test } = require("node:test");
const assert = require("node:assert/strict");
const Model = require("../js/coappearance-model.js");

test("card history uses exact catalog IDs and keeps separate holdings of the same title", () => {
  const data = { sessions: [
    { id: "#1", title: "同じシナリオ", start: "2026-01-01", members: ["pc:a"] },
    { id: "#2", title: "別の同名キャラの卓", start: "2026-02-01", members: ["pc:b"] },
    { id: "#3", title: "同じシナリオ", start: "2026-03-01", members: ["pc:a", "pc:c"] },
  ] };
  const before = JSON.stringify(data);
  assert.deepEqual(Model.characterHistory(data, "pc:a").map(s => s.id), ["#3", "#1"]);
  assert.deepEqual(Model.characterHistory(data, "pc:b").map(s => s.id), ["#2"]);
  assert.deepEqual(Model.characterHistory(data, "missing"), []);
  assert.equal(JSON.stringify(data), before);
});
