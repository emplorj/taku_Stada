const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const apiSource = fs.readFileSync("api/koma-maker.js", "utf8");
const pageSource = fs.readFileSync("js/koma-maker-page.js", "utf8");
const sheet = "https://character-sheets.appspot.com/satasupe/edit.html?key=fictional";
const html = '<title>検証用</title><input id="base.gift.body.value" value="7">';
const sheetData = {
  base: { name: "検証用探索者", abl: { life: { value: "4" } }, gift: {}, power: { initiative: "6" } },
  cond: { body: { value: "2" }, mental: { value: "3" }, wallet: { value: "1" } },
};
const tick = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
function response(value) {
  return { ok: true, text: async () => typeof value === "string" ? value : JSON.stringify(value), json: async () => value };
}
function api(fetch, env = {}) {
  const context = { module: { exports: {} }, exports: {}, process: { env }, URL, fetch };
  vm.runInNewContext(apiSource, context);
  return () => new Promise(resolve => {
    const res = { setHeader() {}, end(value) { resolve({ status: this.statusCode, body: JSON.parse(value) }); } };
    context.module.exports({ method: "POST", body: { sheet } }, res);
  });
}

for (const phantomFails of [false, true]) {
  test(`Satasupe starts JSON alongside HTML and waits for both (Phantom fallback: ${phantomFails})`, async t => {
    const pendingHtml = deferred(), pendingJson = deferred();
    t.after(() => { pendingHtml.resolve(response(html)); pendingJson.resolve(response(sheetData)); });
    const calls = [];
    const invoke = api(async url => {
      const parsed = new URL(url);
      if (parsed.hostname === "phantomjscloud.com") {
        calls.push("phantom");
        throw new Error("renderer unavailable");
      }
      const json = parsed.pathname.endsWith("/display");
      calls.push(json ? "json" : "html");
      return json ? pendingJson.promise : pendingHtml.promise;
    }, phantomFails ? { PHANTOMJSCLOUD_ID: "fictional-key" } : {});
    let finished = false;
    const result = invoke().then(value => { finished = true; return value; });
    await tick();
    assert.equal(calls.filter(value => value === "html").length, 1);
    assert.equal(calls.filter(value => value === "json").length, 1);
    pendingHtml.resolve(response(html));
    await tick();
    assert.equal(finished, false, "conversion must wait for the JSON body");
    pendingJson.resolve(response(sheetData));
    const converted = await result;
    assert.equal(converted.status, 200);
    const character = JSON.parse(converted.body.out);
    assert.equal(character.data.name, sheetData.base.name);
    assert.equal(character.data.initiative, 6);
    assert.equal(character.data.params.find(param => param.label === "肉体").value, "7");
    assert.deepEqual(character.data.status.slice(0, 3), [
      { label: "肉体点", value: 8, max: 10 },
      { label: "精神点", value: 7, max: 10 },
      { label: "サイフ", value: 3, max: 4 },
    ]);
  });
}

test("Satasupe keeps rendered HTML and waits for it when JSON finishes first", async t => {
  const pendingHtml = deferred();
  t.after(() => pendingHtml.resolve(response({ content: { data: html } })));
  const calls = [];
  const invoke = api(async url => {
    const parsed = new URL(url);
    calls.push(parsed.hostname);
    if (parsed.hostname === "phantomjscloud.com") return pendingHtml.promise;
    assert.equal(parsed.pathname.endsWith("/display"), true, "raw HTML must not be fetched after rendering succeeds");
    return response(sheetData);
  }, { PHANTOMJSCLOUD_ID: "fictional-key" });
  let finished = false;
  const result = invoke().then(value => { finished = true; return value; });
  await tick();
  assert.equal(calls.length, 2);
  assert.equal(finished, false);
  pendingHtml.resolve(response({ content: { data: html } }));
  const converted = await result;
  assert.equal(converted.status, 200);
  assert.equal(JSON.parse(converted.body.out).data.params.find(param => param.label === "肉体").value, "7");
});

test("Satasupe retains HTML fallback when JSON is unavailable", async () => {
  const result = await api(async url => {
    if (new URL(url).pathname.endsWith("/display")) throw new Error("JSON unavailable");
    return response(html);
  })();
  assert.equal(result.status, 200);
  const character = JSON.parse(result.body.out);
  assert.equal(character.data.name, "検証用");
  assert.equal(character.data.params.find(param => param.label === "肉体").value, "7");
});

test("Satasupe reports an HTML failure instead of returning a partial result", async () => {
  const result = await api(async url => {
    if (new URL(url).pathname.endsWith("/display")) return response(sheetData);
    throw new Error("HTML unavailable");
  })();
  assert.equal(result.status, 500);
  assert.match(result.body.message, /HTML unavailable/);
});

function page(result, checked = {}) {
  const elements = new Map();
  for (const id of new Set(["sheetForm", "submitButton", "copyButton", "messageArea", "output", "loading", "progressBar", "sheetUrl", "imgUrl", "noMemo", "noChp", ...Object.keys(checked)])) {
    elements.set(id, { value: "", checked: !!checked[id], disabled: false, style: {}, listeners: {},
      addEventListener(type, listener) { this.listeners[type] = listener; } });
  }
  elements.get("sheetUrl").value = "https://charasheet.vampire-blood.net/999999991";
  const requests = [];
  const timers = [], clipboard = [];
  let parseCalls = 0;
  const pending = deferred();
  const context = {
    document: { getElementById: id => elements.get(id) || null },
    window: { confirm: () => true, NechronicaShared: { isRepeatableTiming() { return true; }, showToast() {}, getMessage: key => key } },
    navigator: { clipboard: { async writeText(value) { clipboard.push(value); } } },
    localStorage: { getItem() { return ""; } },
    JSON: { stringify: JSON.stringify, parse(value) { parseCalls++; return JSON.parse(value); } },
    fetch: async (url, options) => { requests.push({ url, body: JSON.parse(options.body) }); return pending.promise; },
    setInterval: () => 1, clearInterval() {}, setTimeout(callback, delay) { timers.push({ callback, delay }); },
  };
  vm.runInNewContext(pageSource, context);
  return { elements, requests, timers, clipboard, context, get parseCalls() { return parseCalls; },
    render() { context.updatePage(result); }, rawOutput() { return vm.runInNewContext("lastRawOutputText", context); },
    submit() { elements.get("sheetForm").listeners.submit({ preventDefault() {} }); },
    complete() { pending.resolve({ ok: true, json: async () => result }); } };
}

for (const comboFound of [false, true]) {
  test(`one submission makes one conversion request and preserves output (combo: ${comboFound})`, async () => {
    const character = { kind: "character", data: { name: "検証用", memo: "元のメモ", commands: "2d6 テスト", status: [{ label: "回数", value: 2, max: 2 }] } };
    const fixture = { comboFound, out: JSON.stringify(character), message: "生成完了" };
    const view = page(fixture);
    view.submit();
    assert.equal(view.elements.get("submitButton").disabled, true);
    assert.equal(view.elements.get("loading").style.display, "flex");
    view.complete();
    await tick();
    assert.equal(view.requests.length, 1);
    assert.deepEqual(JSON.parse(view.elements.get("output").value), character);
    assert.equal(view.elements.get("copyButton").disabled, false);
    assert.equal(view.elements.get("submitButton").disabled, false);
    assert.equal(view.elements.get("loading").style.display, "none");
  });
}

test("a conversion error unlocks the form without repeating the request", async () => {
  const view = page({ status: "error", message: "取得できませんでした" });
  view.submit();
  view.complete();
  await tick();
  assert.equal(view.requests.length, 1);
  assert.equal(view.elements.get("copyButton").disabled, true);
  assert.equal(view.elements.get("submitButton").disabled, false);
  assert.equal(view.elements.get("loading").style.display, "none");
  assert.match(view.elements.get("messageArea").textContent, /取得できませんでした/);
});

for (const system of ["dx3", "satasupe", "stellar", "shinobigami", "nechro", "sw25"]) {
  test(`${system} output is parsed once and copied without changes or a completion delay`, async () => {
    const externalUrl = ["dx3", "nechro"].includes(system)
      ? "https://charasheet.vampire-blood.net/999999991"
      : `https://character-sheets.appspot.com/${system}/edit.html?key=fictional`;
    const character = { kind: "character", data: { name: "検証用", externalUrl, memo: "元のメモ", commands: "2d6 テスト", status: [{ label: "HP", value: 8, max: 10 }], custom: { keep: true } } };
    const result = { out: JSON.stringify(character), message: "生成完了" };
    const view = page(result);
    view.elements.get("loading").style.display = "flex";
    view.elements.get("submitButton").disabled = true;
    view.render();
    assert.equal(view.parseCalls, 1);
    assert.equal(view.elements.get("output").value, result.out);
    assert.equal(view.elements.get("loading").style.display, "none");
    assert.equal(view.elements.get("submitButton").disabled, false);
    assert.equal(view.timers.length, 0);
    view.elements.get("copyButton").listeners.click();
    await tick();
    assert.deepEqual(view.clipboard, [result.out]);
  });
}

test("Nechronica filtering and checkbox changes leave the complete editor source intact", async () => {
  const memo = "無事：⭕ 損傷：❌ 使用：✅\n👧頭\n⭕【検証パーツ】《オート》 効果を保持\n基礎データ:\n行動値：8\n【記憶のカケラ：初期】\n保持する記憶";
  const character = { kind: "character", data: { name: "検証用", externalUrl: "https://example.test/nechronica", memo, commands: "2d6" } };
  const result = { out: JSON.stringify(character) };
  const view = page(result, { includeOutputNechronicaBase: true, includeOutputNechronicaManeuver: false });
  view.render();
  assert.equal(view.parseCalls, 1);
  assert.equal(view.rawOutput(), result.out);
  const filtered = JSON.parse(view.elements.get("output").value);
  assert.equal(filtered.data.memo, "基礎データ:\n行動値：8");
  assert.equal(vm.runInNewContext("nechronicaEditorState.items.some(item => item.body?.includes('検証パーツ'))", view.context), true);
  const checkbox = view.elements.get("includeOutputNechronicaManeuver");
  checkbox.checked = true;
  checkbox.listeners.change();
  assert.match(JSON.parse(view.elements.get("output").value).data.memo, /検証パーツ/);
  assert.equal(view.rawOutput(), result.out);
  view.elements.get("copyButton").listeners.click();
  await tick();
  assert.equal(view.clipboard[0], view.elements.get("output").value);
});

test("memo hiding and combo normalization share parsing while preserving the remaining character data", () => {
  const character = { kind: "character", data: { name: "検証用", memo: "基本\n\n補足\n───", commands: "2d6\n//▼コンボデータ\n◆検証\n宣言\n({肉体}+{侵蝕率D})DX+{白兵} ◆検証", faces: [{ label: "通常", iconUrl: "https://example.test/icon.png" }] } };
  const view = page({ out: character }, { hideMemoDisplay: true });
  view.render();
  assert.equal(view.parseCalls, 1);
  const output = JSON.parse(view.elements.get("output").value);
  assert.deepEqual(output, { ...character, data: { ...character.data, memo: "基本\n───", commands: "2d6\n//▼コンボデータ\n◆検証\\n宣言\n({肉体}+{侵蝕率D})DX+{白兵} ◆検証" } });
  assert.equal(character.data.memo, "基本\n\n補足\n───");
});

test("Shinobigami info initialization reuses parsing and later editing updates the current memo", () => {
  const character = { kind: "character", data: { name: "検証用", externalUrl: "https://character-sheets.appspot.com/shinobigami/edit.html?key=fictional", memo: "元のメモ", commands: "2d6" } };
  const view = page({ out: JSON.stringify(character) }, { shinobigamiInfoOutput: false });
  view.render();
  assert.equal(view.parseCalls, 1);
  assert.match(JSON.parse(view.elements.get("output").value).data.memo, /元のメモ/);
  assert.match(JSON.parse(view.elements.get("output").value).data.memo, /取得済み情報/);
  vm.runInNewContext("shinobigamiInfoState.rows[0].secret = true; renderShinobigamiInfoOutput();", view.context);
  assert.equal(view.parseCalls, 2, "editing must read the current output rather than reusing stale source data");
  assert.match(view.elements.get("shinobigamiInfoOutput").value, /ＰＣ１[^\n]*◯/);
});

test("invalid output keeps the original error text and still releases the form", () => {
  const view = page({ out: "対応していない形式です" });
  view.render();
  assert.equal(view.parseCalls, 1);
  assert.equal(view.elements.get("output").value, "対応していない形式です");
  assert.equal(view.elements.get("copyButton").disabled, true);
  assert.equal(view.elements.get("submitButton").disabled, false);
});

function apiFunctions() {
  const context = { module: { exports: {} }, exports: {}, process: { env: {} }, URL };
  vm.runInNewContext(apiSource, context);
  return context;
}

test("DX3 extracts named skills once for both the palette and parameter list", async () => {
  const functions = apiFunctions();
  const extract = functions.getDxNamedSkillsFromJson;
  let extractions = 0;
  functions.getDxNamedSkillsFromJson = data => { extractions++; return extract(data); };
  const data = { pc_name: "検証用", skill_tokugi: Array(13).fill("2"), skill_memo: Array(13).fill(""), V_skill_id: ["1"] };
  data.skill_memo[2] = "車";
  data.skill_memo[12] = "船";
  const output = await functions.getDataDX(data, "https://example.test", "", [true, true], "", "", []);
  assert.equal(extractions, 1);
  assert.match(output.data.commands, /運転:車/);
  assert.match(output.data.commands, /運転:船/);
  assert.equal(output.data.params.find(param => param.label === "運転:車").value, "2");
  assert.equal(output.data.params.find(param => param.label === "運転:船").value, "2");
  assert.equal(output.data.params.some(param => param.label === "運転"), false);
});

for (const processed of [false, true]) {
  test(`combo composition and calculations share selected effects (processed: ${processed})`, () => {
    const functions = apiFunctions();
    let reads = 0;
    const combo = { name: "検証", get effectNames() { reads++; return ["判定補助"]; } };
    const data = { effects: [{ name: "判定補助", level: 2, timing: "メジャー", values: { dice: { base: 1, perLevel: 1 } } }, { name: "判定補助", level: 9 }], combos: [combo] };
    if (processed) data.processedCombos = [combo];
    const output = functions.createComboPaletteFromData(data);
    assert.equal(reads, 2, "the selection is checked and read once, then reused");
    assert.match(output, /《判定補助》Lv2/);
    assert.doesNotMatch(output, /Lv9/);
    assert.match(output, /侵蝕率D\}\+3\)DX/);
  });
}
