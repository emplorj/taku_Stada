const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function loadShared() {
  const values = new Map();
  const window = { location: new URL("https://example.test/sheet?enemyId=7") };
  const localStorage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  vm.runInNewContext(fs.readFileSync("js/enemies-shared.js", "utf8"), {
    window, localStorage, URL, URLSearchParams,
  });
  return { window, shared: window.EnemiesShared };
}

test("手駒と作者の記憶はページごとに独立し、system の扱いも保つ", () => {
  const { shared } = loadShared();
  const a = shared.createEnemyPageHelpers({ authorKey: "a", selectedKey: "aid" });
  const b = shared.createEnemyPageHelpers({ authorKey: "b", selectedKey: "bid", forbidSystem: true });
  a.rememberAuthor("system");
  b.rememberAuthor("system");
  assert.equal(a.getRememberedAuthor(), "system");
  assert.equal(b.getRememberedAuthor(), "");
  a.saveLastSelectedId("first");
  b.saveLastSelectedId("second");
  b.saveLastSelectedId("");
  assert.equal(a.getLastSelectedId(), "first");
  assert.equal(b.getLastSelectedId(), "");
});

test("共有URLの別名と編集モードを区別し、共有時にmodeを外す", () => {
  const { window, shared } = loadShared();
  const ar = shared.createEnemyPageHelpers({ aliases: ["id", "enemy"] });
  const other = shared.createEnemyPageHelpers({});
  assert.equal(ar.shouldStartInViewMode(), false);
  assert.equal(other.shouldStartInViewMode(), true);
  window.location.search = "?id=12&mode=edit";
  assert.equal(ar.getSharedEnemyIdFromUrl(), "12");
  assert.equal(ar.shouldStartInViewMode(), false);
  assert.equal(ar.buildEnemyShareUrl("A&B"), "https://example.test/sheet?id=A%26B");
});
