const { test } = require("node:test");
const assert = require("node:assert/strict");
const Model = require("../js/coappearance-model.js");
const { characters, automaticGroups } = require("./fixtures/coappearance-registry-catalog.json");
const registry = import("../js/coappearance-registry.js");
const originals = new Map(characters.map(character => [character.id, character]));
const sessions = characters.map((character, index) => ({ id: "#" + index, title: "テスト開催", date: "2026/1/1", start: "2026-01-01", end: "2026-01-01", system: character.system, members: [character.id], gms: ["進行役"] }));
sessions.push({ id: "#shared", title: "同じ開催", date: "2025/12/31-2026/1/1", start: "2025-12-31", end: "2026-01-01", system: "マモブル", members: ["pc:419", "pc:705", "pc:328", "pc:368", "pc:9", "pc:760"], gms: ["進行役"] });
const data = { version: 1, characters: characters.map(c => ({ ...c, appearances: sessions.filter(s => s.members.includes(c.id)).length })), sessions };
function freeze(value) { Object.freeze(value); for (const child of Object.values(value)) if (child && typeof child === "object" && !Object.isFrozen(child)) freeze(child); return value; }
freeze(data);

test("approved registry counts, unique group IDs, leaders, notes and catalog references are exact", async () => {
  const { conversions, teams } = await registry;
  assert.equal(conversions.length, 15);
  assert.equal(conversions.flatMap(group => group.members).length, 31);
  assert.equal(teams.length, 29);
  assert.equal(teams.flatMap(group => group.members).length, 133);
  assert.equal(new Set(teams.flatMap(group => group.members)).size, 132);
  assert.equal(new Set([...conversions, ...teams].map(group => group.id)).size, 44);
  for (const group of [...conversions, ...teams]) {
    assert.equal(new Set(group.members).size, group.members.length, group.id);
    for (const id of group.members) assert.ok(originals.has(id), id);
    if (group.leader) assert.ok(group.members.includes(group.leader), group.id);
    for (const id of Object.keys(group.memberNotes || {})) assert.ok(group.members.includes(id), id);
  }
  assert.deepEqual(Model.registryDiagnostics({ conversions, teams }, characters), { missing: [], playerMismatches: [] });
  assert.deepEqual(teams.filter(team => team.system === "マモブル").map(team => team.members.length).sort((a,b) => a-b), [4,5,5,5,5,6,6,7]);
  assert.equal(teams.filter(team => team.system === "サタスペ").length, 10);
  assert.equal(teams.filter(team => team.system === "CoC").length, 11);
});

test("all 15 approved manual groups merge only in converted mode and retain the two existing group IDs", async () => {
  const { conversions } = await registry;
  assert.deepEqual(conversions.slice(0, 2).map(group => group.id), ["sherry-rachel", "liyu-meiyou"]);
  const named = Model.groupDataset(data, "name"), converted = Model.groupDataset(data, "converted", conversions);
  const automaticIds = new Set(automaticGroups.flatMap(group => group.members));
  assert.equal(conversions.some(group => group.members.some(id => automaticIds.has(id))), false, "automatic pairs are not registered twice");
  for (const group of conversions) {
    const ids = group.members.map(id => converted.identityById.get(id));
    assert.equal(new Set(ids).size, 1, group.id);
    assert.equal(new Set(group.members.map(id => named.identityById.get(id))).size, group.members.length, group.id);
    const merged = converted.characters.find(character => character.id === ids[0]);
    assert.equal(merged.name, group.name);
    assert.deepEqual(new Set(merged.variants.map(character => character.id)), new Set(group.members), "no unapproved identity expansion: " + group.id);
  }
});

test("all 13 approved automatic groups merge by existing name normalization without manual entries", async () => {
  assert.equal(automaticGroups.length, 13);
  assert.equal(automaticGroups.flatMap(group => group.members).length, 27);
  for (const mode of ["name", "converted"]) {
    const view = Model.groupDataset(data, mode, (await registry).conversions);
    for (const group of automaticGroups) assert.equal(new Set(group.members.map(id => view.identityById.get(id))).size, 1, mode + ": " + group.name);
  }
  assert.equal(Model.groupDataset(data).characters.length, characters.length);
});

test("different PLs and unapproved suffix variants cannot be pulled into a registered conversion", async () => {
  const { conversions } = await registry;
  const extra = [
    { id: "other-pl", name: "シェリー", alias: "シェリー", player: "別PL" },
    { id: "unapproved-suffix", name: "ハンナ（別衣装）", alias: "ハンナ", player: "くろみうむ" },
  ];
  const view = Model.groupDataset({ ...data, characters: [...data.characters, ...extra] }, "converted", conversions);
  for (const character of extra) assert.equal(view.identityById.get(character.id), character.id);
  const wrong = conversions.map(group => group.id === "sherry-rachel" ? { ...group, members: [...group.members, "other-pl"] } : group);
  const protectedView = Model.groupDataset({ ...data, characters: [...data.characters, ...extra] }, "converted", wrong);
  assert.equal(protectedView.identityById.get("other-pl"), "other-pl");
});

test("multiple memberships and approved exceptions preserve their original IDs and notes", async () => {
  const { teams } = await registry, index = Model.createTeamIndex(teams);
  assert.deepEqual(Model.characterTeams(originals.get("pc:328"), index).map(entry => entry.team.id), ["dokidoki-multicultural", "misogi"]);
  const byId = new Map(teams.map(team => [team.id, team]));
  assert.deepEqual(byId.get("baby-yggdrasil").members, ["pc:332", "pc:333", "pc:334", "pc:335", "pc:336", "pc:337", "pc:338"]);
  assert.ok(!byId.get("baby-yggdrasil").members.includes("pc:339"));
  assert.ok(!byId.get("baby-yggdrasil").members.includes("pc:314"));
  assert.equal(byId.get("little-thunder").members.length, 7);
  assert.match(byId.get("little-thunder").memberNotes["pc:1099"], /助っ人/);
  assert.equal(byId.get("capricorn").members.length, 4);
  assert.equal(byId.get("capricorn").memberNotes["pc:118"], "過去所属");
  assert.equal(byId.get("azsa").members.length, 2);
  assert.equal(byId.get("tabletop-center").leader, undefined);
});

test("merged characters show only the registered variant's membership, never their other system's identity", async () => {
  const { teams, conversions } = await registry, index = Model.createTeamIndex(teams);
  const view = Model.groupDataset(data, "converted", conversions);
  for (const [registered, others, teamId] of [
    ["pc:419", ["pc:705"], "misogi"],
    ["pc:368", ["pc:9", "pc:760"], "d100"],
    ["pc:1099", ["pc:1097"], "little-thunder"],
  ]) {
    const merged = view.characters.find(character => character.id === view.identityById.get(registered));
    const affiliation = Model.characterTeams(merged, index).find(entry => entry.team.id === teamId);
    assert.deepEqual(affiliation.memberships.map(item => item.memberId), [registered]);
    for (const id of others) assert.ok(!Model.characterTeams(originals.get(id), index).some(entry => entry.team.id === teamId));
    const roster = Model.teamRoster(affiliation.team, originals, view);
    const member = roster.members.find(member => member.character.id === merged.id);
    assert.deepEqual(member.memberships.map(item => item.memberId), [registered]);
  }
});

test("a team roster deduplicates a merged display ID while retaining each original membership", async () => {
  const { conversions } = await registry;
  const team = { id: "test", members: ["pc:419", "pc:705"], leader: "pc:419", memberNotes: { "pc:705": "補足" } };
  const view = Model.groupDataset(data, "converted", conversions);
  const roster = Model.teamRoster(team, originals, view);
  assert.equal(roster.members.length, 1);
  assert.deepEqual(roster.members[0].memberships.map(item => item.memberId), team.members);
  assert.equal(roster.members[0].memberships[0].leader, true);
  assert.equal(roster.members[0].memberships[1].note, "補足");
});

test("missing display IDs are diagnosed, omitted from the roster, and kept in the registry", async () => {
  const { conversions, teams } = await registry;
  const reduced = data.characters.filter(character => character.id !== "pc:328" && character.id !== "pc:705");
  const issues = Model.registryDiagnostics({ conversions, teams }, reduced);
  assert.equal(issues.missing.filter(issue => issue.kind === "team" && issue.members.includes("pc:328")).length, 2);
  assert.ok(issues.missing.some(issue => issue.kind === "conversion" && issue.members.includes("pc:705")));
  const view = Model.groupDataset({ ...data, characters: reduced }, "converted", conversions);
  const team = teams.find(team => team.id === "misogi"), roster = Model.teamRoster(team, new Map(reduced.map(c => [c.id, c])), view);
  assert.deepEqual(roster.missing, ["pc:328"]);
  assert.equal(roster.members.length, 3);
  assert.equal(team.members.length, 4);
});

test("membership lookup leaves appearances, coappearance histories, filters and PL/GM counts intact", async () => {
  const { conversions, teams } = await registry, index = Model.createTeamIndex(teams);
  const before = JSON.stringify(data);
  for (const mode of ["individual", "name", "converted"]) {
    const view = Model.groupDataset(data, mode, conversions);
    const snapshot = () => JSON.stringify({
      counts: view.characters.map(c => [c.id, c.appearances]),
      neighborhoods: view.characters.map(c => [{}, { year: "2025" }, { system: "マモブル", minimum: 2 }].map(filters => Model.neighborhood(view, c.id, filters))),
      universe: Model.universeList(view, view.characters, { year: "2026", minimumAppearances: 2 }),
      withGM: Model.playerDataset(view), withoutGM: Model.playerDataset(view, { includeGM: false }),
    });
    const initial = snapshot();
    for (const c of view.characters) Model.characterTeams(c, index);
    for (const team of teams) Model.teamRoster(team, originals, view);
    assert.equal(snapshot(), initial, mode);
    assert.ok(Model.playerDataset(view).characters.every(c => Model.characterTeams(c, index).length === 0));
  }
  assert.equal(JSON.stringify(data), before);
});

test("map enclosures use only two or more visible distinct PCs and preserve multiple teams", async () => {
  const { teams } = await registry, index = Model.createTeamIndex(teams);
  const shown = ["pc:328", "pc:327", "pc:419", "pc:420", "pc:9"].map(id => originals.get(id));
  const before = JSON.stringify(shown);
  const groups = Model.visibleTeams([...shown, shown[0], { ...shown[1], kind: "player" }, { ...shown[2], role: "gm", id: "gm:419" }], index);
  assert.deepEqual(groups.map(group => [group.team.id, group.members.map(member => member.id)]), [
    ["dokidoki-multicultural", ["pc:328", "pc:327"]],
    ["misogi", ["pc:328", "pc:419", "pc:420"]],
  ]);
  assert.deepEqual(Model.visibleTeams([shown[0], shown[0]], index), [], "one PC is never a group of two");
  assert.deepEqual(Model.visibleTeams(shown.map(c => ({ ...c, kind: "player" })), index), []);
  assert.equal(JSON.stringify(shown), before);
});

test("visible merged enclosures retain each membership's original variant without inventing members", async () => {
  const { teams, conversions } = await registry, index = Model.createTeamIndex(teams);
  const view = Model.groupDataset(data, "converted", conversions);
  const ids = ["pc:705", "pc:328", "pc:9", "pc:364", "pc:1097", "pc:943"];
  const shown = ids.map(id => view.characters.find(c => c.id === view.identityById.get(id)));
  const groups = Model.visibleTeams(shown, index);
  for (const [teamId, sourceId] of [["misogi", "pc:419"], ["d100", "pc:368"], ["little-thunder", "pc:1099"]]) {
    const group = groups.find(group => group.team.id === teamId);
    assert.equal(group.members.length, 2);
    assert.ok(group.members.some(member => member.memberships.some(membership => membership.memberId === sourceId)));
  }
  assert.deepEqual(Model.visibleTeams(ids.map(id => originals.get(id)), index), [], "other variants do not inherit team membership in individual mode");
});
