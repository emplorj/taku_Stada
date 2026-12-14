(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TakuUniverseLayout = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function layout(characters, order = new Map(), random = Math.random) {
    // Assign each ID a random rank once per visit; never reroll while exploring.
    for (const character of characters) if (!order.has(character.id)) order.set(character.id, random());
    const items = characters[0]?.kind === "player" ? [...characters]
      : [...characters].sort((a, b) => order.get(a.id) - order.get(b.id) || a.id.localeCompare(b.id));
    const players = items[0]?.kind === "player", spacing = players ? 100 : 80, rowHeight = players ? 56 : 70;
    const columns = Math.max(1, Math.ceil(Math.sqrt(items.length * 1.2))), rows = Math.ceil(items.length / columns);
    return { items, columns, rows, spacing, rowHeight, width: columns * spacing, height: rows * rowHeight };
  }
  function constrain(camera, field) {
    const wrap = (value, period) => period ? ((value + period / 2) % period + period) % period - period / 2 : 0;
    return { zoom: Math.max(.8, Math.min(1.8, camera.zoom)),
      x: wrap(camera.x, field.width), y: wrap(camera.y, field.height) };
  }
  function visible(field, camera, bounds) {
    const { spacing, rowHeight } = field;
    const { width, height } = bounds, { zoom, x, y } = camera;
    if (!field.items.length) return [];
    if (field.items.length === 1) return [{ id: field.items[0].id, x: width / 2, y: height / 2, radius: 34 * zoom, distance: 0 }];
    const mod = (value, period) => (value % period + period) % period;
    // Keep partially visible portraits/badges, including their floating motion.
    const padding = Math.max(46, Math.ceil(34 * zoom + 8));
    const halfWidth = (width / 2 + padding) / zoom, halfHeight = (height / 2 + padding) / zoom;
    const firstRow = Math.floor((y - halfHeight) / rowHeight + (field.rows - 1) / 2);
    const lastRow = Math.ceil((y + halfHeight) / rowHeight + (field.rows - 1) / 2);
    const points = new Map();
    for (let row = firstRow; row <= lastRow; row++) {
      const logicalRow = mod(row, field.rows), offset = logicalRow % 2 * .5;
      const firstCol = Math.floor((x - halfWidth) / spacing + (field.columns - 1) / 2 - offset);
      const lastCol = Math.ceil((x + halfWidth) / spacing + (field.columns - 1) / 2 - offset);
      for (let col = firstCol; col <= lastCol; col++) {
        const character = field.items[logicalRow * field.columns + mod(col, field.columns)];
        if (!character) continue;
        const px = ((col - (field.columns - 1) / 2 + offset) * spacing - x) * zoom + width / 2;
        const py = ((row - (field.rows - 1) / 2) * rowHeight - y) * zoom + height / 2;
        if (px < -padding || px > width + padding || py < -padding || py > height + padding) continue;
        const distance = Math.hypot((px - width / 2) / (width / 2), (py - height / 2) / (height / 2));
        const radius = 34 * zoom * Math.max(.58, 1 - distance * .23);
        // Use the nearest copy when a whole small catalog fits in the viewport.
        // Each character keeps one DOM node and one portrait request.
        if (!points.has(character.id) || points.get(character.id).distance > distance) points.set(character.id, { id: character.id, x: px, y: py, radius, distance });
      }
    }
    // The grid scan is bounded by the viewport, rather than a fixed nearest-N cap.
    return [...points.values()].sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
  }
  return { layout, constrain, visible };
});
