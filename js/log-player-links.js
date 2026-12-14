(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TakuLogPlayerLinks = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function safeLogUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch (_) { return ""; }
  }
  function playerUrl(logUrl, moduleUrl) {
    const log = safeLogUrl(logUrl);
    if (!log) return "";
    const target = new URL("../log_player", moduleUrl);
    if (["localhost", "127.0.0.1", "[::1]"].includes(target.hostname)) target.pathname += ".html";
    target.searchParams.set("log", log);
    return target.href;
  }
  function initialSource(search) {
    const params = new URLSearchParams(search), scene = params.get("scene");
    if (scene) return { type: "scene", id: scene };
    const url = safeLogUrl(params.get("log"));
    return url ? { type: "archive", url } : null;
  }
  return { safeLogUrl, playerUrl, initialSource };
});
