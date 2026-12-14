(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TakuCoappearanceLabels = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const segmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });
  const letters = text => [...segmenter.segment(String(text).trim())].map(part => part.segment);
  function displayName(character) {
    // Grouped alias contains search terms for every variant, not a display label.
    const source = character.variants?.[0] || character;
    return String(source.alias || "").trim() || String(source.name || character.name || "").trim();
  }
  function shorten(text, limit) {
    const chars = letters(text);
    return chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : chars.join("");
  }
  function avatarLines(text) {
    const width = /^[\x20-\x7e]+$/.test(text) ? 7 : 4;
    const chars = letters(shorten(text, width * 2));
    if (chars.length <= width) return [chars.join("")];
    const split = Math.ceil(chars.length / 2);
    return [chars.slice(0, split).join(""), chars.slice(split).join("")];
  }
  return { displayName, shorten, avatarLines };
});
