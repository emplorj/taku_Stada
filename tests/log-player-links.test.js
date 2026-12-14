const { test } = require("node:test");
const assert = require("node:assert/strict");
const Links = require("../js/log-player-links.js");

test("playback links preserve the full log URL and use clean public routes with static local previews", () => {
  const log = "https://www.dropbox.com/scl/fo/folder/log?rlkey=a&dl=0#日本語";
  for (const base of ["http://127.0.0.1:3001/js/featured-character-history.js", "https://taku-stada.vercel.app/js/featured-character-history.js", "https://emplorj.github.io/taku_Stada/js/featured-character-history.js"]) {
    const url = new URL(Links.playerUrl(log, base));
    assert.equal(url.origin, new URL(base).origin);
    const page = new URL(base).hostname === "127.0.0.1" ? "log_player.html" : "log_player";
    assert.equal(url.pathname, new URL(base).pathname.replace(/js\/[^/]+$/, page));
    assert.equal(url.searchParams.get("log"), new URL(log).href);
    assert.deepEqual(Links.initialSource(url.search), { type: "archive", url: new URL(log).href });
  }
});

test("existing scene shares take priority and invalid log protocols never auto-load", () => {
  assert.deepEqual(Links.initialSource("?scene=existing&log=https%3A%2F%2Fexample.test%2Flog"), { type: "scene", id: "existing" });
  assert.equal(Links.initialSource(""), null);
  for (const value of ["javascript:alert(1)", "data:text/html,test", "file:///private/log", "not a URL", ""]) {
    assert.equal(Links.initialSource("?log=" + encodeURIComponent(value)), null);
    assert.equal(Links.playerUrl(value, "https://example.test/js/history.js"), "");
  }
});
