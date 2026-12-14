const { loadCoappearances } = require("../lib/coappearances.js");
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!["GET", "HEAD"].includes(req.method)) {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD");
    return res.end();
  }
  try {
    const payload = await loadCoappearances();
    res.statusCode = 200;
    if (!payload.diagnostics.logLinksUnavailable && !payload.diagnostics.rosterUnavailable) res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
    return res.end(req.method === "HEAD" ? undefined : JSON.stringify(payload));
  } catch (error) {
    console.error("Coappearance load failed:", error.message);
    res.statusCode = 502;
    return res.end(req.method === "HEAD" ? undefined : JSON.stringify({ message: "共演データを取得できませんでした。少し待ってからお試しください。" }));
  }
};
