import "./coappearance-model.js";
import "./coappearance-data.js";
import { createGraph } from "./coappearance-graph.js?v=20261214-portraits";
import { conversions, teams } from "./coappearance-registry.js";
const Model = globalThis.TakuCoappearance;
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}
export async function mount(root) {
  const data = await globalThis.TakuCoappearanceData.sharedBrowserData();
  const find = selector => root.querySelector(selector);
  const controls = find("[data-co-controls]"), status = find("[data-co-status]");
  const system = find("[data-co-system]"), year = find("[data-co-year]"), minimum = find("[data-co-minimum]");
  const identity = find("[data-co-identity]"), target = find("[data-co-target]");
  const isPL = () => target.value === "players";
  const relation = () => isPL() ? "同卓" : "共演";
  const participation = () => isPL() ? "参加" : "登場";
  const search = find("[data-co-search]"), picker = find("[data-co-pc]");
  const graph = find("[data-co-graph]"), list = find("[data-co-peers]"), history = find("[data-co-history]");
  const summary = find("[data-co-summary]"), nodeById = new Map(data.characters.map(character => [character.id, character]));
  const rawById = new Map(data.characters.map(character => [character.id, character]));
  const originalSessions = new Map(), portraitChoices = new Map();
  for (const session of data.sessions) for (const id of session.members) {
    if (!originalSessions.has(id)) originalSessions.set(id, []);
    originalSessions.get(id).push(session);
  }
  const teamIndex = Model.createTeamIndex(teams), expandedTeams = new Set();
  const registryIssues = Model.registryDiagnostics({ conversions, teams }, data.characters);
  const affiliations = find("[data-co-affiliations]"), registryStatus = find("[data-co-registry-status]");
  const context = find("[data-co-context]");
  const mapNavigation = find("[data-co-map-navigation]"), modeControls = find("[data-co-mode-controls]");
  const modeButtons = root.querySelectorAll("[data-co-mode]");
  const retry = find("[data-co-retry]");
  const workspace = find("[data-co-workspace]"), overview = find("[data-co-overview]");
  const universeTools = find("[data-co-universe-tools]"), universeHint = find("[data-co-universe-hint]");
  const universeTitle = find("[data-co-universe-title]") || universeTools.querySelector("span");
  const includeGM = find("[data-co-include-gm]"), playerSort = find("[data-co-player-sort]");
  const portraits = find("[data-co-portraits]");
  portraits.checked = false;
  portraits.addEventListener("change", () => graphView.setPortraits(portraits.checked));
  const appearances = find("[data-co-appearances]");
  const hasRoster = () => Array.isArray(data.roster) && data.roster.length > 0;
  const state = { center: "", anchor: "", peer: "", peers: [], owner: "" };
  const views = new Map();
  const gmCache = new Map();
  const modeStates = new Map();
  let activeTarget = target.value;
  let view = Model.groupDataset(data), sortedCharacters = [], universeCharacters = [];
  const supportsSystem = character => !system.value || (character.systems || [character.system]).includes(system.value);
  const compactScreen = window.matchMedia("(max-width: 560px)");
  const compactGraph = { matches: compactScreen.matches };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const graphView = createGraph(graph, {
    characters: nodeById, compact: compactGraph, reducedMotion,
    getTeams: shown => Model.visibleTeams(shown, teamIndex),
    getPortrait: portraitFor,
    onCenter: id => {
      const node = nodeById.get(id);
      if (node?.role === "gm") changeTarget("players", { plId: node.realPlayerId, query: "" });
      else { selectCenter(id); updatePicker(); }
    }, onPeer: showHistory,
    describeCharacter: character => {
      if (!includeGM.checked || character.kind === "player") return "";
      const gms = gmsFor(character);
      return gms.length ? "担当GM：" + gms.map(gm => `${gm.name}（${gm.count}回）`).join("、") : "";
    },
  });
  function portraitFor(character, hovered) {
    const source = hovered?.character || nodeById.get(state.center);
    const variant = hovered?.variant || rawById.get(state.anchor) || source;
    const preferredSystem = system.value || variant?.system || "", preferredTable = variant?.table || "";
    const key = JSON.stringify([identity.value, character.id, source?.id, variant?.id, system.value, year.value]);
    if (portraitChoices.has(key)) return portraitChoices.get(key);
    let members = [];
    if (source && source.id !== character.id && source.kind !== "player") {
      const ids = new Set((character.variants || [character]).map(pc => pc.id));
      const histories = [...new Set((source.variants || [source]).flatMap(pc => originalSessions.get(pc.id) || []))]
        .filter(session => session.members.some(id => ids.has(id))
          && (!system.value || session.system === system.value)
          && (!year.value || session.start <= year.value + "-12-31" && session.end >= year.value + "-01-01"));
      const preferred = histories.filter(session => session.system === preferredSystem);
      members = [...new Set((preferred.length ? preferred : histories).flatMap(session => session.members.filter(id => ids.has(id))))];
    }
    const result = Model.portraitVariant(character, { system: preferredSystem, table: preferredTable, members });
    if (portraitChoices.size > 500) portraitChoices.clear();
    portraitChoices.set(key, result); return result;
  }
  function gmsFor(character, filtered = false) {
    const ids = character.variants?.map(pc => pc.id) || [character.id];
    const filters = filtered ? { system: system.value, year: year.value, minimum: minimum.value } : {};
    const key = JSON.stringify([ids, filters]);
    if (!gmCache.has(key)) gmCache.set(key, Model.characterGms(data, ids, filters));
    return gmCache.get(key);
  }
  const option = (value, label) => { const el = element("option", label); el.value = value; return el; };
  const label = character => isPL() ? `${character.name}［参加${character.appearances}回］`
    : `${character.name} ／ ${character.player || "PL不明"}［${character.table || character.system}］`;
  function getPlayerView() {
    const key = `players:${includeGM.checked}`;
    if (!views.has(key)) views.set(key, Model.playerDataset(data, { includeGM: includeGM.checked }));
    return views.get(key);
  }
  function getView() {
    if (isPL()) return getPlayerView();
    const key = identity.value;
    if (!views.has(key)) views.set(key, Model.groupDataset(data, identity.value, conversions));
    return views.get(key);
  }
  function changeTarget(mode, options = {}) {
    const graphTop = graph.getBoundingClientRect().top;
    modeStates.set(activeTarget, { center: state.center, anchor: state.anchor, peer: state.peer, owner: state.owner, search: search.value, minimum: minimum.value });
    const previous = nodeById.get(state.center), original = previous ? state.anchor || previous.variants?.[0]?.id || previous.id : "";
    target.value = mode;
    const saved = modeStates.get(mode), next = getView();
    const center = options.pcId ? next.identityById.get(options.pcId) : options.plId
      || (options.browse ? "" : saved?.center ?? (isPL() ? next.identityById.get(original) : ""));
    setView(next, center, options.pcId || (options.browse ? "" : saved?.anchor || original));
    state.owner = isPL() ? "" : options.owner ?? saved?.owner ?? "";
    state.peer = saved?.center === state.center ? saved.peer || "" : "";
    if (state.center && !supportsSystem(nodeById.get(state.center))) {
      if (options.pcId || options.plId) system.value = "";
      else state.center = "";
    }
    search.value = options.query ?? saved?.search ?? "";
    activeTarget = mode;
    updateModeLabels(options.pcId || options.browse ? "1" : saved?.minimum || "1");
    updatePicker(); updateStatus(); render();
    // Compensate for changing controls/affiliations above the map, without
    // scrolling the clicked mode control into a new position.
    const shift = graph.getBoundingClientRect().top - graphTop;
    if (Math.abs(shift) > .5) window.scrollBy({ top: shift, behavior: "instant" });
  }
  function switchTarget(mode) {
    if (mode === activeTarget) return;
    const selected = nodeById.get(state.center);
    if (mode === "players") {
      const owner = selected ? Model.playerId(selected.player) : state.owner;
      changeTarget(mode, owner ? { plId: owner, query: "" } : { browse: true, query: "" });
    } else {
      const saved = modeStates.get("pc"), previous = rawById.get(saved?.anchor || saved?.center);
      if (selected && saved?.center && Model.playerId(previous?.player) === selected.id) {
        changeTarget(mode, { pcId: previous.id, owner: saved.owner || "", query: saved.search });
      } else changeTarget(mode, { browse: true, owner: selected?.id || "", query: "" });
    }
  }
  function openCharacter(character) {
    changeTarget("pc", { pcId: character.id, owner: Model.playerId(character.player), query: "" });
  }
  function contextButton(text, action) {
    const button = element("button", text); button.type = "button"; button.addEventListener("click", action); return button;
  }
  function renderContext() {
    context.replaceChildren();
    if (!isPL() && state.owner) {
      const player = getPlayerView().characters.find(person => person.id === state.owner);
      if (player) {
        const clear = contextButton(`${player.name}のPC ×`, () => { state.owner = ""; updatePicker(); render(); });
        clear.className = "co-owner-chip";
        clear.setAttribute("aria-label", `${player.name}のPCへの絞り込みを解除`);
        clear.title = "PLの絞り込みを解除";
        context.append(clear);
      }
    }
    context.hidden = !context.childElementCount;
  }
  function setView(next, center = "", anchor = "") {
    view = next;
    nodeById.clear(); view.characters.forEach(character => nodeById.set(character.id, character));
    state.center = nodeById.has(center) ? center : "";
    state.anchor = anchor; state.peer = "";
    sortedCharacters = [...view.characters].sort((a, b) => a.name.localeCompare(b.name, "ja") || a.player.localeCompare(b.player, "ja") || a.id.localeCompare(b.id));
  }
  function membershipText(membership) {
    const original = rawById.get(membership.memberId);
    const name = original ? `${original.name}［${original.table || original.system}］` : membership.memberId;
    return `${name}${membership.leader ? " · リーダー" : ""}${membership.note ? " · " + membership.note : ""}`;
  }
  function renderAffiliations() {
    affiliations.replaceChildren();
    const center = nodeById.get(state.center), memberships = isPL() ? [] : Model.characterTeams(center, teamIndex);
    affiliations.hidden = !memberships.length;
    if (!memberships.length) return;
    affiliations.append(element("h3", "所属", "co-affiliation-title"));
    const merged = center.variants?.length > 1;
    for (const { team, memberships: origins } of memberships) {
      const detail = element("details", null, "co-team"); detail.dataset.teamId = team.id;
      detail.open = expandedTeams.has(team.id);
      const heading = element("summary");
      heading.append(element("span", team.name), element("small", team.system, "co-muted"));
      const content = element("div", null, "co-team-content");
      if (merged) content.append(element("p", "この統合表示での所属：" + origins.map(membershipText).join(" ／ "), "co-team-origin co-muted"));
      else for (const membership of origins) {
        const notes = [membership.leader ? "リーダー" : "", membership.note].filter(Boolean);
        if (notes.length) content.append(element("p", notes.join(" · "), "co-team-origin co-muted"));
      }
      const roster = Model.teamRoster(team, rawById, view), list = element("ul", null, "co-team-members");
      for (const member of roster.members) {
        const item = element("li"), button = contextButton(member.character.name + " →", () => {
          if (!supportsSystem(member.character)) system.value = "";
          selectCenter(member.character.id); updatePicker();
        });
        button.className = "co-character-link";
        button.disabled = member.character.id === state.center;
        button.setAttribute("aria-label", member.character.name + (button.disabled ? "（中心）" : "を中心にする"));
        item.append(button);
        for (const membership of member.memberships) item.append(element("small", membershipText(membership), "co-muted"));
        list.append(item);
      }
      content.append(list);
      if (roster.missing.length) content.append(element("p", `共演データにない登録は表示していません：${roster.missing.join("、")}`, "co-muted"));
      detail.append(heading, content);
      detail.addEventListener("toggle", () => {
        if (!detail.isConnected) return;
        if (detail.open) expandedTeams.add(team.id); else expandedTeams.delete(team.id);
      });
      affiliations.append(detail);
    }
  }
  function renderRegistryStatus() {
    registryStatus.hidden = isPL() || !registryIssues.missing.length && !registryIssues.playerMismatches.length;
    if (registryStatus.hidden || registryStatus.childElementCount) return;
    const heading = element("summary", "登録データの確認");
    const description = element("p", "以下の登録IDは現在の共演データに見つからないため、統合・所属表示から除いています。台帳の登録は保持しています。", "co-muted");
    const list = element("ul", null, "co-muted");
    for (const issue of registryIssues.missing) list.append(element("li", `${issue.kind === "team" ? "所属" : "コンバート"}：${issue.name} — ${issue.members.join("、")}`));
    for (const issue of registryIssues.playerMismatches) list.append(element("li", `PLが一致しないため統合しない登録：${issue.id} — ${issue.memberId}`));
    registryStatus.append(heading, description, list);
  }
  function updateIdentity() {
    const previous = nodeById.get(state.center);
    const originals = previous?.variants || (previous ? [previous] : []);
    const original = originals.find(character => character.id === state.anchor && (!system.value || character.system === system.value))
      || originals.find(character => character.system === system.value) || originals[0];
    const next = getView();
    setView(next, original ? next.identityById.get(original.id) : "", original?.id || "");
  }
  function updateModeLabels(minimumValue = minimum.value) {
    identity.closest("label").hidden = find("[data-co-identity-note]").hidden = isPL();
    find("[data-co-minimum-label]").textContent = relation() + "回数";
    find("[data-co-search-label]").textContent = isPL() ? "PL名で絞る" : "PC名・PL名で絞る";
    find("[data-co-picker-label]").textContent = isPL() ? "中心にするPL" : "中心にするPC";
    search.placeholder = isPL() ? "PL名" : "PC名・呼び名・PL名";
    list.setAttribute("aria-label", relation() + "相手の一覧");
    history.setAttribute("aria-label", relation() + "した開催の履歴");
    universeTitle.textContent = isPL() ? "PL一覧" : "キャラユニヴァース";
    overview.textContent = isPL() ? "PL一覧" : "キャラ一覧";
    for (const button of modeButtons) button.setAttribute("aria-pressed", String(button.dataset.coMode === target.value));
    find("[data-co-zoom-in]").setAttribute("aria-label", isPL() ? "PL一覧を拡大" : "ユニヴァースを拡大");
    find("[data-co-zoom-out]").setAttribute("aria-label", isPL() ? "PL一覧を縮小" : "ユニヴァースを縮小");
    graph.dataset.target = target.value;
    find("[data-co-player-sort-label]").hidden = !isPL();
    find("[data-co-appearance-label]").hidden = isPL();
    find("[data-co-roster-note]").hidden = !isPL();
    portraits.closest("label").style.visibility = isPL() ? "hidden" : "";
    find("[data-co-roster-note]").textContent = hasRoster()
      ? "同卓マップは在籍中のPLを優先します。下の一覧では条件に合う全員を確認できます。"
      : "在籍情報を取得できなかったため、現在は全員を表示しています。";
    const minimums = isPL() ? [1, 5, 10, 20, 30, 50] : [1, 2, 3, 5];
    minimum.replaceChildren(...minimums.map(value => option(String(value), `${value}回以上`)));
    minimum.value = minimums.includes(Number(minimumValue)) ? minimumValue : "1";
    const notes = isPL() ? [
      "同卓マップでは、名前の下は参加回数、線上の回数と線の色・太さは選んだPLとの同卓回数です。灰＝1〜4回・緑＝5〜9回・金＝10〜19回・赤＝20回以上。仲の良さを表すものではありません。",
      `参加回数は全期間・全システムの開催数です。${includeGM.checked ? "GM・PLの区別なく、同じ開催に参加した人同士を数えます。" : "GMを除き、参加PL同士を数えます。"}`,
      "同じ開催で複数のPCを使っても、日をまたぐ卓や分割ログも、同じ開催番号なら1回として数えます。",
    ] : [
      "キャラの丸枠右上は登場回数、線上の回数と線の色・太さは選んだPCとの共演回数です。灰＝1回・緑＝2回・金＝3〜4回・赤＝5回以上。仲の良さを表すものではありません。",
      "登場回数は、現在のキャラ統合設定での全期間・全システムの開催数です。",
      "実線はPCの共演、点線はGM担当、淡い囲みは同じ所属（表示中のメンバーのみ）です。GMの名前からPLマップへ移動できます。",
      "日をまたぐ卓や分割ログも、同じ開催番号なら1回として数えます。",
    ];
    find("[data-co-notes]").replaceChildren(...notes.flatMap((text, index) => index ? [element("br"), document.createTextNode(text)] : [document.createTextNode(text)]));
  }
  [...new Set(data.sessions.map(session => session.system))].sort((a, b) => a.localeCompare(b, "ja")).forEach(value => system.appendChild(option(value, value)));
  const years = new Set();
  data.sessions.forEach(session => { for (let y = Number(session.start.slice(0, 4)); y <= Number(session.end.slice(0, 4)); y++) years.add(y); });
  const thisYear = new Date().getFullYear();
  [...years].sort((a, b) => b - a).forEach(value => year.appendChild(option(String(value), value === thisYear ? `今年（${value}年）` : `${value}年`)));
  function updatePicker() {
    const query = Model.normalize(search.value).toLowerCase();
    const source = isPL() ? Model.playerList(sortedCharacters, { query, system: system.value, year: year.value, minimum: minimum.value, sort: playerSort.value }) : sortedCharacters;
    const characters = source.filter(character => supportsSystem(character)
      && (isPL() || !state.owner || Model.playerId(character.player) === state.owner)
      && (!query || Model.normalize([character.name, character.reading, character.alias, character.player].join(" ")).toLowerCase().includes(query)));
    const options = [option("", `${characters.length}人から${isPL() ? "PL" : "PC"}を選ぶ`), ...characters.map(character => option(character.id, label(character)))];
    if (state.center && !characters.some(character => character.id === state.center)) {
      options.push(option(state.center, label(nodeById.get(state.center)) + "（選択中）"));
    }
    picker.replaceChildren(...options); picker.value = state.center;
    universeCharacters = Model.universeList(view, characters, { system: system.value, year: year.value, minimumAppearances: isPL() ? 0 : appearances.value });
  }
  function selectCenter(id) {
    state.center = id; state.peer = "";
    const character = nodeById.get(id), variants = character?.variants || (character ? [character] : []);
    state.anchor = (variants.find(variant => variant.system === system.value) || variants[0])?.id || "";
    picker.value = id;
    render();
  }
  function showHistory(peerId) {
    state.peer = peerId;
    renderHistory();
    // Keep the floating SVG and portraits alive when only the selection changes.
    graph.querySelectorAll("[data-peer]").forEach(edge => edge.setAttribute("data-selected", String(edge.getAttribute("data-peer") === peerId)));
    list.querySelectorAll(".co-peer").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.peer === peerId)));
    if (window.matchMedia("(max-width: 900px)").matches) history.scrollIntoView({ block: "nearest" });
  }
  function renderHistory() {
    history.replaceChildren();
    const center = nodeById.get(state.center);
    if (center?.variants?.length > 1) {
      history.append(element("strong", `${center.name}の統合内容`));
      const variants = element("ul", null, "co-variants");
      center.variants.forEach(character => variants.append(element("li", `${character.name}［${character.table || character.system}］`)));
      history.append(variants);
    }
    const peer = state.peers.find(peer => peer.id === state.peer);
    if (!peer) {
      history.append(element("p", `線か${relation()}相手を選ぶと、一緒に出たシナリオとログを表示します。`, "co-empty")); return;
    }
    const character = nodeById.get(peer.id);
    const gmRelation = peer.relation === "gm";
    history.append(element("h3", gmRelation ? `GM：${character.name}の担当履歴` : `${character.name}との${relation()}`, "co-history-title"),
      element("p", gmRelation ? `このPCの担当 ${peer.count}回` : `${relation()} ${peer.count}回 ／ ${participation()} ${character.appearances ?? 0}回（全期間）`, "co-muted"));
    if (character.variants?.length > 1) {
      history.append(element("p", character.variants.map(variant => `${variant.name}［${variant.table || variant.system}］`).join(" ／ "), "co-muted"));
    }
    const ul = element("ol", null, "co-session-list");
    for (const session of peer.sessions) {
      const item = element("li");
      item.append(element("span", `${session.date} · ${session.system}`, "co-session-date"), element("strong", session.title));
      if (includeGM.checked && session.gms?.length) item.append(element("small", `GM：${session.gms.join("、")}`, "co-muted"));
      if (session.episode) item.append(element("small", session.episode, "co-muted"));
      if (isPL() || gmRelation) {
        const cast = element("div", null, "co-session-cast");
        const people = isPL() ? [center, character] : [{ id: Model.playerId(center.player), name: center.player || "PL不明" }, { id: character.realPlayerId, name: character.name }];
        for (const person of new Map(people.map(person => [person.id, person])).values()) {
          const roles = Model.sessionCast(session, person.id, rawById), row = element("div", null, "co-cast-row");
          row.append(element("span", person.name, "co-cast-player"));
          const names = element("div", null, "co-cast-roles");
          if (includeGM.checked && roles.gm) names.append(element("span", "GM", "co-gm-role"));
          for (const pc of roles.characters) {
            const button = contextButton(pc.name + " →", () => openCharacter(pc));
            button.className = "co-character-link"; button.title = `${pc.name}の共演マップを見る`;
            names.append(button);
          }
          if (!names.childElementCount) names.append(element("span", "PCの記録なし", "co-muted"));
          row.append(names); cast.append(row);
        }
        item.append(cast);
      }
      const links = element("div", null, "co-session-links");
      for (const [url, title] of [[session.logUrl, "ログを開く ↗"], [session.sourceUrl, "開催情報 ↗"]]) {
        const safe = Model.safeUrl(url); if (!safe) continue;
        const link = element("a", title); link.href = safe; link.target = "_blank"; link.rel = "noopener noreferrer"; links.append(link);
      }
      if (!session.logUrl) links.append(element("span", data.diagnostics?.logLinksUnavailable ? "ログリンク未取得" : "ログリンク未登録", "co-muted"));
      item.append(links); ul.append(item);
    }
    history.append(ul);
  }
  function renderPeers() {
    list.replaceChildren();
    if (!state.center) return;
    for (const peer of state.peers) {
      const character = nodeById.get(peer.id), item = element("li"), button = element("button", null, "co-peer");
      const gmRelation = peer.relation === "gm";
      button.dataset.peer = peer.id;
      button.type = "button"; button.setAttribute("aria-pressed", String(peer.id === state.peer));
      button.title = gmRelation ? `${character.name}のGM担当履歴を見る` : `${character.name}との${relation()}履歴を見る`;
      const caption = element("span", null, "co-peer-caption");
      caption.append(element("strong", gmRelation ? `GM：${character.name}` : character.name),
        element("small", gmRelation ? "このPCの担当GM" : isPL() ? `参加${character.appearances}回（全期間）` : `${character.player || "PL不明"} · 登場${character.appearances ?? 0}回`));
      const count = element("span", `${peer.count}回`, "character-appearance-count co-count");
      count.dataset.countTier = Model.countTier(peer.count, isPL() ? "player" : "character");
      count.title = gmRelation ? `選択中のPCを担当 ${peer.count}回` : `選択中の${isPL() ? "PL" : "PC"}との${relation()} ${peer.count}回`;
      button.append(caption, count);
      button.addEventListener("click", () => showHistory(peer.id));
      const change = element("button", gmRelation ? "PLへ" : "中心へ", "co-refocus"); change.type = "button";
      change.title = gmRelation ? `${character.name}のPLマップを見る` : `${character.name}を中心にする`;
      change.setAttribute("aria-label", change.title); change.addEventListener("click", () => {
        if (gmRelation) changeTarget("players", { plId: character.realPlayerId, query: "" });
        else { selectCenter(peer.id); updatePicker(); }
      });
      item.append(button, change); list.append(item);
    }
  }
  let graphWidth = 0, graphHeight = 0;
  function renderGraph() {
    const universe = !state.center;
    find("[data-co-appearance-label]").hidden = isPL() || !universe;
    workspace.classList.toggle("co-universe-view", universe);
    history.hidden = list.hidden = !state.center;
    overview.hidden = universe; universeTitle.hidden = !universe;
    universeTools.hidden = false;
    universeTools.style.visibility = universe ? "" : "hidden";
    universeTools.setAttribute("aria-hidden", String(!universe));
    if (mapNavigation) mapNavigation.hidden = false;
    find("[data-co-details]").hidden = universe;
    universeHint.textContent = universe ? "ドラッグ・矢印キーで移動　ホイール・ピンチで拡大縮小　気になる一人を選ぶと関係マップへ"
      : "ドラッグで水面のように揺らす／クリックで中心を切り替え、線の回数で開催履歴を見る。";
    graphWidth = graph.clientWidth;
    graphHeight = graph.clientHeight;
    if (graphWidth) compactGraph.matches = graphWidth < 520;
    if (universe) graphView.showUniverse(universeCharacters);
    else graphView.show(nodeById.get(state.center), state.peers, state.peer);
  }
  function render() {
    if (!state.center) {
      summary.textContent = universeCharacters.length ? `${universeCharacters.length.toLocaleString()}人の${isPL() ? "PL" : "キャラ"}を表示中` : `この条件に合う${isPL() ? "PL" : "キャラ"}はいません。`;
      state.peers = [];
    } else {
      for (const [id, node] of nodeById) if (node.role === "gm") nodeById.delete(id);
      const pcPeers = Model.neighborhood(view, state.center, { system: system.value, year: year.value, minimum: minimum.value });
      const center = nodeById.get(state.center);
      const gmPeers = !isPL() && includeGM.checked ? gmsFor(center, true).map(gm => {
        const id = "gm:" + gm.id.slice(3), person = getPlayerView().characters.find(person => person.id === gm.id);
        nodeById.set(id, { ...person, id, name: person?.name || gm.name, kind: "player", role: "gm", realPlayerId: gm.id, relatedAppearances: gm.count });
        return { ...gm, id, relation: "gm" };
      }) : [];
      state.peers = [...gmPeers, ...pcPeers];
      summary.textContent = `${center.name}${isPL() ? "" : ` ／ ${center.player || "PL不明"}`} — ${participation()}${center.appearances ?? 0}回・${pcPeers.length}人の${relation()}相手${gmPeers.length ? `・担当GM ${gmPeers.length}人` : ""}${center.unlisted ? "（名鑑未登録）" : ""}`;
      if (!state.peers.length) summary.textContent += `。この条件に合う${relation()}はありません。`;
    }
    if (!state.peers.some(peer => peer.id === state.peer)) state.peer = "";
    renderContext(); renderAffiliations(); renderRegistryStatus(); renderGraph(); renderPeers(); renderHistory();
  }
  search.addEventListener("input", () => { updatePicker(); if (!state.center) render(); });
  playerSort.addEventListener("change", () => { updatePicker(); render(); });
  appearances.addEventListener("change", () => { updatePicker(); render(); });
  includeGM.addEventListener("change", () => {
    const center = state.center, anchor = state.anchor, peer = state.peer;
    setView(getView(), center, anchor);
    state.peer = peer;
    if (state.center && !supportsSystem(nodeById.get(state.center))) state.center = "";
    updateModeLabels(); updatePicker(); updateStatus(); render();
  });
  overview.addEventListener("click", () => { selectCenter(""); updatePicker(); });
  find("[data-co-zoom-in]").addEventListener("click", () => graphView.zoomUniverse(1.2));
  find("[data-co-zoom-out]").addEventListener("click", () => graphView.zoomUniverse(1 / 1.2));
  find("[data-co-reset]").addEventListener("click", () => graphView.resetUniverse());
  function resizeGraph() {
    if (!graph.clientWidth || !graph.clientHeight) return;
    if (graphWidth !== graph.clientWidth || graphHeight !== graph.clientHeight) renderGraph();
  }
  if ("ResizeObserver" in window) new ResizeObserver(resizeGraph).observe(graph);
  else window.addEventListener("resize", resizeGraph);
  reducedMotion.addEventListener("change", renderGraph);
  picker.addEventListener("change", () => selectCenter(picker.value));
  identity.addEventListener("change", () => { updateIdentity(); updatePicker(); render(); });
  target.addEventListener("change", () => switchTarget(target.value));
  for (const button of modeButtons) button.addEventListener("click", () => switchTarget(button.dataset.coMode));
  for (const control of [system, year, minimum]) control.addEventListener("change", () => {
    if (state.center && !supportsSystem(nodeById.get(state.center))) state.center = "";
    updatePicker(); render();
  });
  controls.hidden = false;
  if (modeControls) { target.closest("label").hidden = true; modeControls.hidden = false; }
  find("[data-co-workspace]").hidden = false;
  function updateStatus() {
    status.textContent = `${(isPL() ? view.characters : data.characters).length.toLocaleString()}人の${isPL() ? "PL" : "PC"}・${data.sessions.length.toLocaleString()}回の開催から探せます。`;
    if (!isPL() && data.diagnostics?.ambiguous) status.textContent += ` 同名で区別できない参加記録${data.diagnostics.ambiguous}件は集計から除いています。`;
    const missingLogs = data.diagnostics?.logLinksUnavailable;
    retry.hidden = !missingLogs && hasRoster();
    retry.textContent = missingLogs ? "ログリンクを再取得" : "名簿を再取得";
    if (missingLogs) status.textContent += " ログリンクは取得できませんでした。共演マップはそのまま利用できます。";
  }
  retry.addEventListener("click", async () => {
    retry.disabled = true; status.textContent = "データを再取得しています…";
    try {
      const refreshed = await globalThis.TakuCoappearanceData.browserData({ fetcher: (url, options) => fetch(url, { ...options, cache: "no-store" }) });
      if (!refreshed.diagnostics?.logLinksUnavailable) {
        const links = new Map(refreshed.sessions.map(session => [session.id, session.logUrl]));
        data.sessions.forEach(session => { session.logUrl = links.get(session.id) || session.logUrl; });
        for (const cached of views.values()) cached.sessions.forEach(session => { session.logUrl = links.get(session.id) || session.logUrl; });
        data.diagnostics.logLinksUnavailable = false;
      }
      if (Array.isArray(refreshed.roster) && refreshed.roster.length) {
        data.roster = refreshed.roster; data.diagnostics.rosterUnavailable = false;
        for (const key of ["players:true", "players:false"]) views.delete(key);
        if (isPL()) { graphView.reset(); setView(getView(), state.center, state.anchor); }
      }
      updateModeLabels(); updateStatus(); updatePicker(); render();
    } catch (_) { status.textContent = "データを再取得できませんでした。時間をおいて再度お試しください。"; }
    finally { retry.disabled = false; }
  });
  updateIdentity();
  updateModeLabels(); updateStatus();
  updatePicker(); render();
}
