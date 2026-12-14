import "./coappearance-motion.js";
import "./coappearance-labels.js";
import { createUniverse } from "./coappearance-universe.js";
import { createElasticDrag } from "./coappearance-drag.js";
const Motion = globalThis.TakuCoappearanceMotion;
const Names = globalThis.TakuCoappearanceLabels;
const SVG = "http://www.w3.org/2000/svg";
const colors = { CoC: "#b8d79f", "SW2.5": "#f3a9a6", DX3: "#f0aa85", サタスペ: "#eec06a", ネクロニカ: "#c1b7d3", ステラナイツ: "#78c9dc", シノビガミ: "#b9a6ed" };
function svg(tag, attributes = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text != null) node.textContent = text;
  return node;
}
function activate(node, action) {
  node.addEventListener("click", action);
  node.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); action(event); }
  });
}
const edgeKey = (a, b) => JSON.stringify([a, b].sort());

export function createGraph(host, { characters, compact, reducedMotion, onCenter, onPeer, describeCharacter = () => "", getTeams = () => [], getPortrait = character => character }) {
  const nodes = new Map(), edges = new Map();
  const teamOutlines = [];
  let picture, defs, teamLayer, lineLayer, nodeLayer, badgeLayer, note, ripple, center = "", frame = 0, lastFrame = 0;
  let started = 0, duration = 0, visible = true, faceIndex = 0, boundsKey = "";
  let universeMode = false, universeZoom = 1.25, imageLoads = 0, nodeScale = 1;
  let physicsTime = 0;
  let hoveredPortrait = "", focusedPortrait = "";
  const portraitQueue = [];
  let portraitsEnabled = false;
  const universe = createUniverse(host, { isActive: () => universeMode, reducedMotion, onFrame: drawUniverse });
  const elasticDrag = createElasticDrag(host, {
    nodes, getPicture: () => picture, isActive: () => !universeMode,
    onUpdate: () => { if (reducedMotion.matches) draw(performance.now()); else resume(); },
    onRelease: (record, velocity) => {
      if (!record.dragPoint || reducedMotion.matches) { record.spring = null; return; }
      record.spring = { offset: { x: record.dragPoint.x - record.lastBase.x, y: record.dragPoint.y - record.lastBase.y },
        velocity: { x: velocity.x * .2, y: velocity.y * .2 }, started: performance.now() };
    },
  });
  function loadPortraits() {
    while (portraitsEnabled && imageLoads < 6 && portraitQueue.length) {
      const job = portraitQueue.shift();
      if (!job.group.isConnected) continue;
      job.slot.state = "loading";
      imageLoads++;
      let settled = false;
      const finish = () => { if (settled) return; settled = true; imageLoads--; loadPortraits(); };
      job.image.addEventListener("load", () => {
        job.slot.state = "ready"; job.image.classList.add("co-portrait-ready");
        if (job.record.desiredPortrait === job.url) activatePortrait(job.record, job.slot);
        finish();
      }, { once: true });
      job.image.addEventListener("error", () => {
        job.slot.state = "error"; job.image.remove();
        if (job.record.desiredPortrait === job.url) activatePortrait(job.record, null);
        finish();
      }, { once: true });
      job.image.setAttribute("href", job.url);
    }
  }
  function activatePortrait(record, slot) {
    for (const portrait of record.portraits.values()) portrait.image.classList.toggle("co-portrait-visible", portrait === slot);
    record.image = slot?.image || null; record.portraitLoaded = !!slot;
    record.initial.style.display = slot ? "none" : "";
    updateUniverseCaption(record);
  }
  function sizePortraits(record) {
    const radius = Math.max(0, record.radius - 2);
    record.clipCircle?.setAttribute("r", radius);
    for (const { image } of record.portraits.values()) {
      image.setAttribute("x", -radius); image.setAttribute("y", -radius);
      image.setAttribute("width", radius * 2); image.setAttribute("height", radius * 2);
    }
  }
  function portraitSlot(record, url) {
    let slot = record.portraits.get(url);
    if (slot) return slot;
    if (!record.clip) {
      const id = "co-face-" + faceIndex++;
      record.clip = svg("clipPath", { id }); record.clipCircle = svg("circle");
      record.clip.append(record.clipCircle); defs.append(record.clip);
    }
    const image = svg("image", { class: "co-node-portrait", preserveAspectRatio: "xMidYMin slice", "clip-path": `url(#${record.clip.id})`, "pointer-events": "none" });
    slot = { image, state: "queued" }; record.portraits.set(url, slot);
    record.group.insertBefore(image, record.labels); sizePortraits(record);
    portraitQueue.push({ group: record.group, image, slot, record, url });
    return slot;
  }
  function updatePortrait(record, variant) {
    if (!portraitsEnabled || record.nameOnly || !variant) return;
    record.displayVariant = variant;
    record.group.dataset.portraitVariant = variant.id;
    record.group.dataset.portraitSystem = variant.system || "";
    const color = colors[variant.system] || "#99b9db";
    record.ring.setAttribute("stroke", color); record.initial.setAttribute("fill", color);
    const title = record.baseTitle || `${record.character.name} ／ ${record.character.player}`;
    record.group.querySelector("title").textContent = title + (record.character.variants?.length > 1 ? ` ／ 表示中：${variant.name}［${variant.table || variant.system}］` : "");
    const url = globalThis.TakuCoappearance.safeUrl(variant.portraitUrl);
    record.desiredPortrait = url;
    if (!url) { activatePortrait(record, null); return; }
    const slot = portraitSlot(record, url);
    if (slot.state === "ready") activatePortrait(record, slot);
    else if (slot.state === "error") activatePortrait(record, null);
  }
  function refreshPortraits() {
    if (universeMode) return;
    const highlighted = hoveredPortrait || focusedPortrait;
    for (const edge of edges.values()) {
      const active = highlighted && highlighted !== center && edge.active;
      for (const item of [edge.group, edge.badge]) {
        item.classList.toggle("co-muted-edge", Boolean(active && edge.peer !== highlighted));
        item.classList.toggle("co-lit-edge", Boolean(active && edge.peer === highlighted));
      }
    }
    if (!portraitsEnabled) return;
    const hovered = nodes.get(highlighted);
    const context = hovered?.active && !hovered.nameOnly ? { character: hovered.character, variant: hovered.displayVariant || hovered.character } : null;
    for (const record of nodes.values()) if (record.active && !record.nameOnly) updatePortrait(record, getPortrait(record.character, context));
    // Only the few merged PCs in the focused map get their alternate faces
    // prepared. The large universe still loads one portrait per visible PC.
    for (const record of nodes.values()) if (record.active && !record.nameOnly) for (const variant of record.character.variants || []) {
      const url = globalThis.TakuCoappearance.safeUrl(variant.portraitUrl);
      if (url) portraitSlot(record, url);
    }
    loadPortraits();
  }
  function portraitHover(id, focused = false) {
    if (focused) focusedPortrait = id; else hoveredPortrait = id;
    refreshPortraits();
  }
  function ensurePicture() {
    if (picture) return;
    picture = svg("svg", { role: "group" });
    defs = svg("defs"); teamLayer = svg("g", { class: "co-team-outlines", "pointer-events": "none" }); lineLayer = svg("g"); nodeLayer = svg("g");
    badgeLayer = svg("g");
    ripple = svg("circle", { class: "co-ripple", fill: "none", stroke: "#bcd7ed", "stroke-width": 1.5, opacity: 0, "pointer-events": "none" });
    picture.append(defs, teamLayer, lineLayer, ripple, nodeLayer, badgeLayer);
    note = document.createElement("p"); note.className = "co-muted";
    host.replaceChildren(picture, note);
  }
  function createNode(id) {
    const character = characters.get(id), color = colors[character.system] || "#99b9db";
    const group = svg("g", { "data-co-id": id });
    const description = describeCharacter(character);
    group.append(svg("title", {}, `${character.name} ／ ${character.player}${description ? " ／ " + description : ""}`));
    const hit = character.kind === "player"
      ? svg("rect", { x: -80, y: -28, width: 160, height: 75, rx: 16, fill: "transparent" })
      : svg("circle", { r: 32, fill: "transparent" });
    const ring = svg("circle", { class: "co-node-avatar", r: 28, fill: "#172344", stroke: color, "stroke-width": 2 });
    const initial = svg("text", { class: "co-avatar-label", "text-anchor": "middle", fill: color, "aria-hidden": "true" });
    const labels = svg("g", character.kind === "player" ? {} : { "pointer-events": "none" });
    const appearanceBadge = svg("g", { class: "character-appearance-count co-count-badge co-appearance-badge", "aria-hidden": "true" });
    const appearanceBackground = svg("rect", { height: 24, rx: 12 });
    const appearanceCount = svg("text", { y: 12, "text-anchor": "middle", "dominant-baseline": "central" });
    appearanceBadge.append(appearanceBackground, appearanceCount); appearanceBadge.style.display = "none";
    group.append(hit, ring, initial);
    const record = { id, character, group, hit, ring, initial, labels, appearanceBadge, appearanceBackground, appearanceCount, portraits: new Map(), radius: 28, opacity: 0, x: 0, y: 0 };
    setFallbackName(record);
    const nameOnly = character.kind === "player";
    record.nameOnly = nameOnly;
    if (nameOnly) {
      ring.style.display = "none"; initial.style.display = "none";
      record.nameBackground = svg("rect", { class: "co-player-backdrop" });
      group.append(record.nameBackground);
    }
    group.append(labels, appearanceBadge); nodeLayer.append(group);
    group.addEventListener("pointerenter", () => { if (record.active && !universeMode) portraitHover(id); });
    group.addEventListener("pointerleave", () => { if (hoveredPortrait === id) portraitHover(""); });
    group.addEventListener("focusin", () => { if (record.active && !universeMode) portraitHover(id, true); });
    group.addEventListener("focusout", () => { if (focusedPortrait === id) portraitHover("", true); });
    activate(group, event => {
      if (event.type !== "keydown" && record.suppressClick) { record.suppressClick = false; return; }
      if (id !== center && record.active && (event.type === "keydown" || !universe.suppressClick())) onCenter(id);
    });
    nodes.set(id, record); return record;
  }
  function setFallbackName(record) {
    record.callName = Names.displayName(record.character);
    record.fallbackLines = Names.avatarLines(record.callName);
    record.initial.replaceChildren(...record.fallbackLines.map(text => svg("tspan", { x: 0 }, text)));
    sizeFallbackName(record);
  }
  function sizeFallbackName(record) {
    const size = Math.min(12, Math.max(7.5, record.radius * .4));
    record.initial.setAttribute("font-size", size);
    [...record.initial.children].forEach((line, index) => line.setAttribute("y", size * (.34 + (index - (record.fallbackLines.length - 1) / 2) * 1.15)));
  }
  function updateUniverseCaption(record) {
    if (!record.caption) return;
    record.caption.style.display = record.universe && universeZoom >= 1.2 && record.portraitLoaded ? "" : "none";
    record.caption.setAttribute("y", record.radius + 12);
  }
  function playerLabels(record, isUniverse) {
    const { character, labels } = record, scale = isUniverse ? 1 : nodeScale;
    const isGM = character.role === "gm", displayName = (isGM ? "GM " : "") + character.name;
    const letters = [...displayName], limit = isUniverse ? 12 : 14;
    const wrap = /^[\x20-\x7e]+$/.test(displayName) ? 14 : isUniverse ? 6 : 7;
    const name = letters.length > limit ? letters.slice(0, limit - 1).join("") + "…" : displayName;
    const lines = [[...name].slice(0, wrap).join(""), [...name].slice(wrap).join("")].filter(Boolean);
    const spacing = (isUniverse ? 14 : compact.matches ? 23 : 18) * scale;
    const top = 5 * scale - (lines.length - 1) * spacing / 2;
    lines.forEach((text, index) => labels.append(svg("text", { y: top + index * spacing, class: "co-svg-name", "text-anchor": "middle" }, text)));
    record.group.classList.add("co-player-node");
    record.group.classList.toggle("co-gm-node", isGM);
    record.group.classList.toggle("co-player-universe", isUniverse);
    const description = isGM ? `このPCのGM担当 ${character.relatedAppearances}回` : `PLとして参加${character.appearances}回（全期間）`;
    record.group.setAttribute("aria-description", description);
    record.group.querySelector("title").textContent = `${character.name} ／ ${description}`;
    if (isGM) record.group.setAttribute("aria-label", `${character.name}のPLマップを見る`);
    record.appearanceBadge.style.display = "none"; record.appearanceWidth = 0;
    const box = labels.getBBox(), px = (isUniverse ? 6 : 12) * scale, py = (isUniverse ? 5 : 8) * scale;
    record.nameBounds = { x: box.x - px, y: box.y - py, width: box.width + px * 2, height: box.height + py * 2 };
    for (const [key, value] of Object.entries({ ...record.nameBounds, rx: lines.length === 1 ? (box.height + py * 2) / 2 : 10 * scale })) record.nameBackground.setAttribute(key, value);
    const width = Math.max(44, record.nameBounds.width), height = Math.max(44, record.nameBounds.height);
    record.nameHit = { x: box.x + box.width / 2 - width / 2, y: box.y + box.height / 2 - height / 2, width, height, rx: Math.min(width, height) / 2 };
    if (!isUniverse && !isGM) labels.append(svg("text", { y: box.y + box.height + py + 17 * scale, class: "co-svg-player", "text-anchor": "middle", "pointer-events": "none" }, `参加 ${character.appearances}回`));
    for (const [key, value] of Object.entries(record.nameHit)) record.hit.setAttribute(key, value);
  }
  function configureNode(record, isCenter) {
    const { group, character, labels } = record;
    group.setAttribute("class", isCenter ? "co-svg-center" : "co-svg-node");
    group.setAttribute("role", isCenter ? "img" : "button");
    group.setAttribute("aria-label", isCenter ? `${character.name}（中心）` : `${character.name}を中心にする`);
    group.setAttribute("tabindex", isCenter ? "-1" : "0");
    const appearances = `登場${character.appearances ?? 0}回（全期間）`;
    const gmDescription = describeCharacter(character);
    group.querySelector("title").textContent = `${character.name} ／ ${character.player} ／ ${appearances}${gmDescription ? " ／ " + gmDescription : ""}`;
    record.baseTitle = group.querySelector("title").textContent;
    group.setAttribute("aria-description", appearances + (gmDescription ? " ／ " + gmDescription : ""));
    record.isCenter = isCenter; record.targetRadius = (isCenter ? 40 : 28) * nodeScale;
    record.universe = false;
    if (!record.nameOnly) record.hit.setAttribute("r", Math.max(22, record.targetRadius + 4 * nodeScale));
    record.ring.setAttribute("stroke-width", (isCenter ? 3 : 2) * nodeScale);
    labels.replaceChildren();
    record.caption = null;
    if (character.kind === "player") { playerLabels(record, false); return; }
    const letters = [...character.name], name = letters.length > 14 ? letters.slice(0, 13).join("") + "…" : character.name;
    const lines = compact.matches && isCenter ? [letters.length > 7 ? letters.slice(0, 7).join("") + "…" : character.name]
      : [[...name].slice(0, 7).join(""), [...name].slice(7).join("")].filter(Boolean);
    const top = (isCenter ? 60 : 52) * nodeScale, spacing = (compact.matches ? 23 : 17) * nodeScale;
    lines.forEach((line, index) => labels.append(svg("text", { y: top + index * spacing, "text-anchor": "middle", class: "co-svg-name" }, line)));
    labels.append(svg("text", { y: top + lines.length * spacing, "text-anchor": "middle", class: "co-svg-player" }, character.player || "PL不明"));
    const count = character.appearances ?? 0;
    record.appearanceBadge.style.display = "";
    record.appearanceBadge.setAttribute("data-count-tier", globalThis.TakuCoappearance.countTier(count));
    record.appearanceCount.textContent = `${count}回`;
    const width = Math.max(28, [...record.appearanceCount.textContent].length * 7 + 9) * nodeScale;
    record.appearanceWidth = width;
    record.appearanceBackground.setAttribute("width", width);
    record.appearanceBackground.setAttribute("height", 18 * nodeScale); record.appearanceBackground.setAttribute("rx", 9 * nodeScale);
    record.appearanceCount.setAttribute("x", width / 2); record.appearanceCount.setAttribute("y", 9 * nodeScale);
  }
  function createEdge(a, b) {
    const group = svg("g", { class: "co-svg-edge", role: "button" });
    const line = svg("path", { class: "co-edge-line", fill: "none", stroke: "#8ca9ce", "stroke-opacity": .55, "stroke-linecap": "round" });
    const hit = svg("polygon", { fill: "transparent" });
    const badge = svg("g", { class: "character-appearance-count co-count-badge co-edge-count", role: "button", tabindex: "-1" });
    const background = svg("rect", { height: 24, rx: 12 });
    const count = svg("text", { y: 12, "text-anchor": "middle", "dominant-baseline": "central" });
    badge.append(background, count); badgeLayer.append(badge);
    group.append(line, hit); lineLayer.append(group);
    const record = { a, b, group, line, hit, count, badge, background, opacity: 0 };
    for (const target of [group, badge]) {
      target.addEventListener("pointerenter", () => { if (record.active) portraitHover(record.peer); });
      target.addEventListener("pointerleave", () => { if (hoveredPortrait === record.peer) portraitHover(""); });
      target.addEventListener("focusin", () => { if (record.active) portraitHover(record.peer, true); });
      target.addEventListener("focusout", () => { if (focusedPortrait === record.peer) portraitHover("", true); });
    }
    activate(group, () => { if (record.active) onPeer(record.peer); });
    activate(badge, () => { if (record.active) onPeer(record.peer); });
    edges.set(edgeKey(a, b), record); return record;
  }
  function removeNode(record) { record.group.remove(); record.clip?.remove(); nodes.delete(record.id); }
  function removeEdge(key, record) { record.group.remove(); record.badge.remove(); edges.delete(key); }
  function clearTeamOutlines() {
    for (const outline of teamOutlines) { outline.mask.remove(); outline.clip.remove(); }
    teamOutlines.length = 0; teamLayer?.replaceChildren();
  }
  function setTeamOutlines(ids) {
    clearTeamOutlines();
    const palette = ["#82c9c0", "#b3a5e4", "#d1b77b", "#86b8e2", "#d4a3bf"];
    for (const { team, members } of getTeams(ids.map(id => characters.get(id)))) {
      const color = palette[Motion.seed(team.id) % palette.length];
      const group = svg("g", { class: "co-team-outline", "data-team-id": team.id, role: "group", "aria-label": `${team.name}：表示中の所属メンバー${members.length}人` });
      group.append(svg("title", {}, team.name));
      const maskId = "co-team-mask-" + faceIndex++, clipId = "co-team-clip-" + faceIndex++;
      const [, , widthBound, heightBound] = boundsKey.split(" ").map(Number);
      const maskBounds = { x: -128, y: -128, width: widthBound + 256, height: heightBound + 256 };
      const mask = svg("mask", { id: maskId, maskUnits: "userSpaceOnUse", ...maskBounds });
      mask.append(svg("rect", { ...maskBounds, fill: "white" }));
      const clip = svg("clipPath", { id: clipId }), clipPath = svg("path"); clip.append(clipPath); defs.append(mask, clip);
      const path = svg("path", { class: "co-team-boundary", fill: color, stroke: color, mask: `url(#${maskId})` });
      const cutBorders = svg("g", { "clip-path": `url(#${clipId})`, class: "co-team-cutouts" });
      const memberIds = new Set(members.map(member => member.id));
      const cutouts = ids.filter(id => !memberIds.has(id)).map(id => {
        const shape = nodes.get(id).nameOnly ? "ellipse" : "circle";
        const hole = svg(shape, { fill: "black" });
        const border = svg(shape, { fill: "none", stroke: color, class: "co-team-boundary" });
        mask.append(hole); cutBorders.append(border); return { id, hole, border };
      });
      const label = svg("g", { class: "co-team-outline-label" });
      const labelScale = Math.max(.83, nodeScale);
      label.style.setProperty("--co-team-label-scale", labelScale);
      const name = Names.shorten(team.name, 16), width = ([...name].reduce((sum, letter) => sum + (/^[\x20-\x7e]$/.test(letter) ? 6.5 : 12), 0) + 20) * labelScale;
      label.append(svg("rect", { x: -width / 2, y: -11 * labelScale, width, height: 22 * labelScale, rx: 11 * labelScale, stroke: color }),
        svg("text", { y: 4 * labelScale, "text-anchor": "middle", fill: color }, name));
      group.append(path, cutBorders, label); teamLayer.append(group);
      const labelAnchor = [...members].sort((a, b) => nodes.get(a.id).to.y - nodes.get(b.id).to.y || a.id.localeCompare(b.id))[0].id;
      teamOutlines.push({ group, path, label, members, labelAnchor, mask, clip, clipPath, cutouts });
    }
  }
  function drawTeamOutlines() {
    for (const outline of teamOutlines) {
      const members = outline.members.map(member => nodes.get(member.id)).filter(record => record?.active);
      const circles = members.map(record => ({ x: record.x, y: record.y, radius: record.radius }));
      const shape = Motion.enclosure(circles, { padding: 28 * nodeScale, rounding: 28 * nodeScale });
      outline.group.style.display = members.length > 1 && shape ? "" : "none";
      if (!shape) continue;
      outline.path.setAttribute("d", shape.d);
      outline.clipPath.setAttribute("d", shape.d);
      for (const { id, hole, border } of outline.cutouts) {
        const record = nodes.get(id); if (!record?.active) continue;
        const label = record.nameBounds;
        const footprint = record.nameOnly
          ? { cx: record.x + label.x + label.width / 2, cy: record.y + label.y + label.height / 2,
            rx: label.width / 2 + 12 * nodeScale, ry: label.height / 2 + 10 * nodeScale }
          : { cx: record.x, cy: record.y, r: record.radius + 20 * nodeScale };
        for (const [attribute, value] of Object.entries(footprint)) {
          hole.setAttribute(attribute, value); border.setAttribute(attribute, value);
        }
      }
      // Keep the label attached to one member; idle drift must not swap it
      // between equally high nodes on opposite sides of the map.
      const anchor = nodes.get(outline.labelAnchor);
      const labelPoint = anchor?.active ? { x: anchor.x, y: anchor.y - anchor.radius - 28 * nodeScale } : shape.label;
      outline.label.setAttribute("transform", `translate(${labelPoint.x} ${labelPoint.y})`);
      outline.group.setAttribute("opacity", Math.min(...members.map(record => record.opacity)));
    }
  }
  function drawUniverse(points, size, zoom) {
    if (!universeMode) return;
    universeZoom = zoom;
    ensurePicture();
    picture.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
    picture.setAttribute("aria-label", host.dataset.target === "players" ? "PL一覧。名前を選ぶと同卓マップを表示" : "キャラユニヴァース。ドラッグか矢印キーで移動、キャラを選ぶと共演マップを表示");
    picture.setAttribute("tabindex", "0"); picture.setAttribute("data-universe", "true");
    picture.classList.remove("co-svg-compact");
    picture.style.setProperty("--co-node-scale", "1");
    boundsKey = `0 0 ${size.width} ${size.height}`;
    note.hidden = true; center = ""; duration = 0;
    if (teamOutlines.length) clearTeamOutlines();
    for (const [key, record] of edges) removeEdge(key, record);
    const shown = new Set(points.map(point => point.id));
    for (const record of nodes.values()) if (!shown.has(record.id)) removeNode(record);
    for (const point of points) {
      const record = nodes.get(point.id) || createNode(point.id);
      if (!record.universe || record.character !== characters.get(point.id)) {
        record.character = characters.get(point.id); record.labels.replaceChildren();
        setFallbackName(record);
        record.appearanceBadge.style.display = "none";
        record.group.setAttribute("class", "co-svg-node co-universe-node");
        record.group.setAttribute("role", "button"); record.group.setAttribute("tabindex", "0");
        record.group.setAttribute("aria-label", `${record.character.name} ／ ${record.character.player}の共演を見る`);
        const gmDescription = describeCharacter(record.character);
        record.group.querySelector("title").textContent = `${record.callName}${record.callName !== record.character.name ? ` ／ ${record.character.name}` : ""} ／ ${record.character.player}［${record.character.table || record.character.system}］ ／ 登場${record.character.appearances ?? 0}回（全期間）${gmDescription ? " ／ " + gmDescription : ""}`;
        record.baseTitle = record.group.querySelector("title").textContent;
        if (portraitsEnabled && !record.nameOnly) updatePortrait(record, getPortrait(record.character));
        record.group.setAttribute("aria-description", `登場${record.character.appearances ?? 0}回（全期間）${gmDescription ? " ／ " + gmDescription : ""}`);
        record.universe = true; record.isCenter = false;
        if (record.character.kind === "player") {
          playerLabels(record, true);
          record.group.setAttribute("aria-label", `${record.character.name}の同卓を見る`);
        } else {
          record.caption = svg("text", { class: "co-universe-caption", "text-anchor": "middle", "aria-hidden": "true" }, Names.shorten(record.callName, 7));
          record.labels.append(record.caption);
        }
      }
      record.active = true; record.group.removeAttribute("aria-hidden");
      record.from = record.to = { x: point.x, y: point.y };
      const captionSpace = record.nameOnly ? 0 : Math.min(8, point.radius * .2) * Motion.clamp((zoom - 1) / .2);
      record.fromRadius = record.targetRadius = point.radius - captionSpace; record.fromOpacity = 1;
      updateUniverseCaption(record);
      const hitRadius = Math.max(23, Math.min(40, point.radius + 7));
      if (record.nameOnly) for (const [key, value] of Object.entries(record.nameHit)) record.hit.setAttribute(key, value);
      else record.hit.setAttribute("r", hitRadius);
      record.ring.setAttribute("stroke-width", 2);
    }
    // Discard queued portraits that left the viewport before their request began.
    for (let index = portraitQueue.length - 1; index >= 0; index--) if (!portraitQueue[index].group.isConnected) portraitQueue.splice(index, 1);
    started = performance.now(); draw(started); loadPortraits(); resume();
  }
  function draw(now) {
    lastFrame = now;
    const progress = duration ? Motion.clamp((now - started) / duration) : 1;
    const settling = progress < 1, opacityProgress = 1 - (1 - progress) ** 2;
    const dt = physicsTime ? (now - physicsTime) / 1000 : .016; physicsTime = now;
    for (const record of nodes.values()) {
      const point = Motion.travel(record.from, record.to, progress, record.id);
      const offset = reducedMotion.matches ? { x: 0, y: 0 } : Motion.drift(record.id, now, record.isCenter);
      record.lastBase = { x: point.x + offset.x * progress, y: point.y + offset.y * progress };
      let pull = { x: 0, y: 0 };
      if (record.spring) {
        const elapsed = (now - record.spring.started) / 1000;
        if (elapsed > 6) record.spring = null;
        else pull = Motion.spring(record.spring.offset, record.spring.velocity, elapsed, record.id);
      }
      record.x = record.dragPoint?.x ?? record.lastBase.x + pull.x;
      record.y = record.dragPoint?.y ?? record.lastBase.y + pull.y;
      record.directPull = { x: record.x - record.lastBase.x, y: record.y - record.lastBase.y };
      if (record.dragPoint || record.spring) record.wakeUntil = now + 750;
      if (!universeMode && record.active && record.wakeUntil > now) {
        record.wake ||= [];
        record.wake.push({ time: now, ...record.directPull });
        while (record.wake.length > 100 || record.wake[0].time < now - 850) record.wake.shift();
      } else record.wake = null;
      record.group.toggleAttribute("data-springing", !!record.spring);
    }
    const sources = [...nodes.values()].filter(record => record.active && record.wake?.length);
    for (const record of nodes.values()) {
      const carried = { x: 0, y: 0 };
      if (!universeMode && !reducedMotion.matches && !record.dragPoint) {
        const target = { x: 0, y: 0 };
        for (const source of sources) if (source !== record) {
          const connected = source.isCenter || record.isCenter;
          const distance = Math.hypot(record.to.x - source.to.x, record.to.y - source.to.y) / nodeScale;
          const variation = Motion.seed(record.id + source.id) % 29 / 28;
          const delay = Math.min(550, 80 + distance * .65 + variation * 90);
          const wake = Motion.wakeAt(source.wake, now - delay);
          const eddy = (variation - .5) * .5;
          const options = { weight: connected ? .24 : .085, stiffness: connected ? .5 : 0,
            clearance: connected ? source.targetRadius + record.targetRadius + 12 * nodeScale : 0 };
          const current = Motion.tension(source.lastBase, record.lastBase, source.directPull, options);
          const trailing = Motion.tension(source.lastBase, record.lastBase, wake, options);
          // Water carries neighbours from the first drag frame; the trailing wake
          // supplies the remaining movement gradually instead of a dead delay.
          carried.x += (current.x - current.y * eddy) * .5;
          carried.y += (current.y + current.x * eddy) * .5;
          target.x += (trailing.x - trailing.y * eddy) * .5;
          target.y += (trailing.y + trailing.x * eddy) * .5;
        }
        if (record.follow || target.x || target.y) record.follow = Motion.follow(record.follow || { x: 0, y: 0, vx: 0, vy: 0 }, target, dt, record.id);
      } else record.follow = null;
      record.x += (record.follow?.x || 0) + carried.x; record.y += (record.follow?.y || 0) + carried.y;
      record.pull = { x: record.x - record.lastBase.x, y: record.y - record.lastBase.y };
      record.group.toggleAttribute("data-following", Math.hypot((record.follow?.x || 0) + carried.x, (record.follow?.y || 0) + carried.y) > .15);
      record.opacity = Motion.mix(record.fromOpacity, record.active ? 1 : 0, opacityProgress);
      record.radius = Motion.mix(record.fromRadius, record.targetRadius, opacityProgress);
      record.group.setAttribute("transform", `translate(${record.x} ${record.y})`);
      record.group.setAttribute("opacity", record.opacity);
      record.group.style.pointerEvents = record.active && record.opacity > .2 ? "" : "none";
      if (record.drawnRadius !== record.radius) {
        record.drawnRadius = record.radius;
        record.ring.setAttribute("r", record.radius);
        if (!record.nameOnly) record.hit.setAttribute("r", record.universe ? Math.max(23, Math.min(40, record.radius + 7)) : Math.max(22, record.radius + 4 * nodeScale));
        sizeFallbackName(record); updateUniverseCaption(record);
        record.appearanceBadge.setAttribute("transform", `translate(${record.radius * .62} ${-record.radius - 9 * nodeScale})`);
        sizePortraits(record);
      }
    }
    if (!universeMode) drawTeamOutlines();
    for (const record of edges.values()) {
      const a = nodes.get(record.a), b = nodes.get(record.b);
      if (!a || !b) continue;
      const transitionBend = settling ? Math.sin(progress * Math.PI) * 24 * (Motion.seed(edgeKey(record.a, record.b)) % 2 ? 1 : -1) : 0;
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
      const rubber = ((a.pull.x - b.pull.x) * -dy + (a.pull.y - b.pull.y) * dx) / length * .08;
      const bend = transitionBend + Math.max(-32, Math.min(32, rubber));
      const shape = Motion.connection(a, b, bend, record.placement);
      const appearing = Motion.clamp((progress - .1) / .9);
      record.opacity = Motion.mix(record.fromOpacity, record.active ? 1 : 0, record.active && record.fromOpacity === 0 ? appearing * appearing : opacityProgress);
      record.line.setAttribute("d", shape.d); record.hit.setAttribute("points", shape.hit);
      record.badge.setAttribute("transform", `translate(${shape.label.x - record.labelWidth / 2} ${shape.label.y - 12 * nodeScale})`);
      record.badge.setAttribute("opacity", record.opacity);
      record.badge.style.pointerEvents = record.active && record.opacity > .2 ? "" : "none";
      record.group.setAttribute("opacity", record.opacity);
      record.group.style.pointerEvents = record.active && record.opacity > .2 ? "" : "none";
    }
    if (settling) {
      const selected = nodes.get(center);
      ripple.setAttribute("cx", selected.x); ripple.setAttribute("cy", selected.y);
      ripple.setAttribute("r", selected.radius + progress * 65);
      ripple.setAttribute("opacity", Math.sin(Math.PI * progress) * .2 * (1 - progress));
    } else {
      ripple.setAttribute("opacity", 0); picture.setAttribute("data-transitioning", "false");
      for (const [key, record] of edges) if (!record.active) removeEdge(key, record);
      for (const record of nodes.values()) if (!record.active) removeNode(record);
    }
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || !picture?.isConnected) return;
    const interactive = !universeMode && (duration && now - started < duration || [...nodes.values()].some(record => record.dragPoint || record.spring || record.wake?.length || record.follow && Math.hypot(record.follow.x, record.follow.y, record.follow.vx, record.follow.vy) > .05));
    // Camera movement draws directly through drawUniverse; this gates idle drift only.
    if (now - lastFrame >= Motion.frameInterval({ universe: universeMode, zoom: universeZoom, interactive })) draw(now);
    if (!reducedMotion.matches) frame = requestAnimationFrame(tick);
  }
  function resume() { if (!frame && picture && visible && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(tick); }
  if ("IntersectionObserver" in window) new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (!visible) { cancelAnimationFrame(frame); frame = 0; } else resume();
  }, { rootMargin: "120px" }).observe(host);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else resume(); });
  return {
    setPortraits(enabled) {
      portraitsEnabled = enabled;
      if (!enabled) {
        for (const job of portraitQueue) {
          job.record.portraits.delete(job.url);
          job.image.remove();
        }
        portraitQueue.length = 0;
        for (const record of nodes.values()) if (!record.nameOnly) {
          record.desiredPortrait = "";
          activatePortrait(record, null);
        }
      } else if (universeMode) {
        for (const record of nodes.values()) if (record.active && !record.nameOnly) {
          updatePortrait(record, getPortrait(record.character));
        }
        loadPortraits();
      } else refreshPortraits();
    },
    reset() {
      elasticDrag.cancel(); universe.stop(); universeMode = false;
      cancelAnimationFrame(frame); frame = 0; center = ""; boundsKey = "";
      nodes.clear(); edges.clear(); teamOutlines.length = 0; portraitQueue.length = 0; picture = null;
      host.replaceChildren(); host.classList.remove("co-universe-canvas");
      hoveredPortrait = focusedPortrait = "";
    },
    showUniverse(characters) {
      hoveredPortrait = focusedPortrait = "";
      if (!universeMode) {
        elasticDrag.cancel();
        for (const record of nodes.values()) { record.spring = record.follow = record.wake = null; record.wakeUntil = 0; }
      }
      universeMode = true;
      host.classList.add("co-universe-canvas");
      universe.show(characters, { width: Math.max(280, host.clientWidth), height: Math.max(340, host.clientHeight) });
    },
    zoomUniverse: factor => universe.zoom(factor),
    resetUniverse: () => universe.reset(),
    show(character, peers, selectedPeer) {
      hoveredPortrait = focusedPortrait = "";
      elasticDrag.cancel();
      for (const record of nodes.values()) { record.spring = record.follow = record.wake = null; record.wakeUntil = 0; }
      const wasUniverse = universeMode;
      universeMode = false; universe.stop(); host.classList.remove("co-universe-canvas");
      cancelAnimationFrame(frame); frame = 0;
      if (!character) {
        host.replaceChildren(); const empty = document.createElement("p"); empty.className = "co-empty";
        empty.textContent = "まずは、気になるPCを一人選んでみよう。"; host.append(empty);
        nodes.clear(); edges.clear(); teamOutlines.length = 0; picture = null; center = ""; return;
      }
      const oldCenter = center, previous = new Map([...nodes].map(([id, record]) => [id, { x: record.x, y: record.y }]));
      const width = Math.max(280, host.clientWidth), height = Math.max(340, host.clientHeight);
      nodeScale = Math.min(1, width / 500);
      const bounds = Motion.mapBounds(width, height, character.kind === "player", peers.length);
      const nextBounds = `0 0 ${width} ${height}`;
      duration = picture && (boundsKey === nextBounds || wasUniverse) && !reducedMotion.matches ? 1150 : 0;
      if (wasUniverse && boundsKey !== nextBounds) {
        const parts = boundsKey.split(" ").map(Number);
        for (const [id, point] of previous) {
          point.x *= width / parts[2]; point.y *= height / parts[3];
          const record = nodes.get(id); record.x = point.x; record.y = point.y;
        }
      }
      boundsKey = nextBounds; center = character.id;
      const { limit } = bounds;
      let displayed;
      if (character.kind === "player") {
        displayed = globalThis.TakuCoappearance.playerMapPeers(peers, characters, limit, oldCenter);
      } else {
        const gmPeers = peers.filter(peer => peer.relation === "gm"), pcPeers = peers.filter(peer => peer.relation !== "gm");
        const shownGms = gmPeers.slice(0, limit - (pcPeers.length ? 1 : 0));
        displayed = [...shownGms, ...pcPeers.slice(0, limit - shownGms.length)];
        const former = peers.find(peer => peer.id === oldCenter);
        if (former && !displayed.includes(former) && displayed.length === limit) displayed[limit - 1] = former;
      }
      ensurePicture(); picture.setAttribute("viewBox", nextBounds);
      picture.removeAttribute("data-universe"); picture.removeAttribute("tabindex");
      picture.style.setProperty("--co-node-scale", nodeScale);
      picture.classList.toggle("co-svg-compact", compact.matches);
      picture.setAttribute("aria-label", `${character.name}の${character.kind === "player" ? "同卓" : "共演"}マップ`);
      picture.setAttribute("data-transitioning", String(duration > 0));
      const targets = Motion.layout(center, displayed.map(peer => peer.id), bounds, previous, oldCenter);
      const origin = previous.get(center) || { x: bounds.cx, y: bounds.cy };
      for (const record of nodes.values()) record.active = false;
      for (const record of edges.values()) record.active = false;
      for (const [id, target] of targets) {
        const existing = nodes.get(id), record = existing || createNode(id);
        record.character = characters.get(id);
        record.from = existing ? { x: record.x, y: record.y } : { x: origin.x, y: origin.y };
        record.to = target; record.fromOpacity = existing ? record.opacity : 0;
        record.fromRadius = record.radius; record.active = true; configureNode(record, id === center);
      }
      const obstacles = [], pad = 10 * nodeScale;
      for (const record of nodes.values()) if (record.active) {
        const { x, y } = record.to, radius = record.targetRadius;
        record.labelBounds = record.labels.getBBox();
        const label = record.labelBounds;
        if (!record.nameOnly) obstacles.push({ x: x - radius - pad, y: y - radius - pad, width: (radius + pad) * 2, height: (radius + pad) * 2 },
          { x: x + radius * .62 - pad, y: y - radius - 9 * nodeScale - pad, width: record.appearanceWidth + pad * 2, height: 18 * nodeScale + pad * 2 });
        obstacles.push({ x: x + label.x - pad, y: y + label.y - pad, width: label.width + pad * 2, height: label.height + pad * 2 });
      }
      let ghosts = 0;
      for (const record of [...nodes.values()]) if (!record.active) {
        if (++ghosts > limit) { removeNode(record); continue; }
        record.from = { x: record.x, y: record.y }; record.to = origin;
        record.fromOpacity = record.opacity; record.fromRadius = record.radius;
        record.group.setAttribute("aria-hidden", "true"); record.group.setAttribute("tabindex", "-1");
      }
      for (const peer of displayed) {
        const record = edges.get(edgeKey(center, peer.id)) || createEdge(center, peer.id);
        record.a = center; record.b = peer.id;
        record.fromOpacity = record.opacity; record.active = true; record.peer = peer.id;
        record.group.removeAttribute("aria-hidden"); record.group.setAttribute("tabindex", "0");
        record.group.setAttribute("data-peer", peer.id); record.group.setAttribute("data-selected", String(peer.id === selectedPeer));
        record.group.setAttribute("data-relation", peer.relation || "pc");
        record.group.setAttribute("aria-label", peer.relation === "gm" ? `${characters.get(peer.id).name}がGMを担当した${peer.count}回の開催履歴を見る` : `${characters.get(peer.id).name}と${peer.count}回${character.kind === "player" ? "同卓" : "共演"}。開催履歴を見る`);
        const thickness = peer.relation === "gm" ? Math.min(6, 2 + Math.log2(peer.count + 1))
          : character.kind === "player" ? Math.min(10, 2 + Math.log2(peer.count + 1) * 1.45) : Math.min(20, 2.5 + (peer.count - 1) * 3);
        record.line.setAttribute("stroke-width", thickness * nodeScale);
        record.line.setAttribute("stroke-dasharray", peer.relation === "gm" ? "2 10" : "none");
        const tier = globalThis.TakuCoappearance.countTier(peer.count, character.kind);
        record.group.setAttribute("data-count-tier", tier);
        record.badge.setAttribute("data-count-tier", tier);
        record.badge.setAttribute("data-peer", peer.id);
        record.badge.setAttribute("data-relation", peer.relation || "pc");
        record.badge.setAttribute("data-selected", String(peer.id === selectedPeer));
        record.badge.setAttribute("aria-label", record.group.getAttribute("aria-label"));
        record.badge.removeAttribute("aria-hidden");
        record.count.textContent = `${peer.relation === "gm" ? "GM " : ""}${peer.count}回`;
        const width = Math.max(34, [...record.count.textContent].length * 9 + 12);
        record.labelWidth = width * nodeScale;
        record.background.setAttribute("width", width * nodeScale); record.count.setAttribute("x", width / 2 * nodeScale);
        record.background.setAttribute("height", 24 * nodeScale); record.background.setAttribute("rx", 12 * nodeScale);
        record.count.setAttribute("y", 12 * nodeScale);
        record.placement = Motion.placeLabel(nodes.get(center).to, nodes.get(peer.id).to, {
          width: record.labelWidth + pad, height: 24 * nodeScale + pad, obstacles, bounds: { width: Math.max(280, host.clientWidth), height: Math.max(340, host.clientHeight) }, scale: nodeScale,
        });
        obstacles.push(record.placement.rect);
      }
      let fadingEdges = 0;
      for (const [key, record] of edges) if (!record.active) {
        if (!nodes.has(record.a) || !nodes.has(record.b) || ++fadingEdges > limit) {
          removeEdge(key, record); continue;
        }
        record.fromOpacity = record.opacity; record.group.setAttribute("aria-hidden", "true"); record.group.setAttribute("tabindex", "-1");
        record.badge.setAttribute("aria-hidden", "true");
      }
      for (const record of nodes.values()) if (record.active) record.group.removeAttribute("aria-hidden");
      refreshPortraits();
      setTeamOutlines([...targets.keys()]);
      note.textContent = peers.length > displayed.length ? `マップは${displayed.length}人を表示。一覧には全${peers.length}人が載っています。` : "";
      note.hidden = !note.textContent;
      started = performance.now(); draw(started); loadPortraits(); resume();
    },
  };
}
