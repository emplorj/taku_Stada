(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TakuCoappearance = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const SHEET = "https://docs.google.com/spreadsheets/d/17wStGJ37GjaINrjZMFZgmacYOPeH9F8ZiahhtJd_nxI/edit";
  const normalize = value => String(value ?? "").normalize("NFKC").replace(/[\s\u200b-\u200d\ufeff]+/g, "");
  const validName = value => !!normalize(value) && !/^\/\//.test(normalize(value)) && !/^(?:-|ー|PC名|PL|#(?:REF!|N\/A|VALUE!))$/.test(normalize(value));
  const playerKey = value => ({ vara: "☭", くれいど: "qre1d/くれいど", viw: "ゔぃw", yotchi: "よっち" })[normalize(value)] || normalize(value);
  const playerId = name => validName(name) && !/^(?:PL不明|不明|未記入|未設定)$/.test(normalize(name)) ? "pl:" + playerKey(name) : "";
  const people = value => String(value || "").split(/[,，、\n]+/).map(name => name.trim())
    .filter(name => validName(name) && !/^(?:GM|KP|SKP|未定|不明)$/.test(normalize(name)));
  function systemName(value) {
    const name = String(value || "").normalize("NFKC").trim();
    const aliases = [[/^SW(?:2[.．]5)?/i, "SW2.5"], [/^CoC/i, "CoC"], [/^DX3/i, "DX3"], [/^(?:銀剣|ステラ)/, "ステラナイツ"], [/^(?:シンジュク|シンジュクロウラー)/, "シンジュクロウラー"]];
    return aliases.find(([pattern]) => pattern.test(name))?.[1] || name.split(/[-－]/)[0] || "その他";
  }
  function parseCsv(text) {
    const rows = []; let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (!quoted && (c === "," || c === "\n")) {
        row.push(cell.replace(/\r$/, "")); cell = "";
        if (c === "\n") { rows.push(row); row = []; }
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
    return rows;
  }
  function catalogFromRows(rows) {
    const headerIndex = rows.findIndex(row => row.includes("PC名") && row.includes("ID"));
    if (headerIndex < 0) throw new Error("キャラ名鑑の見出しを取得できませんでした。");
    const headers = rows[headerIndex];
    const field = (row, name) => String(row[headers.indexOf(name)] ?? "").trim();
    const characters = new Map();
    rows.slice(headerIndex + 1).forEach((row, index) => {
      const id = field(row, "ID"), name = field(row, "PC名");
      if (!id || id === "ID" || !validName(name)) return;
      const table = field(row, "卓名");
      characters.set("pc:" + id, { id: "pc:" + id, name, player: field(row, "PL"), alias: field(row, "登録名(呼称名)"), system: systemName(table), table, portraitUrl: safeUrl(field(row, "立ち絵URL")) });
    });
    return [...characters.values()];
  }
  function rosterFromRows(rows) {
    const headerIndex = rows.findIndex(row => row.includes("おなまえ") && row.includes("ID") && row.some(cell => normalize(cell).toLowerCase() === "x"));
    if (headerIndex < 0) throw new Error("名簿の見出しを取得できませんでした。");
    const headers = rows[headerIndex], nameIndex = headers.indexOf("おなまえ"), readingIndex = headers.indexOf("よみ");
    const departedIndex = headers.findIndex(cell => normalize(cell).toLowerCase() === "x");
    return rows.slice(headerIndex + 1).filter(row => validName(row[nameIndex])).map(row => ({
      name: String(row[nameIndex]).trim(), reading: String(row[readingIndex] || "").trim(),
      departed: row[departedIndex] === true || String(row[departedIndex]).trim().toUpperCase() === "TRUE",
    }));
  }
  function sessionsFromRows(rows) {
    const sessions = []; let session = null, participants = false;
    rows.forEach((row, index) => {
      // Column A is a margin in the published sheet; the source labels are B/C.
      const label = String(row[1] ?? "").trim(), value = String(row[2] ?? "").trim();
      const match = label.match(/^シナリオ\s*#(\d+)$/);
      if (match) {
        session = Number(match[1]) > 0 && validName(value)
          ? { id: "#" + Number(match[1]), title: value, date: "", system: "", table: "", members: [], gms: [], sourceUrl: SHEET + "#gid=1284576728&range=C" + (index + 1) } : null;
        if (session) sessions.push(session);
        participants = false; return;
      }
      if (!session) return;
      if (label === "日付") { session.date = value; return; }
      if (label.startsWith("システム")) { session.table = value; session.system = systemName(value); session.episode = label.replace(/^システム/, ""); return; }
      if (label === "GM") { session.gms.push(...people(value)); return; }
      if (label === "PL" && /^PC/.test(value)) { participants = true; return; }
      if (participants && validName(label) && validName(value)) session.members.push({ name: value, player: label });
    });
    return sessions;
  }
  function decodeHtml(text) {
    return String(text || "").replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) => {
      const code = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }).replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, key) => ({ amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " })[key]);
  }
  function safeUrl(value) {
    try {
      let url = new URL(decodeHtml(value));
      if (/^(?:www\.)?google\.com$/.test(url.hostname) && url.pathname === "/url") url = new URL(url.searchParams.get("q") || url.searchParams.get("url"));
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch (_) { return ""; }
  }
  function archiveFromHtml(html) {
    const archive = new Map();
    for (const match of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...match[1].matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)].flatMap(cell => {
        const colspan = Math.min(30, Number(cell[1].match(/colspan=["']?(\d+)/i)?.[1] || 1));
        return [cell[2], ...Array(Math.max(0, colspan - 1)).fill("")];
      });
      const text = index => decodeHtml((cells[index] || "").replace(/<br\s*\/?\s*>/gi, "\n").replace(/<[^>]*>/g, "")).trim();
      const id = text(2);
      if (!/^#\d+$/.test(id)) continue;
      const href = (cells[3] || "").match(/\bhref=["']([^"']+)["']/i)?.[1];
      const players = text(12).split(/[,，]/).map(value => value.trim());
      const names = text(13).split(/[,，]/).map(value => value.trim());
      // Some archive formulas deduplicate PL names while retaining multiple PCs.
      // Never zip those unequal lists; use the explicit source rows instead.
      const members = players.length === names.length && players.every(validName) && names.every(validName)
        ? names.map((name, index) => ({ name, player: players[index] })) : null;
      archive.set(id, { title: text(3), date: text(4), system: systemName(text(5)), group: text(6), episode: text(7), logUrl: safeUrl(href), members, gms: people(text(11)) });
    }
    return archive;
  }
  function dateBounds(value) {
    const text = String(value || "").normalize("NFKC");
    const start = text.match(/(\d{4})[\/年.-](\d{1,2})[\/月.-](\d{1,2})/);
    if (!start) return null;
    let y = Number(start[1]), m = Number(start[2]), d = Number(start[3]);
    const iso = (year, month, day) => {
      const date = new Date(Date.UTC(year, month - 1, day));
      return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
    };
    const first = iso(y, m, d); if (!first) return null;
    const tail = text.slice(start.index + start[0].length).match(/^\s*[-〜～–]\s*(\d+(?:\/\d+){0,2})/);
    if (tail) {
      const parts = tail[1].split("/").map(Number);
      if (parts.length === 3) [y, m, d] = parts;
      else if (parts.length === 2) { [m, d] = parts; if (m < Number(start[2])) y++; }
      else d = parts[0];
    }
    return { start: first, end: iso(y, m, d) || first };
  }
  function buildDataset(catalog, sourceSessions, archive = new Map()) {
    const byName = new Map(), nodes = new Map(catalog.map(character => [character.id, { ...character }]));
    for (const character of catalog) for (const name of new Set([character.name, character.alias].map(normalize).filter(Boolean))) {
      const key = character.system + ":" + name;
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(character);
    }
    const merged = new Map(); let ambiguous = 0, missingDates = 0;
    for (const source of sourceSessions) {
      const details = archive.get(source.id) || {};
      const date = source.date || details.date;
      const bounds = dateBounds(date);
      if (!bounds) { missingDates++; continue; }
      const system = source.system || details.system;
      const session = merged.get(source.id) || { id: source.id, title: source.title || details.title, date, start: bounds.start, end: bounds.end, system, episode: details.episode || source.episode || "", logUrl: details.logUrl || "", sourceUrl: source.sourceUrl, members: [] };
      if (bounds.start < session.start || bounds.end > session.end) {
        session.start = bounds.start < session.start ? bounds.start : session.start;
        session.end = bounds.end > session.end ? bounds.end : session.end;
        session.date = session.start + "〜" + session.end;
      }
      const members = new Set(session.members), players = new Set(session.players || []);
      for (const member of details.members || source.members) {
        if (validName(member.player)) players.add(member.player);
        let candidates = (byName.get(system + ":" + normalize(member.name)) || []).filter(character => playerKey(character.player) === playerKey(member.player));
        const exact = candidates.filter(character => normalize(character.table) === normalize(source.table));
        if (exact.length) candidates = exact;
        if (candidates.length > 1) { ambiguous++; continue; }
        let character = candidates[0];
        if (!character) {
          const id = "record:" + JSON.stringify([system, source.table, playerKey(member.player), normalize(member.name)]);
          character = { id, name: member.name, player: member.player, system, table: source.table, unlisted: true };
          nodes.set(id, character);
        }
        members.add(character.id);
      }
      session.members = [...members];
      session.players = [...players];
      session.gms = [...new Set([...(session.gms || []), ...(source.gms?.length ? source.gms : details.gms || [])])];
      merged.set(session.id, session);
    }
    const sessions = [...merged.values()].filter(session => session.members.length > 0 || session.players.length > 0 || session.gms.length > 0);
    const appearances = new Map();
    sessions.forEach(session => session.members.forEach(id => appearances.set(id, (appearances.get(id) || 0) + 1)));
    return { version: 1, characters: [...nodes.values()].filter(node => appearances.has(node.id)).map(node => ({ ...node, appearances: appearances.get(node.id) })), sessions,
      diagnostics: { ambiguous, missingDates } };
  }
  function groupDataset(dataset, mode = "individual", conversions = []) {
    const identityById = new Map(dataset.characters.map(character => [character.id, character.id]));
    if (mode === "individual") return { ...dataset, identityById };
    const byId = new Map(dataset.characters.map(character => [character.id, character]));
    const parent = new Map(identityById), byName = new Map();
    function find(id) {
      const next = parent.get(id);
      if (next !== id) parent.set(id, find(next));
      return parent.get(id);
    }
    function join(a, b) {
      const left = find(a), right = find(b);
      if (left !== right) parent.set(right, left);
    }
    for (const character of dataset.characters) {
      // A nickname alone must not join unrelated characters. Missing PLs stay separate.
      if (!playerKey(character.player) || !normalize(character.name)) continue;
      const key = JSON.stringify([playerKey(character.player), normalize(character.name)]);
      if (byName.has(key)) join(byName.get(key), character.id);
      else byName.set(key, character.id);
    }
    if (mode === "converted") for (const group of conversions) {
      const members = group.members.filter(id => byId.has(id) && playerKey(byId.get(id).player) === playerKey(group.player));
      for (const id of members.slice(1)) join(members[0], id);
    }
    const groups = new Map();
    for (const character of dataset.characters) {
      const id = find(character.id);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(character);
      identityById.set(character.id, id);
    }
    const characters = [...groups].map(([id, variants]) => {
      const converted = mode === "converted" && conversions.find(group => group.members.filter(member => identityById.get(member) === id && byId.has(member) && playerKey(byId.get(member).player) === playerKey(group.player)).length > 1);
      const names = [...new Set(variants.map(character => character.name))];
      return { ...variants[0], id, name: converted && variants.length > 1 ? converted.name : variants[0].name,
        names, variants, systems: [...new Set(variants.map(character => character.system))],
        alias: [...new Set(variants.flatMap(character => [character.name, character.alias]).filter(Boolean))].join(" "),
        table: [...new Set(variants.map(character => character.table))].join("／"),
        unlisted: variants.every(character => character.unlisted), appearances: 0 };
    });
    const sessions = dataset.sessions.map(session => ({ ...session, members: [...new Set(session.members.map(id => identityById.get(id) || id))] }));
    const appearances = new Map();
    for (const session of sessions) for (const id of session.members) appearances.set(id, (appearances.get(id) || 0) + 1);
    characters.forEach(character => { character.appearances = appearances.get(character.id) || 0; });
    return { ...dataset, characters, sessions, identityById };
  }
  function universeList(dataset, characters, { system = "", year = "", minimumAppearances = 0 } = {}) {
    const eligible = new Set();
    for (const session of dataset.sessions) {
      if (system && session.system !== system) continue;
      if (year && !(session.start <= year + "-12-31" && session.end >= year + "-01-01")) continue;
      session.members.forEach(id => eligible.add(id));
    }
    // Use lifetime counts from the current identity view, just like the badges.
    return characters.filter(character => (character.appearances ?? 0) >= Number(minimumAppearances)
      && (eligible.has(character.id) || character.kind === "player" && !system && !year));
  }
  function portraitVariant(character, { system = "", table = "", members = [] } = {}) {
    if (!character || character.kind === "player") return null;
    let candidates = character.variants || [character];
    const related = candidates.filter(variant => members.includes(variant.id));
    if (related.length) candidates = related;
    const sameSystem = candidates.filter(variant => variant.system === system);
    if (sameSystem.length) candidates = sameSystem;
    const sameTable = candidates.filter(variant => variant.table === table);
    if (sameTable.length) candidates = sameTable;
    return candidates.find(variant => safeUrl(variant.portraitUrl)) || candidates[0] || null;
  }
  function createTeamIndex(teams) {
    const index = new Map();
    for (const team of teams) for (const memberId of team.members) {
      if (!index.has(memberId)) index.set(memberId, []);
      index.get(memberId).push({ team, memberId, leader: team.leader === memberId, note: team.memberNotes?.[memberId] || "" });
    }
    return index;
  }
  function characterTeams(character, index) {
    if (!character || character.kind === "player") return [];
    const groups = new Map();
    for (const variant of character.variants || [character]) for (const membership of index.get(variant.id) || []) {
      const id = membership.team.id;
      if (!groups.has(id)) groups.set(id, { team: membership.team, memberships: [] });
      if (!groups.get(id).memberships.some(item => item.memberId === variant.id)) groups.get(id).memberships.push(membership);
    }
    return [...groups.values()];
  }
  function teamRoster(team, originals, view) {
    const displayed = new Map(view.characters.map(character => [character.id, character]));
    const groups = new Map(), missing = [];
    for (const memberId of team.members) {
      const original = originals.get(memberId), id = view.identityById.get(memberId), character = displayed.get(id);
      if (!original || !character) { missing.push(memberId); continue; }
      if (!groups.has(id)) groups.set(id, { character, memberships: [] });
      groups.get(id).memberships.push({ memberId, original, leader: team.leader === memberId, note: team.memberNotes?.[memberId] || "" });
    }
    return { members: [...groups.values()], missing };
  }
  function visibleTeams(characters, index) {
    const groups = new Map();
    for (const character of characters) {
      if (character.kind === "player" || character.role === "gm") continue;
      for (const { team, memberships } of characterTeams(character, index)) {
        if (!groups.has(team.id)) groups.set(team.id, { team, members: new Map() });
        groups.get(team.id).members.set(character.id, { id: character.id, memberships });
      }
    }
    return [...groups.values()].filter(group => group.members.size > 1)
      .map(group => ({ team: group.team, members: [...group.members.values()] }));
  }
  function registryDiagnostics({ conversions, teams }, characters) {
    const byId = new Map(characters.map(character => [character.id, character]));
    const missing = [], playerMismatches = [];
    for (const [kind, groups] of [["conversion", conversions], ["team", teams]]) for (const group of groups) {
      const members = group.members.filter(id => !byId.has(id));
      if (members.length) missing.push({ kind, id: group.id, name: group.name, members });
      if (kind === "conversion") for (const id of group.members) {
        const character = byId.get(id);
        if (character && playerKey(character.player) !== playerKey(group.player)) playerMismatches.push({ id: group.id, memberId: id });
      }
    }
    return { missing, playerMismatches };
  }
  function playerDataset(dataset, { includeGM = true } = {}) {
    const players = new Map(), identityById = new Map(), rosterIds = new Set();
    function remember(name) {
      const id = playerId(name); if (!id) return "";
      if (!players.has(id)) players.set(id, { id, name: String(name).trim(), kind: "player", player: "", system: "", systems: [], alias: "", appearances: 0, names: new Set() });
      players.get(id).names.add(String(name).trim());
      return id;
    }
    for (const character of dataset.characters) {
      const id = remember(character.player);
      if (id) identityById.set(character.id, id);
    }
    for (const member of dataset.roster || []) {
      const id = remember(member.name); if (!id) continue;
      const player = players.get(id);
      player.name = member.name; player.reading = member.reading || "";
      // When old/new aliases both occur, an explicitly current entry takes precedence.
      player.departed = rosterIds.has(id) ? player.departed && member.departed === true : member.departed === true;
      rosterIds.add(id);
    }
    const sessionsById = new Map();
    for (const source of dataset.sessions) {
      const session = sessionsById.get(source.id) || { ...source, members: [], pcMembers: [] };
      const members = new Set(session.members);
      // Explicit PLs survive ambiguous PC matching. Older cached responses use PC membership.
      for (const name of source.players || []) { const id = remember(name); if (id) members.add(id); }
      for (const pcId of source.members) { const id = identityById.get(pcId); if (id) members.add(id); }
      if (includeGM) for (const name of source.gms || []) { const id = remember(name); if (id) members.add(id); }
      session.pcMembers = [...new Set([...session.pcMembers, ...(source.pcMembers || source.members)])];
      session.gms = [...new Set([...(session.gms || []), ...(source.gms || [])])];
      session.members = [...members]; sessionsById.set(source.id, session);
    }
    const sessions = [...sessionsById.values()].filter(session => session.members.length);
    for (const session of sessions) for (const id of session.members) {
      const player = players.get(id); player.appearances++;
      if (!player.systems.includes(session.system)) player.systems.push(session.system);
    }
    return { ...dataset, characters: [...players.values()].filter(player => player.appearances || rosterIds.has(player.id)).map(player => {
      const { names, ...item } = player; return { ...item, alias: [...names].join(" ") };
    }), sessions, identityById };
  }
  function playerList(characters, { query = "", system = "", year = "", minimum = 1, sort = "name" } = {}) {
    const search = normalize(query).toLowerCase(), filtered = !!(search || system || year || Number(minimum) > 1);
    return characters.filter(player => (filtered || !player.departed)
      && (!system || player.systems.includes(system))
      && (!search || normalize([player.name, player.reading, player.alias].join(" ")).toLowerCase().includes(search))).sort((a, b) =>
      (sort === "appearances" ? b.appearances - a.appearances : 0)
      || (a.reading || a.name).localeCompare(b.reading || b.name, "ja") || a.name.localeCompare(b.name, "ja") || a.id.localeCompare(b.id));
  }
  function countTier(count, kind = "character") {
    const [green, gold, red] = kind === "player" ? [5, 10, 20] : [2, 3, 5];
    return count >= red ? 4 : count >= gold ? 3 : count >= green ? 2 : 1;
  }
  function sessionCast(session, personId, charactersById) {
    const characters = [...new Set(session.pcMembers || session.members)].map(id => charactersById.get(id))
      .filter(character => character && playerId(character.player) === personId);
    return { characters, gm: (session.gms || []).some(name => playerId(name) === personId) };
  }
  function characterGms(dataset, characterIds, { system = "", year = "", minimum = 1 } = {}) {
    const ids = new Set(characterIds), gms = new Map();
    for (const session of dataset.sessions) {
      if (!session.members.some(id => ids.has(id))) continue;
      if (system && session.system !== system) continue;
      if (year && !(session.start <= year + "-12-31" && session.end >= year + "-01-01")) continue;
      for (const name of session.gms || []) {
        const id = playerId(name); if (!id) continue;
        if (!gms.has(id)) gms.set(id, { id, name, holdings: new Map() });
        const holdings = gms.get(id).holdings, previous = holdings.get(session.id);
        holdings.set(session.id, previous && previous !== session ? { ...previous,
          members: [...new Set([...previous.members, ...session.members])],
          gms: [...new Set([...(previous.gms || []), ...(session.gms || [])])],
        } : session);
      }
    }
    return [...gms.values()].map(({ holdings, ...gm }) => ({ ...gm, count: holdings.size,
      sessions: [...holdings.values()].sort((a, b) => (b.start || "").localeCompare(a.start || "")) }))
      .filter(gm => gm.count >= Number(minimum))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"));
  }
  function playerMapPeers(peers, players, limit, previousCenter) {
    const current = [], past = [];
    for (const peer of peers) {
      (players.get(peer.id)?.departed ? past : current).push(peer);
    }
    const selected = current.slice(0, limit);
    if (selected.length < limit) selected.push(...past.slice(0, limit - selected.length));
    // Keep the route back to the previous center without displacing a current PL for a past one.
    const previous = peers.find(peer => peer.id === previousCenter);
    if (previous && !selected.includes(previous) && selected.length &&
        (current.length < limit || !players.get(previous.id)?.departed)) {
      selected[selected.length - 1] = previous;
    }
    const visible = new Set(selected);
    return peers.filter(peer => visible.has(peer));
  }
  function characterHistory(dataset, characterId) {
    return dataset.sessions.filter(session => session.members.includes(characterId))
      .sort((a, b) => (b.start || "").localeCompare(a.start || "") || a.id.localeCompare(b.id));
  }
  function neighborhood(dataset, centerId, { system = "", year = "", minimum = 1 } = {}) {
    const peers = new Map();
    for (const session of dataset.sessions) {
      if (!session.members.includes(centerId) || (system && session.system !== system)) continue;
      if (year && !(session.start <= year + "-12-31" && session.end >= year + "-01-01")) continue;
      for (const id of new Set(session.members)) {
        if (id === centerId) continue;
        if (!peers.has(id)) peers.set(id, new Map());
        peers.get(id).set(session.id, session);
      }
    }
    return [...peers].map(([id, sessions]) => ({ id, count: sessions.size, sessions: [...sessions.values()].sort((a, b) => b.start.localeCompare(a.start)) }))
      .filter(peer => peer.count >= Number(minimum)).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  }
  return { normalize, systemName, parseCsv, catalogFromRows, rosterFromRows, sessionsFromRows, archiveFromHtml, dateBounds, safeUrl, buildDataset, groupDataset, universeList, portraitVariant, createTeamIndex, characterTeams, teamRoster, visibleTeams, registryDiagnostics, playerId, playerDataset, playerList, playerMapPeers, countTier, sessionCast, characterGms, neighborhood, characterHistory };
});
