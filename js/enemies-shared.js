(function attachEnemiesShared(globalScope) {
  const REPEATABLE_TIMINGS = new Set(["オート", "アクション"]);
  const toastTimers = new Map();
  const MESSAGE_TEMPLATES = Object.freeze({
    komaJsonCopySuccess:
      "ココフォリアコマ出力をコピーした！これを盤面でペーストだ！",
    komaJsonCopyFailedConsole: "コマ出力コピーに失敗。コンソールに出力する",
    skillOutputCopySuccess: "技能出力をコピーした",
    skillOutputCopyEmpty: "コピーする技能出力がない",
    skillOutputCopyFailedConsole: "技能出力コピーに失敗。コンソールに出力する",
    clipboardCopyFailedConsole: "コピー失敗。コンソールに出力する",
    saveRequestSending: "保存要求を送信中…",
    saveAsInProgress: "別名保存中…",
    saveAsSameNameBlocked:
      "ちょっと待て！別名保存なのに同じ名前だ。先に名前を変えてくれ。",
    saveAsSameNameConfirm:
      "別名保存なのに同じ名前だけど保存しちゃっていい？\n1: そのまま保存\n2: やめる\n3: （コピー）を付けて保存",
    saveAsSameNameChoiceInvalid:
      "入力がわからない。1（そのまま保存）/2（やめる）/3（コピー名で保存）で選んでくれ。",
    saveAsSameNameOptionSave: "そのまま保存",
    saveAsSameNameOptionCancel: "やめる",
    saveAsSameNameOptionCopy: "（コピー）を付けて保存",
    saveCompleted: "保存完了 {time}",
    saveAsPrompt: "別名保存する名前を入力してください",
    saveAsNameRequired: "保存名を入力してください",
  });

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function toFiniteInteger(value, fallback = 0) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.trunc(n);
  }

  function clampInteger(value, min, max, fallback = 0) {
    const n = toFiniteInteger(value, fallback);
    return Math.min(max, Math.max(min, n));
  }

  function nowText() {
    const d = new Date();
    const y = d.getFullYear();
    const m = pad2(d.getMonth() + 1);
    const day = pad2(d.getDate());
    const h = pad2(d.getHours());
    const i = pad2(d.getMinutes());
    const s = pad2(d.getSeconds());
    return `${y}/${m}/${day} ${h}:${i}:${s}`;
  }

  function nowIsoLocal() {
    return nowText();
  }

  function formatDateParts(date) {
    const y = date.getFullYear();
    const m = pad2(date.getMonth() + 1);
    const day = pad2(date.getDate());
    const h = pad2(date.getHours());
    const i = pad2(date.getMinutes());
    const s = pad2(date.getSeconds());
    return `${y}/${m}/${day} ${h}:${i}:${s}`;
  }

  function formatDateTime(value, options = {}) {
    const {
      emptyValue = "-",
      invalidValue = "-",
      fallbackRawOnInvalid = true,
      useNowWhenEmpty = false,
      defaultSeconds = "00",
      ignoreInputSeconds = false,
    } = options || {};

    const raw = String(value || "").trim();
    if (!raw) {
      return useNowWhenEmpty ? formatDateParts(new Date()) : String(emptyValue);
    }

    const m = raw.match(
      /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
    );
    if (m) {
      const yyyy = m[1];
      const mm = pad2(m[2]);
      const dd = pad2(m[3]);
      const hh = pad2(m[4] || "00");
      const mi = pad2(m[5] || "00");
      const ss = pad2(ignoreInputSeconds ? defaultSeconds : m[6] || defaultSeconds);
      return `${yyyy}/${mm}/${dd} ${hh}:${mi}:${ss}`;
    }

    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      return fallbackRawOnInvalid ? raw : String(invalidValue);
    }
    return formatDateParts(d);
  }

  function normalizePublicFlag(value, fallback = true) {
    if (value === true || value === 1) return true;
    if (value === false || value === 0) return false;
    const text = String(value == null ? "" : value).trim().toLowerCase();
    if (!text) return !!fallback;
    if (["true", "1", "yes", "y", "on", "公開"].includes(text)) return true;
    if (["false", "0", "no", "n", "off", "非公開"].includes(text)) return false;
    return !!fallback;
  }

  function getCreditLabel(author) {
    const text = String(author || "").trim();
    return /^公式(?:[-－ー]|$)/.test(text) ? "出典" : "作者";
  }

  function normalizeTimingText(timing) {
    return String(timing || "").trim();
  }

  function isRepeatableTiming(timing) {
    return REPEATABLE_TIMINGS.has(normalizeTimingText(timing));
  }

  function canUseUsedStatusForTiming(timing) {
    return !isRepeatableTiming(timing);
  }

  function canUseUsedStatusForManeuver(maneuver) {
    return canUseUsedStatusForTiming(maneuver && maneuver.timing);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function autoResizeTextarea(textarea) {
    if (!textarea || String(textarea.tagName || "").toLowerCase() !== "textarea") {
      return;
    }
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeApiUrl(url) {
    return String(url || "").replace(/\/+$/, "");
  }

  function buildApiUrl({ baseUrl, tool, action, params = {} } = {}) {
    const base = normalizeApiUrl(baseUrl);
    if (!base) throw new Error("API URLが未設定");
    const url = new URL(base);
    if (tool != null && String(tool).trim()) {
      url.searchParams.set("tool", String(tool).trim());
    }
    url.searchParams.set("action", action);
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value == null) return;
      const s = String(value).trim();
      if (!s) return;
      url.searchParams.set(key, s);
    });
    return url.toString();
  }

  async function fetchApiJson(url, init = null) {
    const sourceInit = init && typeof init === "object" ? init : {};
    const method = String(sourceInit.method || "GET").toUpperCase();
    // 読み込みは一時的なGASエラーを吸収する。書き込みは呼び出し元が
    // 冪等性を保証している場合だけ明示的に再試行回数を指定する。
    const maxAttempts = Math.max(
      1,
      Number(sourceInit.apiMaxAttempts || (method === "GET" ? 3 : 1)) || 1,
    );
    const requestInit = { ...sourceInit };
    delete requestInit.apiMaxAttempts;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const res = await fetch(url, {
          ...requestInit,
          cache: requestInit.cache || "no-store",
        });
        const text = await res.text();
        let data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (_error) {
          const preview = String(text || "").replace(/\s+/g, " ").trim().slice(0, 120);
          const error = new Error(
            `APIがJSONを返しませんでした${preview ? `: ${preview}` : ""}`,
          );
          error.retryable = true;
          throw error;
        }
        if (!res.ok) {
          const error = new Error(
            (data && data.message) || `APIエラー (HTTP ${res.status})`,
          );
          error.retryable = res.status === 408 || res.status === 429 || res.status >= 500;
          throw error;
        }
        if (!data || data.status === "error") {
          const error = new Error((data && data.message) || "API応答が不正");
          // GASは実行時エラーをHTTP 200のJSONとして返すため、短い再試行を許可する。
          error.retryable = true;
          throw error;
        }
        return data;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error || "APIエラー"));
        // fetch() がネットワーク失敗時に投げる TypeError には状態コードがない。
        if (lastError.retryable == null && lastError.name === "TypeError") {
          lastError.retryable = true;
        }
        if (!lastError.retryable || attempt === maxAttempts) break;
        await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
      }
    }
    throw lastError || new Error("APIエラー");
  }

  function getByPath(obj, path, defaultValue = "") {
    const segs = String(path || "").split(".");
    let cur = obj;
    for (let i = 0; i < segs.length; i += 1) {
      if (cur == null) return defaultValue;
      cur = cur[segs[i]];
    }
    return cur == null ? defaultValue : cur;
  }

  function setByPath(obj, path, value) {
    const segs = String(path || "").split(".").filter((seg) => seg !== "");
    if (!obj || !segs.length) return;
    let cur = obj;
    for (let i = 0; i < segs.length - 1; i += 1) {
      const key = segs[i];
      if (!cur[key] || typeof cur[key] !== "object") cur[key] = {};
      cur = cur[key];
    }
    cur[segs[segs.length - 1]] = value;
  }

  function moveRowByIndex(list, fromIndex, toIndex) {
    if (!Array.isArray(list)) return false;
    if (fromIndex === toIndex) return false;
    if (fromIndex < 0 || toIndex < 0) return false;
    if (fromIndex >= list.length || toIndex >= list.length) return false;
    const [row] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, row);
    return true;
  }

  async function writeClipboardText(text) {
    const value = String(text == null ? "" : text);
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(value);
      return;
    }
    if (typeof document === "undefined") {
      throw new Error("clipboard unavailable");
    }
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "readonly");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (!ok) throw new Error("clipboard unavailable");
  }

  function showToast(message, opts = {}) {
    if (typeof document === "undefined") return;
    const text = String(message || "").trim();
    if (!text) return;

    const {
      id = "copyToast",
      className = "copy-toast",
      kind = "info",
      errorClass = "is-error",
      showClass = "is-show",
      duration = 1800,
    } = opts || {};

    let toast = document.getElementById(id);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = id;
      toast.className = className;
      document.body.appendChild(toast);
    }

    toast.classList.remove(showClass);
    void toast.offsetWidth;

    toast.textContent = text;
    toast.className = className;
    toast.classList.remove(errorClass, showClass);
    if (kind === "error") toast.classList.add(errorClass);

    toast.classList.add(showClass);

    const prevTimer = toastTimers.get(id);
    if (prevTimer) clearTimeout(prevTimer);

    const timer = setTimeout(() => {
      toast.classList.remove(showClass);
      toastTimers.delete(id);
    }, Number(duration) > 0 ? Number(duration) : 1800);

    toastTimers.set(id, timer);
  }

  function getMessage(key, params = {}) {
    const template = MESSAGE_TEMPLATES[key];
    if (typeof template !== "string") return String(key || "");
    return template.replace(/\{(\w+)\}/g, (_m, token) => {
      const value = params ? params[token] : "";
      return value == null ? "" : String(value);
    });
  }

  function requestSaveAsName(currentName = "", opts = {}) {
    if (typeof window === "undefined" || typeof window.prompt !== "function") {
      return null;
    }
    const promptText =
      String((opts && opts.promptText) || getMessage("saveAsPrompt")).trim() ||
      "別名保存する名前を入力してください";
    let defaultName = String(
      (opts && opts.defaultName) != null
        ? opts.defaultName
        : String(currentName || "").trim(),
    );
    while (true) {
      const raw = window.prompt(promptText, defaultName);
      if (raw == null) return null;
      const name = String(raw || "").trim();
      if (name) return name;
      if (typeof window.alert === "function") {
        window.alert(getMessage("saveAsNameRequired"));
      }
      defaultName = "";
    }
  }

  function ensureSharedChoiceModalStyle() {
    if (typeof document === "undefined") return;
    if (document.getElementById("sharedChoiceModalStyle")) return;
    const style = document.createElement("style");
    style.id = "sharedChoiceModalStyle";
    style.textContent = `
      .shared-choice-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.58);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 11000;
        padding: 16px;
      }
      .shared-choice-modal {
        width: min(560px, calc(100vw - 24px));
        border-radius: 12px;
        background: #191b22;
        color: #f3f4f8;
        border: 1px solid rgba(255,255,255,0.16);
        box-shadow: 0 16px 48px rgba(0,0,0,0.45);
        padding: 16px;
      }
      .shared-choice-modal-title {
        margin: 0 0 8px;
        font-size: 1.05rem;
        font-weight: 700;
      }
      .shared-choice-modal-message {
        margin: 0;
        color: #d8dcef;
        white-space: pre-wrap;
        line-height: 1.5;
      }
      .shared-choice-modal-actions {
        margin-top: 14px;
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .shared-choice-modal-btn {
        appearance: none;
        border: 1px solid rgba(255,255,255,0.25);
        background: #2a2f3d;
        color: #f3f4f8;
        border-radius: 8px;
        padding: 8px 12px;
        font: inherit;
        cursor: pointer;
      }
      .shared-choice-modal-btn:hover {
        filter: brightness(1.1);
      }
      .shared-choice-modal-btn.is-main {
        background: #3f6cff;
        border-color: #5f85ff;
      }
      .shared-choice-modal-btn.is-sub {
        background: #2f5b4b;
        border-color: #4f8f77;
      }
      .shared-choice-modal-btn.is-muted {
        background: #2a2f3d;
      }
    `;
    document.head.appendChild(style);
  }

  function openChoiceModal({
    title = "確認",
    message = "",
    choices = [],
    cancelValue = "cancel",
  } = {}) {
    if (typeof document === "undefined") {
      return Promise.resolve(cancelValue);
    }
    ensureSharedChoiceModalStyle();
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "shared-choice-modal-overlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");

      const box = document.createElement("div");
      box.className = "shared-choice-modal";

      const h = document.createElement("h3");
      h.className = "shared-choice-modal-title";
      h.textContent = String(title || "確認");

      const p = document.createElement("p");
      p.className = "shared-choice-modal-message";
      p.textContent = String(message || "");

      const actions = document.createElement("div");
      actions.className = "shared-choice-modal-actions";

      const done = (value) => {
        document.removeEventListener("keydown", onEsc, true);
        overlay.remove();
        resolve(value);
      };

      const onEsc = (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        done(cancelValue);
      };

      document.addEventListener("keydown", onEsc, true);
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) done(cancelValue);
      });

      choices.forEach((choice, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          `shared-choice-modal-btn ${choice && choice.className ? choice.className : ""}`.trim();
        btn.textContent = String((choice && choice.label) || "選択");
        btn.addEventListener("click", () =>
          done((choice && choice.value) || cancelValue),
        );
        actions.appendChild(btn);
        if (idx === 0) {
          setTimeout(() => {
            try {
              btn.focus();
            } catch (_e) {}
          }, 0);
        }
      });

      box.appendChild(h);
      box.appendChild(p);
      box.appendChild(actions);
      overlay.appendChild(box);
      document.body.appendChild(overlay);
    });
  }

  async function requestSaveAsSameNameAction(_currentName = "", opts = {}) {
    if (typeof document !== "undefined") {
      const text = String(
        (opts && opts.promptText) || getMessage("saveAsSameNameConfirm"),
      );
      return openChoiceModal({
        title: "別名保存の確認",
        message: text,
        cancelValue: "cancel",
        choices: [
          {
            value: "save",
            label: getMessage("saveAsSameNameOptionSave"),
            className: "is-main",
          },
          {
            value: "cancel",
            label: getMessage("saveAsSameNameOptionCancel"),
            className: "is-muted",
          },
          {
            value: "copy",
            label: getMessage("saveAsSameNameOptionCopy"),
            className: "is-sub",
          },
        ],
      });
    }
    if (typeof window === "undefined" || typeof window.prompt !== "function") {
      return "cancel";
    }
    const promptText =
      String(
        (opts && opts.promptText) || getMessage("saveAsSameNameConfirm"),
      ) || "別名保存なのに同じ名前だけど保存しちゃっていい？";
    const defaultChoice = String((opts && opts.defaultChoice) || "2");
    while (true) {
      const raw = window.prompt(promptText, defaultChoice);
      if (raw == null) return "cancel";
      const choice = String(raw || "")
        .trim()
        .toLowerCase();
      if (choice === "1" || choice === "save" || choice === "そのまま保存") {
        return "save";
      }
      if (choice === "2" || choice === "cancel" || choice === "やめる") {
        return "cancel";
      }
      if (
        choice === "3" ||
        choice === "copy" ||
        choice === "コピー" ||
        choice === "コピー名で保存"
      ) {
        return "copy";
      }
      if (typeof window.alert === "function") {
        window.alert(getMessage("saveAsSameNameChoiceInvalid"));
      }
    }
  }

  function buildCopiedName(name, options = {}) {
    const {
      fallbackName = "",
      idempotent = false,
      suffix = "（コピー）",
    } = options || {};
    const raw = String(name || "").trim();
    const base = raw || String(fallbackName || "").trim();
    if (idempotent && base.includes(suffix)) return base;
    return `${base}${suffix}`;
  }

  function resolveReportCheckedOnDamageTransition(
    prevStatus,
    nextStatus,
    currentChecked,
    damageToken,
  ) {
    const damaged = String(damageToken || "損傷");
    const prev = String(prevStatus || "");
    const next = String(nextStatus || "");
    if (next === damaged) return true;
    if (prev === damaged && next !== damaged) return false;
    return !!currentChecked;
  }

  function getRememberedAuthorFromStorage(storageKey, options = {}) {
    const key = String(storageKey || "").trim();
    if (!key) return "";
    const forbidSystem = !!(options && options.forbidSystem);
    try {
      const v = String(localStorage.getItem(key) || "").trim();
      if (forbidSystem && v === "system") return "";
      return v;
    } catch (_e) {
      return "";
    }
  }

  function rememberAuthorToStorage(storageKey, name) {
    const key = String(storageKey || "").trim();
    if (!key) return;
    try {
      localStorage.setItem(key, String(name || "").trim());
    } catch (_e) {}
  }

  function saveLastSelectedIdToStorage(storageKey, id) {
    const key = String(storageKey || "").trim();
    if (!key) return;
    try {
      if (id) localStorage.setItem(key, String(id));
      else localStorage.removeItem(key);
    } catch (_e) {}
  }

  function getLastSelectedIdFromStorage(storageKey) {
    const key = String(storageKey || "").trim();
    if (!key) return "";
    try {
      return String(localStorage.getItem(key) || "").trim();
    } catch (_e) {
      return "";
    }
  }

  function canViewEnemyByVisibility({
    isPublic,
    enemyAuthor,
    myAuthor,
    enemyId = "",
    selectedId = "",
    allowSelectedFallback = false,
  } = {}) {
    if (normalizePublicFlag(isPublic, true)) return true;
    const mine =
      String(myAuthor || "").trim() !== "" &&
      String(enemyAuthor || "") === String(myAuthor || "");
    if (mine) return true;
    if (
      allowSelectedFallback &&
      String(enemyId || "") !== "" &&
      String(enemyId || "") === String(selectedId || "")
    ) {
      return true;
    }
    return false;
  }

  async function saveFile(filename, content, mimeType = "application/json") {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }



  function getUrlMode(search = null) {
    try {
      const params = new URLSearchParams(search == null ? window.location.search : search);
      return String(params.get("mode") || "").trim().toLowerCase();
    } catch (_e) {
      return "";
    }
  }

  function getViewIdFromUrl(options = {}) {
    const aliases = Array.isArray(options.aliases) && options.aliases.length
      ? options.aliases
      : ["id", "enemy", "enemyId"];
    try {
      const params = new URLSearchParams(options.search == null ? window.location.search : options.search);
      for (const key of aliases) {
        const value = String(params.get(key) || "").trim();
        if (value) return value;
      }
    } catch (_e) {}
    return "";
  }

  function shouldStartInEnemyViewMode(options = {}) {
    const mode = getUrlMode(options.search);
    const editMode = String(options.editMode || "edit").trim().toLowerCase();
    return !!getViewIdFromUrl(options) && mode !== editMode;
  }

  function applyEnemyPageModeClasses({
    viewMode,
    htmlClass = "is-enemy-view-boot",
    bodyClass = "is-enemy-view-mode",
  } = {}) {
    const active = !!viewMode;
    if (typeof document === "undefined") return active;
    if (document.documentElement) {
      document.documentElement.classList.toggle(htmlClass, active);
    }
    if (document.body) {
      document.body.classList.toggle(bodyClass, active);
    }
    return active;
  }

  function applyEnemyViewMode({
    viewMode,
    htmlClass = "is-enemy-view-boot",
    bodyClass = "is-enemy-view-mode",
    pane = null,
    content = null,
    loadingHtml = "",
  } = {}) {
    const active = applyEnemyPageModeClasses({ viewMode, htmlClass, bodyClass });
    if (pane) pane.hidden = !active;
    if (active && content && loadingHtml && !String(content.innerHTML || "").trim()) {
      content.innerHTML = loadingHtml;
    }
    return active;
  }

  function buildEnemyViewUrl({
    id,
    href = null,
    idParam = "id",
    removeParams = ["mode"],
    hash = "",
  } = {}) {
    const enemyId = String(id || "").trim();
    if (!enemyId) return "";
    const url = new URL(href || window.location.href);
    url.searchParams.set(idParam, enemyId);
    (Array.isArray(removeParams) ? removeParams : []).forEach((key) => {
      if (key && key !== idParam) url.searchParams.delete(key);
    });
    url.hash = hash || "";
    return url.toString();
  }

  function openEnemyViewUrl(options = {}) {
    const url = buildEnemyViewUrl(options);
    if (!url) return null;
    const target = options.target || "_blank";
    const features = options.features || "noopener";
    if (target === "_self") {
      window.location.href = url;
      return null;
    }
    return window.open(url, target, features);
  }

  function updateEnemyViewIdBadge(id, options = {}) {
    const elementId = String(options.elementId || "enemyViewIdBadge");
    const prefix = options.prefix == null ? "ID: " : String(options.prefix);
    const badge = typeof document !== "undefined" ? document.getElementById(elementId) : null;
    if (!badge) return false;
    const text = String(id || "").trim();
    badge.textContent = text ? `${prefix}${text}` : "";
    badge.hidden = !text;
    return !!text;
  }

  function bindEnemyViewWideModeToggle(options = {}) {
    if (typeof document === "undefined") return false;
    const toggleId = String(options.toggleId || "viewWideModeToggle");
    const bodyClass = String(options.bodyClass || "is-enemy-view-wide");
    const toggle = document.getElementById(toggleId);
    if (!toggle || toggle.__enemyViewWideBound) return false;
    const apply = () => {
      if (document.body) document.body.classList.toggle(bodyClass, !!toggle.checked);
    };
    toggle.__enemyViewWideBound = true;
    toggle.addEventListener("change", apply);
    apply();
    return true;
  }


  function canOpenEnemyView(options = {}) {
    const {
      id = "",
      isUnsaved = false,
      isDirty = false,
      isBlankNew = false,
      noSavedDataMessage = "閲覧用画面を表示する保存済みデータがありません",
      unsavedMessage = "閲覧用画面を表示するには、先に保存してください",
      dirtyMessage = "未保存の変更があります。先に保存してください",
    } = options || {};

    const normalizedId = String(id || "").trim();
    if (!normalizedId || isBlankNew) {
      return { ok: false, reason: String(noSavedDataMessage), code: "no_saved_data" };
    }
    if (isUnsaved) {
      return { ok: false, reason: String(unsavedMessage), code: "unsaved_entity" };
    }
    if (isDirty) {
      return { ok: false, reason: String(dirtyMessage), code: "dirty" };
    }
    return { ok: true, reason: "", code: "ok" };
  }

  function updateEnemyViewButtonState(options = {}) {
    const {
      button,
      canOpen = false,
      enabledTitle = "閲覧用画面を表示",
      disabledTitle = "閲覧用画面を表示する保存済みデータがありません",
      disabledClass = "is-disabled",
    } = options || {};
    if (!button || typeof HTMLButtonElement === "undefined" || !(button instanceof HTMLButtonElement)) return false;
    const enabled = !!canOpen;
    button.disabled = !enabled;
    if (disabledClass) button.classList.toggle(disabledClass, !enabled);
    button.setAttribute("aria-disabled", enabled ? "false" : "true");
    button.title = enabled ? String(enabledTitle || "") : String(disabledTitle || "");
    return enabled;
  }

  function shouldToastStatus(message, options = {}) {
    const text = String(message || "").trim();
    if (!text) return false;
    const passiveMessages = new Set([
      "未保存",
      "保存済み",
      "新規白紙",
      "未保存の変更あり",
      "",
    ]);
    const extraPassive = Array.isArray(options.passiveMessages)
      ? options.passiveMessages.map((v) => String(v || "").trim()).filter((v) => v)
      : [];
    extraPassive.forEach((v) => passiveMessages.add(v));
    return !passiveMessages.has(text);
  }

  function notifyStatus(message, options = {}) {
    const { kind = "info", suppressPassive = true } = options || {};
    const text = String(message || "").trim();
    if (!text) return false;
    if (suppressPassive && !shouldToastStatus(text, options)) return false;
    showToast(text, { kind });
    return true;
  }



  function canUseEnemyViewExportByVisibility({
    viewMode = true,
    isPublic = true,
    loading = false,
    error = "",
    hasId = true,
  } = {}) {
    if (!viewMode) return true;
    if (!hasId || loading || String(error || "").trim()) return false;
    return normalizePublicFlag(isPublic, true);
  }

  function getShared() {
    return globalScope.EnemiesShared || globalScope.NechronicaShared || sharedApi;
  }

  function showRestoreDialog(nameText, classText) {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "restore-dialog-overlay";

      const dialog = document.createElement("div");
      dialog.className = "restore-dialog";
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-labelledby", "restore-dialog-title");

      dialog.innerHTML = `
        <p id="restore-dialog-title" class="restore-dialog-title">前回の続きを開きますか？</p>
        <p class="restore-dialog-enemy">
          <span class="restore-dialog-name">${escapeHtml(nameText)}</span>
          ${classText ? `<span class="restore-dialog-class">${escapeHtml(classText)}</span>` : ""}
        </p>
        <div class="restore-dialog-actions">
          <button id="restoreDialogYes" class="small-square-btn">続きを開く</button>
          <button id="restoreDialogNo" class="small-square-btn is-secondary">新規で開く</button>
        </div>
      `;

      overlay.appendChild(dialog);
      document.body.appendChild(overlay);

      const yesBtn = dialog.querySelector("#restoreDialogYes");
      const noBtn = dialog.querySelector("#restoreDialogNo");
      if (yesBtn) yesBtn.focus();

      function close(result) {
        document.removeEventListener("keydown", onKey);
        overlay.remove();
        resolve(result);
      }

      if (yesBtn) yesBtn.addEventListener("click", () => close(true));
      if (noBtn) noBtn.addEventListener("click", () => close(false));
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) close(false);
      });
      function onKey(e) {
        if (e.key === "Escape") close(false);
      }
      document.addEventListener("keydown", onKey);
    });
  }

  function showEnemyToast(text, kind = "info") {
    showToast(text, { kind });
  }

  function showKomaJsonCopySuccessToast() {
    showEnemyToast(getMessage("komaJsonCopySuccess"));
  }

  function createEnemyPageHelpers({ authorKey, selectedKey, forbidSystem = false, aliases }) {
    return {
      getRememberedAuthor: () => getRememberedAuthorFromStorage(authorKey, { forbidSystem }),
      rememberAuthor: name => rememberAuthorToStorage(authorKey, name),
      getLastSelectedId: () => getLastSelectedIdFromStorage(selectedKey),
      saveLastSelectedId: id => saveLastSelectedIdToStorage(selectedKey, id),
      getSharedEnemyIdFromUrl: () => getViewIdFromUrl({ aliases }),
      shouldStartInViewMode: () => shouldStartInEnemyViewMode({ aliases }),
      buildEnemyShareUrl: id => buildEnemyViewUrl({ id }),
      openEnemyViewById: (id, target = "_blank") => openEnemyViewUrl({ id, target }),
    };
  }

  const sharedApi = {
    createEnemyPageHelpers,
    isPublicEnemy: value => normalizePublicFlag(value, true),
    showRestoreDialog,
    showEnemyToast,
    showKomaJsonCopySuccessToast,
    bindEnemyViewWideModeToggle,
    pad2,
    toFiniteInteger,
    clampInteger,
    nowText,
    nowIsoLocal,
    formatDateTime,
    normalizePublicFlag,
    getCreditLabel,
    normalizeTimingText,
    isRepeatableTiming,
    canUseUsedStatusForTiming,
    canUseUsedStatusForManeuver,
    escapeHtml,
    autoResizeTextarea,
    deepClone,
    normalizeApiUrl,
    buildApiUrl,
    fetchApiJson,
    getByPath,
    setByPath,
    moveRowByIndex,
    writeClipboardText,
    showToast,
    getMessage,
    requestSaveAsName,
    requestSaveAsSameNameAction,
    buildCopiedName,
    resolveReportCheckedOnDamageTransition,
    canViewEnemyByVisibility,
    canUseEnemyViewExportByVisibility,
    getRememberedAuthorFromStorage,
    rememberAuthorToStorage,
    saveLastSelectedIdToStorage,
    getLastSelectedIdFromStorage,
    saveFile,
    getUrlMode,
    getViewIdFromUrl,
    shouldStartInEnemyViewMode,
    applyEnemyPageModeClasses,
    applyEnemyViewMode,
    buildEnemyViewUrl,
    openEnemyViewUrl,
    canOpenEnemyView,
    updateEnemyViewButtonState,
    shouldToastStatus,
    notifyStatus,
    updateEnemyViewIdBadge,
    getShared,
  };

  const merged = Object.assign(
    {},
    globalScope.NechronicaShared || {},
    globalScope.EnemiesShared || {},
    sharedApi,
  );

  globalScope.EnemiesShared = merged;
  globalScope.NechronicaShared = merged;
})(typeof window !== "undefined" ? window : globalThis);

/* v13 additive common class bridge for enemy sheet DOM. */
(function addEnemyCommonClassBridge(globalScope) {
  if (typeof document === "undefined") return;

  function addAll(selector, classNames) {
    const classes = String(classNames || "").split(/\s+/).filter(Boolean);
    if (!classes.length) return;
    document.querySelectorAll(selector).forEach((node) => node.classList.add(...classes));
  }

  function movePublicSwitchToActionMeta() {
    const publicInput = document.getElementById("field-is-public");
    if (!publicInput) return;
    const publicLabel = publicInput.closest("label.public-switch-label") || publicInput.closest("label");
    const actionMeta = document.querySelector(".editor-action-bar .action-bar-meta");
    if (!publicLabel || !actionMeta || actionMeta.contains(publicLabel)) return;
    publicLabel.classList.add("enemy-public-switch-field");
    actionMeta.appendChild(publicLabel);
  }

  function applyCommonEnemyClasses() {
    const body = document.body;
    if (!body || !body.matches(".ar2e-enemies-page, .satasupe-enemies-page, .nechronica-enemies-page, .dx3-enemies-page")) return;

    movePublicSwitchToActionMeta();
    addAll(".editor-action-bar", "enemy-control-bar enemy-action-bar");
    addAll(".koma-action-row", "enemy-control-bar enemy-koma-bar");
    addAll(".action-bar-left, .action-bar-right", "enemy-action-group");
    addAll(".action-bar-meta", "enemy-meta-row");
    addAll(".action-meta-field", "enemy-meta-field");
    addAll(".action-btn, .small-square-btn, .list-side-btn", "enemy-action-btn");
    addAll(".data-block", "enemy-section");
    addAll(".table-wrap", "enemy-table-wrap");
    addAll(".enemy-list-card", "enemy-card");
    addAll(".enemy-list-row", "enemy-card-row");
    addAll(".enemy-list-icon, .enemy-list-icon-wrap", "enemy-icon");
    addAll(".enemy-view-card", "enemy-view-item-card");
    addAll(".enemy-view-tags", "enemy-tag-list");
    addAll(".enemy-view-tags span, .enemy-list-class-tag, .enemy-list-karma-tag, .enemy-list-time-tag", "enemy-meta-tag");
    addAll(".enemy-level-badge, .enemy-danger-badge, .enemy-malice-badge", "enemy-metric-badge");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyCommonEnemyClasses, { once: true });
  } else {
    applyCommonEnemyClasses();
  }

  let pending = false;
  function scheduleCommonClasses() {
    if (pending) return;
    pending = true;
    globalScope.setTimeout(() => {
      pending = false;
      applyCommonEnemyClasses();
    }, 0);
  }
  ["click", "input", "change"].forEach((eventName) => {
    document.addEventListener(eventName, scheduleCommonClasses, true);
  });
})(typeof window !== "undefined" ? window : globalThis);
