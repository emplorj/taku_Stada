const { test } = require("node:test");
const assert = require("node:assert/strict");
const U = require("../js/coappearance-universe-layout.js");
const characters = Array.from({ length: 1115 }, (_, index) => ({ id: "pc:" + index }));
const viewportLimit = (field, camera, bounds) => (Math.ceil(bounds.width / (field.spacing * camera.zoom)) + 4)
  * (Math.ceil(bounds.height / (field.rowHeight * camera.zoom)) + 4);

test("all characters retain unique slots for the visit without mounting the whole catalog", () => {
  const order = new Map(), field = U.layout(characters, order);
  assert.equal(field.items.length, 1115);
  assert.equal(new Set(field.items.map(item => item.id)).size, 1115);
  assert.deepEqual(U.layout([...characters].reverse(), order), field);
  const visible = U.visible(field, { x: 0, y: 0, zoom: 1 }, { width: 900, height: 520 });
  assert.ok(visible.length > 20 && visible.length < characters.length);
  assert.ok(visible.every(point => point.radius > 0 && Number.isFinite(point.x + point.y)));
});

test("new visits can have different layouts, while filtering and returning keep the original order", () => {
  const rng = initial => { let state = initial; return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; }; };
  const order = new Map(), before = JSON.stringify(characters);
  const first = U.layout(characters, order, rng(17));
  const second = U.layout(characters, new Map(), rng(39));
  assert.notDeepEqual(first.items.map(c => c.id), second.items.map(c => c.id));
  const subset = characters.slice(10, 40), subsetIds = new Set(subset.map(c => c.id));
  const neverReroll = () => { throw new Error("Existing IDs must retain their original random rank"); };
  assert.deepEqual(U.layout(subset, order, neverReroll).items, first.items.filter(c => subsetIds.has(c.id)));
  assert.deepEqual(U.layout(characters, order, neverReroll), first);
  assert.equal(JSON.stringify(characters), before);
});
test("panning reaches different characters and every slot can be brought into view", () => {
  const field = U.layout(characters), size = { width: 390, height: 360 };
  const first = U.visible(field, { x: 0, y: 0, zoom: 1 }, size).map(point => point.id);
  const next = U.visible(field, { x: 700, y: 700, zoom: 1 }, size).map(point => point.id);
  assert.ok(next.some(id => !first.includes(id)));
  const reached = new Set();
  for (let y = -field.height / 2; y <= field.height / 2 + 200; y += 200) {
    for (let x = -field.width / 2; x <= field.width / 2 + 200; x += 200) {
      U.visible(field, { x, y, zoom: 1 }, size).forEach(point => reached.add(point.id));
    }
  }
  assert.equal(reached.size, characters.length);
});
test("zoom and camera limits keep draw work bounded at narrow and wide sizes", () => {
  const field = U.layout(characters);
  for (const zoom of [.1, .8, 1, 1.8, 10]) {
    const camera = U.constrain({ x: 1e5, y: -1e5, zoom }, field);
    assert.ok(camera.zoom >= .8 && camera.zoom <= 1.8);
    assert.ok(Math.abs(camera.x) <= field.width / 2 && Math.abs(camera.y) <= field.height / 2);
    for (const size of [{ width: 305, height: 360 }, { width: 1800, height: 560 }]) {
      assert.ok(U.visible(field, camera, size).length <= viewportLimit(field, camera, size));
    }
  }
});
test("empty and single-character filters have valid layouts", () => {
  const size = { width: 400, height: 360 }, camera = { x: 0, y: 0, zoom: 1 };
  assert.deepEqual(U.visible(U.layout([]), camera, size), []);
  assert.equal(U.visible(U.layout([{ id: "only" }]), camera, size)[0].id, "only");
});

test("PL name badges retain room at minimum zoom and all PLs remain reachable by panning", () => {
  const players = Array.from({ length: 103 }, (_, index) => ({ id: "pl:" + index, kind: "player" }));
  const field = U.layout(players), bounds = { width: 305, height: 360 }, reached = new Set();
  assert.deepEqual(field.items.map(p => p.id), players.map(p => p.id), "PL sorting follows the chosen name/count order");
  assert.deepEqual(U.layout([...players].reverse()).items.map(p => p.id), [...players].reverse().map(p => p.id));
  for (let y = -field.height / 2; y <= field.height / 2 + 160; y += 160) {
    for (let x = -field.width / 2; x <= field.width / 2 + 160; x += 160) {
      const points = U.visible(field, { x, y, zoom: .8 }, bounds);
      points.forEach(point => reached.add(point.id));
      // Tighter PL spacing still leaves room for two-line 78 x 37 name badges.
      points.forEach((a, i) => points.slice(i + 1).forEach(b => {
        assert.ok(Math.abs(a.x - b.x) >= 78 || Math.abs(a.y - b.y) >= 37);
      }));
    }
  }
  assert.equal(reached.size, players.length);
});

test("PC and PL universes wrap in all directions without changing the visit's arrangement", () => {
  const catalogs = [characters, Array.from({ length: 103 }, (_, i) => ({ id: "pl:" + i, kind: "player" }))];
  const size = { width: 390, height: 360 };
  const snapshot = points => points.map(p => [p.id, Math.round(p.x * 1000), Math.round(p.y * 1000)]);
  for (const catalog of catalogs) {
    const field = U.layout(catalog), original = JSON.stringify(field.items), start = { x: 37, y: -21, zoom: 1.25 };
    const expected = snapshot(U.visible(field, U.constrain(start, field), size));
    for (const [dx, dy] of [[field.width, 0], [-field.width * 3, 0], [0, field.height], [0, -field.height * 4], [field.width * 9, field.height * 8]]) {
      const camera = U.constrain({ ...start, x: start.x + dx, y: start.y + dy }, field);
      assert.deepEqual(snapshot(U.visible(field, camera, size)), expected);
    }
    assert.equal(JSON.stringify(field.items), original);
  }
});

test("crossing a wrap boundary moves visible nodes smoothly instead of jumping to another layout", () => {
  for (const catalog of [characters, Array.from({ length: 103 }, (_, i) => ({ id: "pl:" + i, kind: "player" }))]) {
    const field = U.layout(catalog), size = { width: 390, height: 360 };
    for (const axis of ["x", "y"]) {
      const period = axis === "x" ? field.width : field.height;
      const before = U.visible(field, U.constrain({ x: 0, y: 0, zoom: 1, [axis]: period / 2 - .1 }, field), size);
      const after = new Map(U.visible(field, U.constrain({ x: 0, y: 0, zoom: 1, [axis]: period / 2 + .1 }, field), size).map(p => [p.id, p]));
      let compared = 0;
      for (const point of before) if (after.has(point.id)) {
        assert.ok(Math.abs(after.get(point.id)[axis] - point[axis] + .2) < .001);
        compared++;
      }
      assert.ok(compared > 5);
    }
  }
});

test("small looping catalogs keep one node per identity and draw work remains bounded", () => {
  for (const count of [0, 1, 5, 103, 1115]) {
    const field = U.layout(characters.slice(0, count));
    const camera = U.constrain({ x: 1e8, y: -1e8, zoom: .8 }, field);
    const points = U.visible(field, camera, { width: 1800, height: 560 });
    assert.equal(new Set(points.map(p => p.id)).size, points.length);
    assert.ok(points.length <= Math.min(viewportLimit(field, camera, { width: 1800, height: 560 }), count));
    assert.ok(points.every(p => Number.isFinite(p.x + p.y + p.radius)));
  }
});

test("zoomed-out wide views keep every on-screen character, including the outer rows and corners", () => {
  const field = U.layout(characters);
  for (const bounds of [{ width: 1540, height: 550 }, { width: 2400, height: 560 }]) {
    for (const center of [{ x: 0, y: 0 }, { x: field.width / 2 - 3, y: -field.height / 2 + 5 }]) {
      const camera = U.constrain({ ...center, zoom: .8 }, field), points = U.visible(field, camera, bounds);
      const shown = new Set(points.map(point => point.id));
      let expected = 0;
      field.items.forEach((character, index) => {
        const row = Math.floor(index / field.columns), col = index % field.columns;
        const x = (col - (field.columns - 1) / 2 + row % 2 * .5) * field.spacing - camera.x;
        const y = (row - (field.rows - 1) / 2) * field.rowHeight - camera.y;
        const px = (x - Math.round(x / field.width) * field.width) * camera.zoom + bounds.width / 2;
        const py = (y - Math.round(y / field.height) * field.height) * camera.zoom + bounds.height / 2;
        if (px >= 0 && px <= bounds.width && py >= 0 && py <= bounds.height) {
          assert.ok(shown.has(character.id), `on-screen character ${character.id} must not be dropped`);
          expected++;
        }
      });
      assert.ok(expected > 100);
      assert.ok(points.length <= viewportLimit(field, camera, bounds));
    }
  }
});

test("a portrait partly inside the viewport is retained at larger zoom", () => {
  const field = U.layout(characters), bounds = { width: 900, height: 520 }, zoom = 1.8;
  const row = Math.floor(field.rows / 2), col = Math.floor(field.columns / 2);
  const id = field.items[row * field.columns + col].id;
  const baseX = (col - (field.columns - 1) / 2 + row % 2 * .5) * field.spacing;
  const camera = U.constrain({ x: baseX + (bounds.width / 2 + 44) / zoom, y: 0, zoom }, field);
  const point = U.visible(field, camera, bounds).find(point => point.id === id);
  assert.ok(point, "an icon whose centre is just outside the frame still has visible pixels");
  assert.ok(point.x < 0 && point.x + point.radius > 0);
});
