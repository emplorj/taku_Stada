const { test } = require("node:test");
const assert = require("node:assert/strict");
const Data = require("../js/coappearance-data.js");
const payload = { version: 1, characters: [], sessions: [] };
const csv = rows => rows.map(row => row.map(value => JSON.stringify(value)).join(",")).join("\n");
const sources = [csv([["ID", "卓名", "PC名", "PL"], ["1", "SW2.5", "PC名A", "参加者A"]]),
  csv([["", "シナリオ#1", "シナリオ"], ["", "日付", "2026/1/1"], ["", "システム#1", "SW2.5"],
    ["", "GM", "進行役"], ["", "PL", "PC名"], ["", "参加者A", "PC名A"]]), "",
  csv([["ID", "おなまえ", "よみ", "x"], ["1", "参加者A", "さんかしゃ", "FALSE"]])];
function staticFetcher(apiResponse, calls) {
  return async url => {
    calls.push(url);
    if (!Data.SOURCES.includes(url)) return apiResponse();
    return new Response(sources[Data.SOURCES.indexOf(url)], { status: 200 });
  };
}
test("a valid JSON API response never downloads the public sources again", async () => {
  const calls = [];
  const data = await Data.browserData({ fetcher: staticFetcher(() => new Response(JSON.stringify(payload)), calls) });
  assert.deepEqual(data, payload); assert.equal(calls.length, 1);
});
test("HTML index/404 pages from a static preview fall back to the four fixed public sources", async () => {
  for (const status of [200, 404]) {
    const calls = [], data = await Data.browserData({ fetcher: staticFetcher(() => new Response(" \n<!DOCTYPE html><html>File not found</html>", { status }), calls) });
    assert.equal(calls.length, 5); assert.deepEqual(calls.slice(1), Data.SOURCES);
    assert.equal(data.version, 1); assert.equal(data.sessions[0].gms[0], "進行役");
    assert.equal(data.characters[0].name, "PC名A");
  }
});
test("API JSON errors retain their message and malformed JSON produces a readable error", async () => {
  const calls = [];
  await assert.rejects(Data.browserData({ fetcher: staticFetcher(() => new Response(JSON.stringify({ message: "少し待って再試行してください" }), { status: 502 }), calls) }), /少し待って再試行/);
  assert.equal(calls.length, 1);
  await assert.rejects(Data.readApiResponse(new Response("{broken")), error => /応答形式/.test(error.message) && !/Unexpected token/.test(error.message));
});
test("an unreachable API uses public sources, while an upstream HTML error never becomes CSV data", async () => {
  const calls = [], data = await Data.browserData({ fetcher: staticFetcher(() => { throw new TypeError("Network error"); }, calls) });
  assert.equal(data.version, 1); assert.equal(calls.length, 5);
  await assert.rejects(Data.browserData({ fetcher: async () => new Response("<!DOCTYPE html><html>Unavailable</html>") }), /公開データを読み込めません/);
});

test("the card's existing catalog CSV is reused by the static fallback", async () => {
  const calls = [];
  const data = await Data.browserData({ catalogCsv: sources[0], fetcher: staticFetcher(() => new Response("<!DOCTYPE html>", { status: 404 }), calls) });
  assert.equal(data.characters[0].id, "pc:1");
  assert.deepEqual(calls.slice(1), Data.SOURCES.slice(1));
});

test("cards and maps share in-flight and completed loads, and failed loads can retry", async () => {
  let calls = 0;
  const load = Data.createBrowserLoader(async () => { calls++; if (calls === 1) throw new Error("temporary"); return payload; });
  const a = load(), b = load();
  assert.equal(a, b);
  await assert.rejects(a, /temporary/);
  assert.equal(await load(), payload);
  assert.equal(await load(), payload);
  assert.equal(calls, 2);
});
