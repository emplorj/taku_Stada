const { test } = require("node:test");
const assert = require("node:assert/strict");
const M = require("../js/coappearance-model.js");
const character = (id, player, system = "SW2.5") => ({ id, name: "同名PC", player, system, table: system, portraitUrl: "https://example.test/face.png" });
const session = (id, members, system = "SW2.5", start = "2026-01-01", end = start) => ({ id, members, system, start, end, title: "同じシナリオ名", logUrl: "https://example.test/log" });

test("roster uses the x checkbox and never treats another checkbox or the string FALSE as a departure", () => {
  const rows = [["案内"], ["ID", "おなまえ", "よみ", "SW", "x", ""],
    [1, "現在の人", "げんざい", true, "FALSE"], [2, "過去の人", "かこ", false, "TRUE"],
    [3, "空欄の人", "", true, ""], [4, "真偽値の人", "", false, true], ["", "", "", true, true]];
  assert.deepEqual(M.rosterFromRows(rows).map(p => [p.name, p.reading, p.departed]), [
    ["現在の人", "げんざい", false], ["過去の人", "かこ", true], ["空欄の人", "", false], ["真偽値の人", "", true],
  ]);
  assert.throws(() => M.rosterFromRows([["おなまえ", "x"]]));
});

test("roster filtering leaves past PLs in counts/history and current members without sessions remain selectable", () => {
  const data = { characters: [character("a", "現在A"), character("b", "過去B"), character("c", "名簿未登録")],
    sessions: [session("#1", ["a", "b", "c"])], roster: [
      { name: "現在A", reading: "げんざい", departed: false }, { name: "過去B", reading: "かこ", departed: true },
      { name: "初参加待ち", reading: "はつさんか", departed: false },
    ] };
  const view = M.playerDataset(data), original = JSON.stringify(data);
  assert.equal(M.playerList(view.characters).some(p => p.name === "過去B"), false);
  assert.equal(M.playerList(view.characters, { query: "過去B" }).some(p => p.name === "過去B"), true);
  assert.equal(M.playerList(view.characters, { system: "SW2.5" }).some(p => p.name === "過去B"), true);
  assert.equal(M.playerList(view.characters, { year: "2026" }).some(p => p.name === "過去B"), true);
  assert.equal(M.playerList(view.characters, { query: "現在" }).some(p => p.name === "過去B"), false);
  assert.ok(M.playerList(view.characters).some(p => p.name === "名簿未登録"));
  assert.equal(view.characters.find(p => p.name === "初参加待ち").appearances, 0);
  assert.equal(M.neighborhood(view, "pl:現在A").find(p => p.id === "pl:過去B").count, 1);
  assert.equal(M.neighborhood(view, "pl:過去B")[0].sessions[0].id, "#1");
  assert.equal(JSON.stringify(data), original);
});

test("roster membership follows known PL aliases, and list ordering uses readings or participation", () => {
  const data = { characters: [character("a", "vara"), character("b", "viw")], sessions: [session("#1", ["a", "b"]), session("#2", ["b"])],
    roster: [{ name: "☭", reading: "ばら", departed: true }, { name: "ゔぃw", reading: "びう", departed: false }] };
  const view = M.playerDataset(data);
  assert.deepEqual(M.playerList(view.characters).map(p => p.id), ["pl:ゔぃw"]);
  assert.deepEqual(M.playerList(view.characters, { year: "2026" }).map(p => p.id), ["pl:☭", "pl:ゔぃw"]);
  assert.deepEqual(M.playerList(view.characters, { query: "vara" }).map(p => p.id), ["pl:☭"]);
  assert.deepEqual(M.playerList(view.characters, { year: "2026", sort: "appearances" }).map(p => p.appearances), [2, 1]);
});

test("PL count colors use broader thresholds than PC coappearances", () => {
  assert.deepEqual([1, 4, 5, 9, 10, 19, 20, 100].map(n => M.countTier(n, "player")), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual([1, 2, 3, 4, 5, 20].map(n => M.countTier(n)), [1, 2, 3, 3, 4, 4]);
});

test("PLs using multiple PCs, repeated members and split logs count once per holding", () => {
  const data = { characters: [character("a", "参加者A"), character("b", "参加者A"), character("c", "参加者B")],
    sessions: [session("#1", ["a", "b", "a", "c"]), session("#1", ["b", "c"]), session("#2", ["a", "c"])] };
  const original = JSON.stringify(data), view = M.playerDataset(data);
  assert.equal(view.characters.length, 2);
  assert.equal(view.sessions.length, 2);
  assert.deepEqual(view.sessions[0].members, ["pl:参加者A", "pl:参加者B"]);
  assert.equal(view.characters[0].appearances, 2);
  assert.equal(view.identityById.get("a"), view.identityById.get("b"));
  const peers = M.neighborhood(view, "pl:参加者A");
  assert.deepEqual(peers.map(p => [p.id, p.count]), [["pl:参加者B", 2]]);
  assert.equal(peers[0].sessions[0].logUrl, "https://example.test/log");
  assert.equal(JSON.stringify(data), original);
  assert.ok(view.characters.every(c => c.kind === "player" && !c.portraitUrl));
});

test("PL filters respect systems, year boundaries and minimum counts without changing lifetime participation", () => {
  const data = { characters: [character("a", "参加者A"), character("b", "参加者A", "DX3"), character("c", "参加者B")],
    sessions: [session("#1", ["a", "c"], "SW2.5", "2025-12-31", "2026-01-02"), session("#2", ["a", "c"]),
      session("#3", ["b", "c"], "DX3"), session("#4", ["b"], "DX3")] };
  const view = M.playerDataset(data);
  assert.equal(view.characters.find(p => p.id === "pl:参加者A").appearances, 4);
  assert.deepEqual(view.characters[0].systems, ["SW2.5", "DX3"]);
  assert.equal(M.neighborhood(view, "pl:参加者A")[0].count, 3);
  assert.equal(M.neighborhood(view, "pl:参加者A", { year: "2025" })[0].count, 1);
  assert.equal(M.neighborhood(view, "pl:参加者A", { system: "SW2.5", year: "2026", minimum: 2 })[0].count, 2);
  assert.deepEqual(M.neighborhood(view, "pl:参加者A", { system: "DX3", minimum: 2 }), []);
});

test("known PL aliases merge, different PLs stay separate and unknown PLs never become a shared person", () => {
  const characters = [character("a", "vara"), character("b", "☭"), character("c", "viw"), character("d", "ゔぃw"),
    character("e", "別のPL"), ...["", "PL不明", "不明", "//未記入"].map((pl, i) => character("unknown" + i, pl))];
  const view = M.playerDataset({ characters, sessions: [session("#1", characters.map(c => c.id))] });
  assert.equal(view.characters.length, 3);
  assert.equal(view.identityById.get("a"), view.identityById.get("b"));
  assert.equal(view.identityById.get("c"), view.identityById.get("d"));
  assert.match(view.characters.find(p => p.id === "pl:☭").alias, /vara/);
  assert.equal(M.neighborhood(view, "pl:☭").length, 2);
  assert.equal(view.identityById.has("unknown1"), false);
});

test("an identified PL survives an ambiguous PC match, while GM records remain separate from PCs", () => {
  const catalog = [{ ...character("a", "参加者A"), table: "SW2.5-卓A" }, { ...character("b", "参加者A"), table: "SW2.5-卓B" }];
  const rows = [["", "シナリオ#1", "テスト"], ["", "日付", "2026/1/1"], ["", "システム#1", "SW2.5"],
    ["", "GM", "GMの人"], ["", "PL", "PC名"], ["", "参加者A", "同名PC"]];
  const data = M.buildDataset(catalog, M.sessionsFromRows(rows));
  assert.equal(data.diagnostics.ambiguous, 1);
  assert.equal(data.characters.length, 0);
  assert.deepEqual(data.sessions[0].players, ["参加者A"]);
  const view = M.playerDataset(data, { includeGM: false });
  assert.deepEqual(view.characters.map(c => [c.name, c.appearances]), [["参加者A", 1]]);
  assert.deepEqual(M.neighborhood(view, "pl:参加者A"), []);
});

test("GM participation is on by default, role switches and duplicate PCs still count each holding once", () => {
  const data = { characters: [character("a", "参加者A"), character("b", "参加者B"), character("c", "参加者A")],
    sessions: [{ ...session("#1", ["a", "b", "c"]), gms: ["GMの人", "GMの人"] },
      { ...session("#1", ["a", "b"]), gms: ["GMの人"] },
      { ...session("#2", ["b"]), players: ["GMの人", "参加者B"], gms: ["参加者A"] }] };
  const original = JSON.stringify(data), withGM = M.playerDataset(data), withoutGM = M.playerDataset(data, { includeGM: false });
  assert.equal(withGM.characters.find(p => p.name === "参加者A").appearances, 2);
  assert.equal(withGM.characters.find(p => p.name === "GMの人").appearances, 2);
  assert.equal(M.neighborhood(withGM, "pl:参加者A").find(p => p.id === "pl:GMの人").count, 2);
  assert.equal(M.neighborhood(withGM, "pl:参加者A").find(p => p.id === "pl:参加者B").count, 2);
  assert.equal(M.neighborhood(withoutGM, "pl:参加者A").find(p => p.id === "pl:参加者B").count, 1);
  assert.equal(M.neighborhood(withoutGM, "pl:参加者A").some(p => p.id === "pl:GMの人"), false);
  assert.equal(JSON.stringify(data), original);
});

test("GM/PL double roles and co-GMs never create self edges or duplicate participation", () => {
  const data = { characters: [character("a", "兼任")], sessions: [
    { ...session("#1", ["a"]), gms: ["兼任", "共同GM"] }, { ...session("#2", []), gms: ["共同GM"] },
  ] };
  const view = M.playerDataset(data);
  assert.equal(view.characters.find(p => p.name === "兼任").appearances, 1);
  assert.equal(view.characters.find(p => p.name === "共同GM").appearances, 2);
  assert.deepEqual(M.neighborhood(view, "pl:兼任").map(p => [p.id, p.count]), [["pl:共同GM", 1]]);
});

test("source GM names and archive GM fallback are preserved without adding GM characters", () => {
  const rows = [["", "シナリオ#1", "テスト"], ["", "日付", "2026/1/1"], ["", "システム#1", "SW2.5"],
    ["", "GM", "進行役、共同GM"], ["", "PL", "PC名"], ["", "参加者A", "同名PC"]];
  const parsed = M.sessionsFromRows(rows);
  assert.deepEqual(parsed[0].gms, ["進行役", "共同GM"]);
  const catalog = [character("a", "参加者A")], data = M.buildDataset(catalog, parsed);
  assert.deepEqual(data.sessions[0].gms, ["進行役", "共同GM"]);
  assert.deepEqual(data.sessions[0].members, ["a"]);
  assert.equal(data.characters[0].appearances, 1);
  const fallback = M.buildDataset(catalog, [{ ...parsed[0], gms: [] }], new Map([["#1", { gms: ["アーカイブGM"] }]]));
  assert.deepEqual(fallback.sessions[0].gms, ["アーカイブGM"]);
  const empty = M.buildDataset([], [{ ...parsed[0], members: [] }]);
  assert.equal(empty.sessions.length, 1);
  assert.equal(M.playerDataset(empty).characters.length, 2);
});

test("explicit PL membership and legacy PC-only membership produce the same count", () => {
  const characters = [character("a", "参加者A"), character("b", "参加者B")];
  const legacy = { characters, sessions: [session("#1", ["a", "b"])] };
  const current = { characters, sessions: [{ ...session("#1", ["a", "b"]), players: ["参加者A", "参加者B", "参加者A"] }] };
  assert.deepEqual(M.playerDataset(legacy).characters, M.playerDataset(current).characters);
  const counts = data => M.neighborhood(M.playerDataset(data), "pl:参加者A").map(peer => ({ id: peer.id, count: peer.count, sessions: peer.sessions.map(s => s.id) }));
  assert.deepEqual(counts(legacy), counts(current));
});

test("PL history retains each holding's exact PCs, multiple PCs and GM roles across aliases", () => {
  const characters = [character("a", "vara"), character("b", "☭"), character("c", "別のPL")];
  const data = { characters, sessions: [{ ...session("#1", ["a", "a", "c"]), gms: ["☭"] },
    { ...session("#1", ["b"]), gms: ["別のPL"] }, session("#2", ["c"])] };
  const view = M.playerDataset(data), byId = new Map(characters.map(c => [c.id, c]));
  const cast = M.sessionCast(view.sessions[0], M.playerId("vara"), byId);
  assert.deepEqual(cast.characters.map(c => c.id), ["a", "b"]);
  assert.equal(cast.gm, true);
  assert.equal(M.sessionCast(view.sessions[0], M.playerId("別のPL"), byId).gm, true);
  assert.deepEqual(M.sessionCast(view.sessions[1], M.playerId("vara"), byId), { characters: [], gm: false });
  assert.equal(M.playerId("PL不明"), "");
});

test("PC GM summaries deduplicate holdings and GM aliases across merged character variants", () => {
  const data = { sessions: [
    { ...session("#1", ["a", "b"]), gms: ["vara", "☭", "別GM"] },
    { ...session("#1", ["b"]), gms: ["vara"] },
    { ...session("#2", ["b"]), gms: ["☭"] },
    { ...session("#3", ["other"]), gms: ["別GM"] },
  ] };
  const gms = M.characterGms(data, ["a", "b"]);
  assert.deepEqual(gms.map(gm => [gm.id, gm.count]), [[M.playerId("vara"), 2], [M.playerId("別GM"), 1]]);
  assert.deepEqual(gms[0].sessions.find(s => s.id === "#1").members, ["a", "b"]);
  assert.deepEqual(M.characterGms(data, ["a"]).map(gm => gm.count), [1, 1]);
  assert.deepEqual(M.characterGms(data, ["missing"]), []);
});

test("GM graph peers respect system, period and minimum holding filters", () => {
  const data = { sessions: [
    { ...session("#1", ["a"], "SW2.5", "2025-12-31", "2026-01-02"), gms: ["担当者"] },
    { ...session("#2", ["a"], "SW2.5"), gms: ["担当者"] },
    { ...session("#3", ["b"], "DX3"), gms: ["担当者"] },
  ] };
  const peers = M.characterGms(data, ["a", "b"], { system: "SW2.5", year: "2026", minimum: 2 });
  assert.equal(peers[0].count, 2);
  assert.equal(peers[0].sessions.length, 2);
  assert.equal(M.characterGms(data, ["a"], { year: "2025" })[0].count, 1);
  assert.deepEqual(M.characterGms(data, ["a", "b"], { system: "DX3", minimum: 2 }), []);
});

test("player map fills spare slots only, preserving history order and the full list", () => {
  const peers = ["past1", "a", "past2", "b", "c"].map(id => ({ id }));
  const players = new Map(peers.map(({ id }) => [id, { departed: id.startsWith("past") }]));
  const shown = (limit, previous) => M.playerMapPeers(peers, players, limit, previous).map(p => p.id);
  assert.deepEqual(shown(3, "past1"), ["a", "b", "c"]);
  assert.deepEqual(shown(2, "c"), ["a", "c"]);
  assert.deepEqual(shown(4), ["past1", "a", "b", "c"]);
  assert.deepEqual(shown(4, "past2"), ["a", "past2", "b", "c"]);
  assert.deepEqual(shown(6), ["past1", "a", "past2", "b", "c"]);
  assert.deepEqual(M.playerMapPeers(peers, new Map(), 2), peers.slice(0, 2));
  assert.deepEqual(peers.map(p => p.id), ["past1", "a", "past2", "b", "c"]);
});
