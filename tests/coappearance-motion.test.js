const { test } = require("node:test");
const assert = require("node:assert/strict");
const M = require("../js/coappearance-motion.js");

test("only distant idle universe motion uses a slower, gradual update cadence", () => {
  assert.equal(M.frameInterval(), 40);
  assert.equal(M.frameInterval({ universe: true, zoom: 1.25 }), 40);
  assert.equal(M.frameInterval({ universe: true, zoom: 1.8 }), 40);
  assert.equal(M.frameInterval({ universe: true, zoom: 1 }), 53);
  assert.equal(M.frameInterval({ universe: true, zoom: .8 }), 66);
  assert.equal(M.frameInterval({ universe: true, zoom: .5 }), 66);
  assert.equal(M.frameInterval({ zoom: .8 }), 40, "focused maps keep their idle cadence");
  assert.equal(M.frameInterval({ universe: true, zoom: .8, interactive: true }), 15);
  assert.equal(M.frameInterval({ interactive: true }), 15, "dragging and selection transitions stay smooth");
});

test("recentring starts at the clicked position and settles at its target with bounded sway", () => {
  const from = { x: 100, y: 350 }, to = { x: 340, y: 230 };
  assert.deepEqual(M.travel(from, to, 0, "corvo"), from);
  assert.deepEqual(M.travel(from, to, 1, "corvo"), to);
  let last = from;
  for (let i = 1; i <= 100; i++) {
    const point = M.travel(from, to, i / 100, "corvo");
    assert.ok(Math.hypot(point.x - last.x, point.y - last.y) < 15, "no discontinuous jump");
    assert.ok(point.x >= 75 && point.x <= 365 && point.y >= 205 && point.y <= 375);
    last = point;
  }
  assert.notDeepEqual(M.travel(from, to, .3, "corvo"), from);
});

test("selection moves to the centre, preserves nearby peers, and gives the former centre its own slot", () => {
  const bounds = { cx: 300, cy: 200, rx: 200, ry: 100 };
  const previous = new Map([["clicked", { x: 100, y: 200 }], ["old", { x: 300, y: 200 }], ["shared", { x: 300, y: 100 }]]);
  const result = M.layout("clicked", ["old", "new", "shared", "other"], bounds, previous, "old");
  assert.deepEqual(result.get("clicked"), { x: 300, y: 200 });
  assert.deepEqual(result.get("old"), { x: 500, y: 200 });
  assert.deepEqual(result.get("shared"), { x: 300, y: 100 });
  assert.equal(new Set([...result.values()].map(p => `${p.x},${p.y}`)).size, 5);
  assert.equal(M.layout("alone", [], bounds).size, 1);
});

test("lines settle straight, can flex during travel, and retain finite hit areas", () => {
  assert.equal(M.connection({ x: 0, y: 0 }, { x: 100, y: 0 }).d, "M 0 0 Q 50 0 100 0");
  assert.notEqual(M.connection({ x: 0, y: 0 }, { x: 100, y: 0 }, 20).d, "M 0 0 Q 50 0 100 0");
  for (const end of [{ x: 0, y: 100 }, { x: 0, y: 0 }]) {
    const line = M.connection({ x: 0, y: 0 }, end, 20);
    assert.ok(!/NaN|Infinity/.test(line.d + line.hit));
  }
});

test("floating motion is deterministic, slow, and bounded", () => {
  assert.deepEqual(M.drift("pc", 1000), M.drift("pc", 1000));
  const a = M.drift("pc", 1000), b = M.drift("pc", 1040);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < .2);
  assert.notDeepEqual(a, M.drift("pc", 3000));
  assert.ok(Math.abs(a.x) <= 7 && Math.abs(a.y) <= 5.6);
});

test("released characters glide slowly along a curved path and settle without a sharp rebound", () => {
  const offset = { x: 120, y: -70 }, velocity = { x: 200, y: 100 };
  assert.deepEqual(M.spring(offset, velocity, 0), offset);
  const first = M.spring(offset, velocity, .001);
  assert.ok(Math.hypot(first.x - offset.x, first.y - offset.y) < 1);
  assert.ok(M.spring(offset, { x: 0, y: 0 }, .25).x > 60, "release does not snap back within a quarter second");
  assert.ok(M.spring(offset, { x: 0, y: 0 }, 1.5).x < 0, "a slow swell crosses its resting position");
  const curved = M.spring(offset, { x: 0, y: 0 }, .8, "water");
  assert.ok(Math.abs(curved.x * offset.y - curved.y * offset.x) > 100, "returning motion is not confined to a straight line");
  const settled = M.spring(offset, velocity, 6);
  assert.ok(Math.hypot(settled.x, settled.y) < .1);
  for (const time of [0, .1, .5, 1.6]) assert.deepEqual(M.spring({ x: 0, y: 0 }, { x: 0, y: 0 }, time), { x: 0, y: 0 });
});

test("the wake reaches each follower after its delay with continuous interpolation", () => {
  const samples = [{ time: 100, x: 0, y: 0 }, { time: 200, x: 80, y: -40 }, { time: 300, x: 40, y: 20 }];
  assert.deepEqual(M.wakeAt(samples, 50), { x: 0, y: 0 });
  assert.deepEqual(M.wakeAt(samples, 150), { x: 40, y: -20 });
  assert.deepEqual(M.wakeAt(samples, 400), { x: 40, y: 20 });
});

test("nearby characters follow with a delay and return without frame-rate instability", () => {
  const empty = { x: 0, y: 0, vx: 0, vy: 0 }, target = { x: 14, y: -8 };
  const initial = M.follow(empty, target, .016);
  assert.ok(initial.x > 0 && initial.x < target.x);
  let fast = empty, slow = empty;
  for (let i = 0; i < 40; i++) fast = M.follow(fast, target, .016);
  for (let i = 0; i < 20; i++) slow = M.follow(slow, target, .032);
  assert.ok(Math.abs(fast.x - slow.x) < .0001 && Math.abs(fast.vy - slow.vy) < .0001);
  for (let i = 0; i < 180; i++) fast = M.follow(fast, { x: 0, y: 0 }, .016);
  assert.deepEqual(fast, empty);
});

test("stretched relationships pull more strongly while compressed portraits retain space", () => {
  const origin = { x: 0, y: 0 }, movement = { x: 150, y: 0 };
  const stretched = M.tension(origin, { x: -200, y: 0 }, movement);
  const relaxed = M.tension(origin, { x: 200, y: 0 }, movement);
  assert.ok(stretched.x > relaxed.x * 2);
  assert.ok(stretched.x > movement.x * .5 && stretched.x < movement.x);
  const compressed = M.tension(origin, { x: 200, y: 0 }, { x: 200, y: 0 }, { clearance: 80 });
  assert.ok(compressed.x > 80, "the neighbour is carried away from an overlapping drag");
  assert.deepEqual(M.tension(origin, { x: 200, y: 0 }, { x: 0, y: 0 }), { x: 0, y: 0 });
  for (const neighbour of [{ x: 0, y: 0 }, { x: -200, y: 100 }]) {
    const force = M.tension(origin, neighbour, { x: 1000, y: -800 }, { clearance: 80 });
    assert.ok(Number.isFinite(force.x + force.y));
    assert.ok(Math.hypot(force.x, force.y) <= Math.hypot(1000, 800) * .8 + .001);
  }
});

test("line labels avoid nearby appearance badges, names and other labels", () => {
  const a = { x: 400, y: 230 }, b = { x: 600, y: 110 };
  const obstacles = [{ x: 420, y: 180, width: 38, height: 28 }, { x: 530, y: 155, width: 140, height: 60 },
    { x: 370, y: 270, width: 70, height: 55 }, { x: 370, y: 115, width: 70, height: 30 }];
  const options = { width: 70, height: 30, obstacles, bounds: { width: 800, height: 550 } };
  const placement = M.placeLabel(a, b, options), rect = placement.rect;
  assert.equal(placement.offset, 0, "count stays on the connection instead of escaping sideways");
  assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 800 && rect.y + rect.height <= 550);
  for (const obstacle of obstacles) assert.ok(rect.x + rect.width <= obstacle.x || rect.x >= obstacle.x + obstacle.width
    || rect.y + rect.height <= obstacle.y || rect.y >= obstacle.y + obstacle.height);
  const moved = M.connection({ x: 405, y: 232 }, { x: 603, y: 114 }, 0, placement).label;
  assert.ok(Number.isFinite(moved.x + moved.y));
});

test("count labels stay on straight and flexed lines while their endpoints move", () => {
  for (const b of [{ x: 400, y: 50 }, { x: 650, y: 230 }, { x: 540, y: 410 }]) {
    const a = { x: 400, y: 230 }, placement = M.placeLabel(a, b, { width: 40, height: 24, obstacles: [], bounds: { width: 800, height: 550 } });
    for (const bend of [0, -25, 32]) {
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy), t = placement.t;
      const control = { x: (a.x + b.x) / 2 - dy / length * bend, y: (a.y + b.y) / 2 + dx / length * bend };
      const label = M.connection(a, b, bend, placement).label;
      assert.ok(Math.abs(label.x - ((1 - t) ** 2 * a.x + 2 * (1 - t) * t * control.x + t ** 2 * b.x)) < .001);
      assert.ok(Math.abs(label.y - ((1 - t) ** 2 * a.y + 2 * (1 - t) * t * control.y + t ** 2 * b.y)) < .001);
    }
  }
});

test("team enclosures contain every circular avatar with no rectangular name bounds", () => {
  const circles = [{ x: 60, y: 80, radius: 40 }, { x: 270, y: 170, radius: 28 }, { x: 200, y: 360, radius: 28 }];
  const shape = M.enclosure(circles);
  assert.match(shape.d, /^M .* Q .* Z$/);
  assert.ok(!/NaN|Infinity/.test(shape.d));
  for (const circle of circles) for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 20) {
    const point = { x: circle.x + Math.cos(angle) * circle.radius, y: circle.y + Math.sin(angle) * circle.radius };
    for (let i = 0; i < shape.hull.length; i++) {
      const a = shape.hull[i], b = shape.hull[(i + 1) % shape.hull.length];
      assert.ok((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) >= 0, "member circles stay inside the hull");
    }
  }
  assert.ok(shape.label.y < Math.min(...circles.map(circle => circle.y - circle.radius)));
  assert.equal(M.enclosure([]), null);
  assert.ok(M.enclosure([{ x: 10, y: 10, radius: 0 }]).d);
  assert.equal(M.enclosure([{ x: NaN, y: 0, radius: 0 }]), null);
  const round = M.enclosure([{ x: 0, y: 0, radius: 30 }]);
  assert.ok(round.hull.every(point => Math.abs(Math.hypot(point.x, point.y) - 42) < 1e-10));
});

test("enclosures follow live member movement, ignore source order and remain stable with repeated points", () => {
  const circles = [{ x: 20, y: 30, radius: 40 }, { x: 200, y: 130, radius: 28 }];
  const initial = M.enclosure(circles);
  assert.deepEqual(M.enclosure([...circles].reverse()), initial);
  assert.deepEqual(M.enclosure([...circles, circles[0]]), initial);
  const translated = M.enclosure(circles.map(circle => ({ ...circle, x: circle.x + 50, y: circle.y - 10 })));
  for (let i = 0; i < initial.hull.length; i++) {
    assert.ok(Math.abs(translated.hull[i].x - initial.hull[i].x - 50) < 1e-10);
    assert.ok(Math.abs(translated.hull[i].y - initial.hull[i].y + 10) < 1e-10);
  }
  assert.deepEqual(translated.label, { x: initial.label.x + 50, y: initial.label.y - 10 });
  assert.notEqual(M.enclosure([circles[0], { ...circles[1], y: 320 }]).d, initial.d);
});

test("relationship map capacity follows available space and badge type", () => {
  for (const [w,h,pl,n] of [[390,360,true,6],[800,420,false,10],[1560,556,false,16],[1560,556,true,24],[1560,360,true,16]]) {
    const bounds = M.mapBounds(w,h,pl,99);
    assert.equal(bounds.limit,n);
    const slots = [...M.layout("center", Array.from({length:n}, (_,i)=>String(i)), bounds).values()].slice(1);
    for (const [i,p] of slots.entries()) {
      assert.ok(p.x >= 40 && p.x <= w-40 && p.y >= 40 && p.y <= h-40);
      for (const q of slots.slice(i+1)) assert.ok(Math.hypot(p.x-q.x,p.y-q.y) > 50);
    }
  }
});
test("wide maps keep adjacent labels apart for odd and even peer counts", () => {
  for (const players of [false, true]) {
    const bounds = M.mapBounds(1536, 528, players, 30);
    for (let n = 9; n <= bounds.limit; n++) {
      const ids = Array.from({ length: n }, (_, i) => String(i));
      const positions = M.layout("center", ids, bounds);
      for (const [i, id] of ids.entries()) {
        const p = positions.get(id), q = positions.get(ids[(i + 1) % n]);
        assert.ok(Math.abs(p.x - q.x) >= 110 || Math.abs(p.y - q.y) >= (players ? 62 : 132), "peer count " + n);
      }
    }
  }
});

test("square maps stagger peers, keeping the two odd-count endpoints outside", () => {
  for (const n of [8, 9, 10]) {
    const b = M.mapBounds(680, 560, true, n);
    const ids = Array.from({length:n}, (_, i) => "p" + i);
    const points = M.layout("center", ids, b);
    ids.forEach((id, i) => {
      const p = points.get(id);
      const radius = Math.hypot((p.x - b.cx) / b.rx, (p.y - b.cy) / b.ry);
      assert.ok(Math.abs(radius - (i % 2 ? .71 : 1)) < .001);
    });
  }
  assert.equal(M.mapBounds(1561, 560, true, 24).innerScale, 1);
  assert.equal(M.mapBounds(310, 490, true, 24).innerScale, 1);
});
