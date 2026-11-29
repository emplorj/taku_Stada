const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("js/enj_characters.js", "utf8");
const portrait = { kind: "character", data: { name: "テストキャラクター", iconUrl: "https://example.test/main.png",
  faces: Array.from({ length: 6 }, (_, index) => ({ iconUrl: `https://example.test/face-${index}.png`, label: `@表情${index}` })),
} };
const sample = { kind: "character", data: {
  name: "テストキャラクター", playerName: "テストPL", externalUrl: "https://example.test/sheet?id=sample",
  status: [{ label: "HP", value: "37", max: "37" }, { label: "MP", value: "39", max: "39" }],
  params: [{ label: "知力", value: "21" }], faces: [], x: 0, y: 0, z: 0, angle: 0, width: 4, height: 4,
  active: true, secret: false, invisible: false, hideStatus: false, color: "", roomId: null, speaking: true,
  commands: "2d+{知力} 知識判定\n//知力B=({知力}/6)\n", memo: "テストキャラクター（通常）\nテスト用メモ",
} };
const input = JSON.stringify(sample).replace("https://example.test/sheet", "https\\://example.test/sheet");

function merger() {
  const character = { id: "999", registrationName: "テストキャラクター", variants: [{
    name: "テストキャラクター（通常）", hasDifference: true, differenceJson: JSON.stringify(portrait),
  }] };
  const state = { characters: [
    { id: "1", registrationName: "知識", variants: [{ name: "知識", differenceJson: JSON.stringify(portrait) }] }, character,
  ], mergeSelection: null };
  const context = vm.createContext({ state, URL, location: { href: "https://taku-stada.vercel.app/enj_characters" } });
  const slice = (start, end) => source.slice(source.indexOf(start), source.indexOf(end));
  vm.runInContext(slice("  function safeUrl(", "  function commentAuthorKeys(") +
    slice("  function displayableImageUrl(", "  function shuffled(") +
    slice("  function parseJsonLoose(", "  function normalizeCharacter(") +
    slice("  function mergeSelectionForInput(", "  async function runCharacterMerge("), context);
  return { context, state, character, read: context.readMergeInput,
    merge(value = input, selected = null) { return context.mergeCharacterJson(value, selected); } };
}

test("escaped-URL JSON receives the matching character's six faces with every other field preserved", () => {
  const page = merger();
  assert.throws(() => JSON.parse(input));
  const before = JSON.parse(input.replace("https\\://", "https://"));
  const result = page.merge();
  assert.equal(result.error, undefined);
  const merged = JSON.parse(result.value);
  assert.equal(merged.data.iconUrl, portrait.data.iconUrl);
  assert.deepEqual(merged.data.faces, portrait.data.faces);
  assert.equal(merged.data.status[0].value, "37");
  assert.equal(merged.data.status[1].value, "39");
  assert.equal(merged.data.commands, before.data.commands);
  delete merged.data.iconUrl;
  merged.data.faces = before.data.faces;
  assert.deepEqual(merged, before);
  assert.equal(page.context.mergeSelectionForInput(input).character.id, "999");
});

test("existing expressions survive, repeated merges are idempotent, and palette/color/name stay intact", () => {
  const page = merger();
  const before = JSON.parse(JSON.stringify(page.read(input).parsed));
  before.data.name = "テストキャラクター（卓用）";
  before.data.color = "";
  before.data.faces = [{ iconUrl: "https://example.test/existing.png", label: "@自作", custom: true }, portrait.data.faces[0]];
  page.character.variants[0].differenceJson = JSON.stringify({ ...portrait, commands: "置き換えてはいけない", data: { ...portrait.data, commands: "こちらも変更しない" } });
  const selected = { character: page.character, variant: page.character.variants[0] };
  const result = JSON.parse(page.merge(JSON.stringify(before), selected).value);
  assert.equal(result.data.faces.length, 7);
  assert.deepEqual(result.data.faces[0], before.data.faces[0]);
  assert.equal(result.data.commands, before.data.commands);
  assert.equal(result.data.name, before.data.name);
  assert.equal(result.data.color, "");
  assert.equal(result.commands, undefined);
  assert.deepEqual(JSON.parse(page.merge(JSON.stringify(result), selected).value), result);
});

test("code blocks and spreadsheet/string-quoted JSON are accepted without changing valid escapes", () => {
  const page = merger();
  const data = page.read(input).parsed;
  data.data.commands += '\nLiteral \\: / quote " / regex \\d+';
  const json = JSON.stringify(data).replace("https://example.test/sheet", "https\\://example.test/sheet");
  for (const value of [json, '```json\n' + json + '\n```', '"' + json.replace(/"/g, '""') + '"', JSON.stringify(JSON.stringify(data))]) {
    const result = page.merge(value);
    assert.equal(result.error, undefined);
    assert.equal(JSON.parse(result.value).data.commands, data.data.commands);
  }
});

test("malformed JSON and unrelated payload types produce errors instead of a blank replacement token", () => {
  const page = merger();
  for (const value of ['{"kind":"character","data":{"name":"テスト"', '{"kind":"character","data":"テスト"}', '[]', '{"kind":"scene","data":{}}']) {
    const result = page.merge(value);
    assert.ok(result.error);
    assert.equal(result.value, undefined);
    assert.equal(page.context.mergeSelectionForInput(value), null);
  }
});

test("a catalog portrait without expression JSON can be added, and name-only creation still works", () => {
  const page = merger();
  page.character.variants[0].differenceJson = "";
  page.character.variants[0].fullBodyUrl = "https://drive.google.com/file/d/portrait-file/view";
  const result = JSON.parse(page.merge().value);
  assert.equal(result.data.iconUrl, "https://drive.google.com/thumbnail?id=portrait-file&sz=w1200");
  assert.deepEqual(result.data.faces, []);
  assert.equal(result.data.status[0].value, "37");
  const created = JSON.parse(page.merge("テストキャラクター").value);
  assert.equal(created.data.name, "テストキャラクター");
  assert.equal(created.kind, "character");
});

test("choosing a catalog character does not overwrite pasted JSON", () => {
  const page = merger();
  let change;
  const mergeInput = { value: input };
  Object.assign(page.context, { mergeInput, mergeSelect: { value: "999:0", addEventListener(type, callback) { change = callback; } },
    mergeStatus: {}, selectedMergeVariant: () => ({ character: page.character, variant: page.character.variants[0] }) });
  vm.runInContext(source.slice(source.indexOf('  mergeSelect.addEventListener("change"'), source.indexOf('  mergeInput.addEventListener("input"')), page.context);
  change();
  assert.equal(mergeInput.value, input);
  mergeInput.value = "";
  change();
  assert.equal(mergeInput.value, "テストキャラクター（通常）");
});
