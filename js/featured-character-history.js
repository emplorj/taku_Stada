import "./coappearance-model.js";
import "./coappearance-data.js";
import "./log-player-links.js";
const Model = globalThis.TakuCoappearance;
let panel, heading, content, active, pinned = false, closeTimer;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function positionPanel() {
  if (!active || !panel.matches(":popover-open")) return;
  const rect = active.getBoundingClientRect(), padding = 12;
  const viewportWidth = document.documentElement.clientWidth;
  panel.style.width = Math.min(360, viewportWidth - padding * 2) + "px";
  const width = panel.getBoundingClientRect().width;
  panel.style.left = Math.max(padding, Math.min(rect.left, viewportWidth - width - padding)) + "px";
  const height = panel.getBoundingClientRect().height;
  const below = rect.bottom + 8;
  panel.style.top = Math.max(padding, below + height <= window.innerHeight - padding
    ? below : rect.top - height - 8 >= padding ? rect.top - height - 8 : window.innerHeight - height - padding) + "px";
}
function close() { if (panel?.matches(":popover-open")) panel.hidePopover(); }
function ensurePanel() {
  if (panel) return;
  panel = element("div", null, "character-history-popover");
  panel.id = "featured-character-history";
  panel.setAttribute("popover", "manual"); panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "featured-history-title");
  const header = element("div", null, "character-history-header");
  heading = element("h3"); heading.id = "featured-history-title";
  const dismiss = element("button", "×", "character-history-close"); dismiss.type = "button";
  dismiss.setAttribute("aria-label", "参加履歴を閉じる"); dismiss.addEventListener("click", close);
  header.append(heading, dismiss);
  content = element("div", null, "character-history-content");
  content.setAttribute("aria-live", "polite");
  panel.append(header, content); document.body.append(panel);
  panel.addEventListener("pointerenter", () => clearTimeout(closeTimer));
  panel.addEventListener("pointerleave", () => { if (active) leaveHistory(active); });
  panel.addEventListener("focusin", () => clearTimeout(closeTimer));
  panel.addEventListener("toggle", () => {
    if (panel.matches(":popover-open")) return;
    active?.setAttribute("aria-expanded", "false"); active = null; pinned = false; clearTimeout(closeTimer);
  });
  window.addEventListener("resize", positionPanel);
  document.addEventListener("pointerdown", event => {
    if (panel.matches(":popover-open") && !panel.contains(event.target) && !active?.contains(event.target)) close();
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !panel.matches(":popover-open")) return;
    const restoreFocus = panel.contains(document.activeElement), button = active;
    close(); if (restoreFocus) button?.focus({ preventScroll: true });
  });
  document.addEventListener("scroll", event => {
    if (panel.contains(event.target)) return;
    if (!pinned) close(); else positionPanel();
  }, true);
}
function sessionLink(url, text) {
  const safe = Model.safeUrl(url);
  if (!safe) return null;
  const link = element("a", text); link.href = safe; link.target = "_blank"; link.rel = "noopener noreferrer";
  return link;
}
async function fillHistory(button, character, options) {
  content.replaceChildren(element("p", "参加履歴を読み込んでいます…", "character-history-status"));
  positionPanel();
  try {
    const data = await globalThis.TakuCoappearanceData.sharedBrowserData({
      catalogCsv: options.catalogCsv,
      apiUrl: new URL("../api/coappearances?v=2", import.meta.url).href,
    });
    if (active !== button || !panel.matches(":popover-open")) return;
    const sessions = character.characterId ? Model.characterHistory(data, character.characterId) : [];
    content.replaceChildren();
    if (!sessions.length) {
      content.append(element("p", "このキャラの参加履歴は、現在のアーカイブでは確認できませんでした。", "character-history-status"));
    } else {
      const list = element("ol", null, "character-history-list");
      for (const session of sessions) {
        const item = element("li"), date = element("span", `${session.date} · ${session.system}`, "character-history-date");
        item.append(date, element("strong", session.title));
        if (session.episode) item.append(element("small", session.episode));
        const links = element("div", null, "character-history-links");
        const log = sessionLink(session.logUrl, "ログ ↗"), source = sessionLink(session.sourceUrl, "開催情報 ↗");
        const player = sessionLink(globalThis.TakuLogPlayerLinks.playerUrl(session.logUrl, import.meta.url), "再生 ↗");
        if (player) { player.title = "ログプレーヤーで開く"; player.setAttribute("aria-label", `${session.title}をログプレーヤーで開く`); }
        if (log) links.append(log);
        if (player) links.append(player);
        if (source) links.append(source);
        if (links.childElementCount) item.append(links);
        list.append(item);
      }
      content.append(list);
    }
    positionPanel();
  } catch (_) {
    if (active !== button || !panel.matches(":popover-open")) return;
    const retry = element("button", "もう一度読み込む", "character-history-retry"); retry.type = "button";
    retry.addEventListener("click", () => fillHistory(button, character, options));
    content.replaceChildren(element("p", "参加履歴を読み込めませんでした。", "character-history-status"), retry);
    positionPanel();
  }
}
export function showHistory(button, character, options = {}) {
  ensurePanel(); clearTimeout(closeTimer);
  if (active === button && panel.matches(":popover-open")) return;
  active?.setAttribute("aria-expanded", "false"); active = button; pinned = false;
  heading.textContent = `${character.pcName}の参加履歴`;
  button.setAttribute("aria-controls", panel.id); button.setAttribute("aria-expanded", "true");
  if (!panel.matches(":popover-open")) panel.showPopover();
  fillHistory(button, character, options);
}
export function toggleHistory(button, character, options = {}) {
  if (active === button && pinned && panel?.matches(":popover-open")) { close(); return; }
  showHistory(button, character, options); pinned = true;
}
export function leaveHistory(button) {
  clearTimeout(closeTimer);
  if (active === button && !pinned) closeTimer = setTimeout(() => {
    if (!panel.contains(document.activeElement)) close();
  }, 220);
}
