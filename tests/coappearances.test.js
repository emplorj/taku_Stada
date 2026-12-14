const { test } = require("node:test");
const assert = require("node:assert/strict");
const M = require("../js/coappearance-model.js");
const { SOURCES, loadCoappearances } = require("../lib/coappearances.js");
const handler = require("../api/coappearances.js");

const catalogRows = [[], ["ID", "卓名", "PC名", "PL", "登録名(呼称名)", "立ち絵URL"],
  ["1", "SW2.5-卓A", "青木 一", "テストPL", "アオ", "https://example.test/portrait.png"],
  ["2", "SW2.5-卓A", "赤井 二", "相手PL", "アカ", "javascript:alert(1)"],
  ["3", "SW2.5-卓B", "青木 一", "別PL", "アオ"],
  ["4", "CoC", "青木 一", "テストPL", "アオ"],
];
const catalog = M.catalogFromRows(catalogRows);
const session = (id, date, members = [{ name: "青木 一", player: "テストPL" }, { name: "赤井 二", player: "相手PL" }]) => ({ id, date, title: "同じシナリオ名", system: "SW2.5", table: "SW2.5-卓A", members });
const csv = rows => rows.map(row => row.map(value => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")).join("\r\n");
const sourceRows = [[], ["", "シナリオ#0"], ["", "PL", "PC名"], ["", "", "-"],
  ["", "シナリオ#1", "同じシナリオ名"], ["", "日付", "2026/1/2-3"], ["", "システム#1", "SW2.5-卓A"],
  ["", "GM", "GMは参加PCに含めない"], ["", "PL", "PC名"], ["", "テストPL", "青木 一"], ["", "相手PL", "赤井 二"], ["", "コメント", "//未記入"],
];
function archiveRow(id, link, players = "テストPL, 相手PL", pcs = "青木 一, 赤井 二") {
  const values = ["", "フォルダ名", id, `<a href="${link}">同じシナリオ名</a>`, "2026/1/2-3", "SW2.5", "卓A", "第1話", '<a href="https://example.test/author">作者</a>', "", "2", "GM", players, pcs];
  return "<tr>" + values.map(value => `<td>${value}</td>`).join("") + "</tr>";
}
const archiveHtml = archiveRow("#1", "https://www.google.com/url?q=https%3A%2F%2Fexample.test%2Flogs%3Fpart%3D1%26all%3Dtrue&amp;sa=D");
const rosterRows = [["", "ID", "おなまえ", "よみ", "x"], ["", "1", "テストPL", "てすと", "FALSE"], ["", "2", "相手PL", "あいて", "TRUE"]];

test("CSV quotes/newlines and the catalog's non-first header row preserve identities", () => {
  const rows = [["a,b", 'a"b', "改行\n入り", "日本語"], ["last"]];
  assert.deepEqual(M.parseCsv(csv(rows)), rows);
  assert.equal(catalog[0].id, "pc:1");
  assert.equal(catalog[0].name, "青木 一");
  assert.equal(catalog[0].portraitUrl, "https://example.test/portrait.png");
  assert.equal(catalog[1].portraitUrl, "");
  assert.throws(() => M.catalogFromRows([["wrong header"]]));
});

test("source blocks use the global scenario number, keep GM separate, omit templates/placeholders and retain PL/PC pairs", () => {
  const sessions = M.sessionsFromRows(sourceRows);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].id, "#1");
  assert.equal(sessions[0].members.length, 2);
  assert.deepEqual(sessions[0].gms, ["GMは参加PCに含めない"]);
  assert.match(sessions[0].sourceUrl, /range=C5$/);
});

test("log links come from the scenario cell, not the author column, and unsafe links are rejected", () => {
  const archive = M.archiveFromHtml(archiveHtml);
  assert.equal(archive.get("#1").logUrl, "https://example.test/logs?part=1&all=true");
  assert.deepEqual(archive.get("#1").members, session("#1", "").members);
  assert.equal(M.safeUrl("javascript:alert(1)"), "");
  assert.equal(M.safeUrl("https://www.google.com/url?q=javascript%3Aalert(1)"), "");
  assert.equal(M.safeUrl("data:text/html,test"), "");
});

test("a repaired archive supplies members; unequal PL/PC lists retain the explicit source pairing", () => {
  const emptySource = session("#1", "2026/1/2", []);
  const repaired = M.buildDataset(catalog, [emptySource], M.archiveFromHtml(archiveHtml));
  assert.deepEqual(repaired.sessions[0].members, ["pc:1", "pc:2"]);
  const mismatched = M.archiveFromHtml(archiveRow("#1", "https://example.test/log", "テストPL", "青木 一, 赤井 二"));
  assert.equal(mismatched.get("#1").members, null);
  assert.deepEqual(M.buildDataset(catalog, [session("#1", "2026/1/2")], mismatched).sessions[0].members, ["pc:1", "pc:2"]);
});

test("split logs and duplicate members count once per holding; the same title on another holding counts again", () => {
  const duplicate = session("#1", "2026/1/3"); duplicate.members.push(duplicate.members[0]);
  const data = M.buildDataset(catalog, [session("#1", "2026/1/2"), duplicate, session("#2", "2026/2/2")]);
  assert.equal(data.sessions.length, 2);
  const peers = M.neighborhood(data, "pc:1");
  assert.equal(peers.length, 1);
  assert.equal(peers[0].count, 2);
  assert.deepEqual(peers[0].sessions.map(s => s.id), ["#2", "#1"]);
  assert.equal(data.sessions[0].end, "2026-01-03");
});

test("center-only filtering respects system, calendar year boundaries, and the minimum holding count", () => {
  const crossYear = session("#1", "2025/12/31-1/2");
  const data = M.buildDataset(catalog, [crossYear, session("#2", "2026/3/3"), { ...session("#3", "2026/3/3"), system: "CoC", table: "CoC" }]);
  assert.equal(M.neighborhood(data, "pc:1", { year: "2025" })[0].count, 1);
  assert.equal(M.neighborhood(data, "pc:1", { year: "2026", system: "SW2.5", minimum: 2 })[0].count, 2);
  assert.deepEqual(M.neighborhood(data, "pc:1", { year: "2024" }), []);
  assert.deepEqual(M.neighborhood(data, "pc:1", { minimum: 3 }), []);
  assert.deepEqual(M.neighborhood(data, "unknown"), []);
  assert.deepEqual(M.dateBounds("2024/2/29-3/2"), { start: "2024-02-29", end: "2024-03-02" });
  assert.equal(M.dateBounds("2025/2/29"), null);
});

test("names are normalized without mixing different players, systems, or exact table identities", () => {
  const otherPlayer = session("#2", "2026/2/2", [{ name: "青木一", player: "別PL" }, { name: "赤井二", player: "相手PL" }]);
  otherPlayer.table = "SW2.5-卓B";
  const data = M.buildDataset(catalog, [session("#1", "2026/1/2"), otherPlayer]);
  assert.deepEqual(data.sessions[0].members, ["pc:1", "pc:2"]);
  assert.deepEqual(data.sessions[1].members, ["pc:3", "pc:2"]);
  const duplicateName = [...catalog, { ...catalog[0], id: "pc:5", table: "SW2.5-卓C" }];
  const exact = M.buildDataset(duplicateName, [session("#1", "2026/1/2")]);
  assert.equal(exact.sessions[0].members[0], "pc:1");
  const ambiguous = M.buildDataset(duplicateName, [{ ...session("#1", "2026/1/2"), table: "SW2.5" }]);
  assert.equal(ambiguous.diagnostics.ambiguous, 1);
  assert.equal(ambiguous.sessions[0].members.includes("pc:1"), false);
});

test("unlisted PCs remain distinct records and invalid dates do not silently enter the count", () => {
  const unknown = { name: "未登録PC", player: "未登録PL" };
  const data = M.buildDataset(catalog, [session("#1", "2026/1/2", [unknown, { name: "赤井 二", player: "相手PL" }]), session("#2", "未定")]);
  assert.equal(data.diagnostics.missingDates, 1);
  assert.equal(data.characters.find(c => c.name === unknown.name).unlisted, true);
  assert.equal(M.neighborhood(data, "pc:2")[0].count, 1);
});

function response() {
  return { statusCode: 0, headers: {}, body: undefined, setHeader(key, value) { this.headers[key] = value; }, end(body) { this.body = body; } };
}
test("API reads only the four fixed public sources, supports HEAD, and caches complete responses only", async () => {
  const originalFetch = global.fetch, originalError = console.error;
  try {
    const calls = [];
    const payloads = [csv(catalogRows), csv(sourceRows), archiveHtml, csv(rosterRows)];
    global.fetch = async (url, options) => {
      assert.ok(SOURCES.includes(url)); assert.ok(options.signal instanceof AbortSignal); calls.push(url);
      return { ok: true, text: async () => payloads[SOURCES.indexOf(url)] };
    };
    const data = await loadCoappearances();
    assert.equal(calls.length, 4); assert.equal(data.sessions[0].members.length, 2);
    assert.deepEqual(data.roster.map(p => p.departed), [false, true]);
    const res = response();
    await handler({ method: "GET", url: "/api/coappearances?url=https://untrusted.test" }, res);
    assert.equal(res.statusCode, 200); assert.equal(JSON.parse(res.body).version, 1);
    assert.match(res.headers["Cache-Control"], /s-maxage=300/);
    const head = response(); await handler({ method: "HEAD" }, head);
    assert.equal(head.statusCode, 200); assert.equal(head.body, undefined);
    global.fetch = async url => {
      if (url === SOURCES[2]) throw new Error("log index timed out");
      return { ok: true, text: async () => payloads[SOURCES.indexOf(url)] };
    };
    const partial = response(); await handler({ method: "GET" }, partial);
    assert.equal(partial.statusCode, 200);
    const fallback = JSON.parse(partial.body);
    assert.equal(fallback.sessions[0].members.length, 2);
    assert.equal(fallback.diagnostics.logLinksUnavailable, true);
    assert.equal(partial.headers["Cache-Control"], "no-store");
    global.fetch = async url => {
      if (url === SOURCES[3]) throw new Error("roster timed out");
      return { ok: true, text: async () => payloads[SOURCES.indexOf(url)] };
    };
    const missingRoster = response(); await handler({ method: "GET" }, missingRoster);
    const withoutRoster = JSON.parse(missingRoster.body);
    assert.equal(missingRoster.statusCode, 200);
    assert.equal(withoutRoster.diagnostics.rosterUnavailable, true);
    assert.equal(withoutRoster.sessions[0].members.length, 2);
    assert.equal(withoutRoster.roster, undefined);
    assert.equal(missingRoster.headers["Cache-Control"], "no-store");
    global.fetch = async () => { assert.fail("POST must not fetch upstream"); };
    const rejected = response(); await handler({ method: "POST" }, rejected);
    assert.equal(rejected.statusCode, 405);
    console.error = () => {};
    global.fetch = async () => ({ ok: false, status: 503 });
    const failed = response(); await handler({ method: "GET" }, failed);
    assert.equal(failed.statusCode, 502); assert.equal(failed.headers["Cache-Control"], "no-store");
  } finally { global.fetch = originalFetch; console.error = originalError; }
});
