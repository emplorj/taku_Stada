(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./coappearance-model.js"));
  else root.TakuCoappearanceData = factory(root.TakuCoappearance);
})(typeof globalThis !== "undefined" ? globalThis : this, function (Model) {
  const PUBLIC_SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQhgIEZ9Z_LX8WIuXqb-95vBhYp5-lorvN7EByIaX9krIk1pHUC-253fRW3kFcLeB2nF4MIuvSnOT_H/";
  const SOURCES = [
    PUBLIC_SHEET + "pub?gid=1980715564&single=true&output=csv",
    PUBLIC_SHEET + "pub?gid=1284576728&single=true&output=csv",
    PUBLIC_SHEET + "pubhtml/sheet?headers=false&gid=620166307",
    PUBLIC_SHEET + "pub?gid=787481733&single=true&output=csv",
  ];
  const htmlResponse = text => /^\s*</.test(text);
  async function loadCoappearances(fetcher = fetch, { catalogCsv = "" } = {}) {
    const texts = await Promise.all(SOURCES.map(async (url, index) => {
      if (index === 0) {
        const existing = catalogCsv || (typeof window !== "undefined" && window.takuFeaturedCatalogCsv);
        if (existing) {
          const csv = await Promise.resolve(existing).catch(() => "");
          if (csv && !htmlResponse(csv)) return csv;
        }
      }
      try {
        const response = await fetcher(url, { signal: AbortSignal.timeout(index >= 2 ? 5000 : 15000) });
        if (!response.ok) throw new Error("Coappearance source HTTP " + response.status);
        const text = await response.text();
        if (index !== 2 && htmlResponse(text)) throw new Error("Expected public CSV data");
        return text;
      } catch (error) {
        if (index >= 2) return "";
        throw error;
      }
    }));
    const characters = Model.catalogFromRows(Model.parseCsv(texts[0]));
    const sessions = Model.sessionsFromRows(Model.parseCsv(texts[1]));
    const archive = Model.archiveFromHtml(texts[2]);
    if (!characters.length || !sessions.length) throw new Error("Invalid coappearance source data");
    const data = Model.buildDataset(characters, sessions, archive);
    try {
      data.roster = Model.rosterFromRows(Model.parseCsv(texts[3]));
      if (!data.roster.length) throw new Error("Empty roster");
    } catch (_) { delete data.roster; data.diagnostics.rosterUnavailable = true; }
    data.diagnostics.logLinksUnavailable = !archive.size;
    return { ...data, generatedAt: new Date().toISOString() };
  }
  async function readApiResponse(response) {
    const text = await response.text();
    // Static preview servers may return their HTML index or 404 page for /api/.
    if (htmlResponse(text) || response.status === 404 || response.status === 405) return null;
    let data;
    try { data = JSON.parse(text); }
    catch (_) { throw new Error("共演データの応答形式を確認できませんでした。再読み込みしてください。"); }
    if (!response.ok) throw new Error(data?.message || "共演データを取得できませんでした。少し待ってからお試しください。");
    if (data?.version !== 1 || !Array.isArray(data.characters) || !Array.isArray(data.sessions)) throw new Error("共演データの形式を確認できませんでした。");
    return data;
  }
  async function browserData({ fetcher = fetch, apiUrl = "api/coappearances?v=2", catalogCsv = "" } = {}) {
    let response;
    try { response = await fetcher(apiUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(18000) }); }
    catch (_) { /* An unavailable API can still use the fixed public sources. */ }
    if (response) {
      const data = await readApiResponse(response);
      if (data) return data;
    }
    try { return await loadCoappearances(fetcher, { catalogCsv }); }
    catch (_) { throw new Error("公開データを読み込めませんでした。少し待ってから再読み込みしてください。"); }
  }
  function createBrowserLoader(load = browserData) {
    let request;
    return options => {
      if (!request) request = Promise.resolve().then(() => load(options)).catch(error => { request = null; throw error; });
      return request;
    };
  }
  const sharedBrowserData = createBrowserLoader();
  return { SOURCES, loadCoappearances, readApiResponse, browserData, createBrowserLoader, sharedBrowserData };
});
