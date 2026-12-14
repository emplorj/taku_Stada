(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TakuCoappearanceMotion = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (a, b, t) => a + (b - a) * t;
  function frameInterval({ universe = false, zoom = 1.25, interactive = false } = {}) {
    if (interactive) return 15;
    // Only idle universe drift slows down as the camera pulls back.
    return universe ? mix(40, 66, clamp((1.2 - zoom) / .4)) : 40;
  }
  function seed(id) {
    let value = 0;
    for (const char of String(id)) value = (value * 31 + char.codePointAt(0)) >>> 0;
    return value;
  }
  function drift(id, time, center) {
    const value = seed(id), phase = value % 628 / 100, variation = value % 31 / 30, amplitude = center ? 2.5 : 7;
    return { x: (Math.sin(time / (3500 + variation * 1200) + phase) * .7 + Math.sin(time / 8100 + phase * .43) * .3) * amplitude,
      y: (Math.cos(time / (4600 + variation * 1000) + phase * .8) * .65 + Math.sin(time / 6400 + phase) * .35) * amplitude * .8 };
  }
  function travel(from, to, progress, id) {
    const t = clamp(progress), u = t - 1;
    const ease = t === 0 ? 0 : t === 1 ? 1 : 1 + 1.65 * u ** 3 + .65 * u ** 2;
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1;
    const wave = Math.sin(t * Math.PI * 2) * (1 - t) * Math.min(22, length * .09) * (seed(id) % 2 ? 1 : -1);
    return { x: mix(from.x, to.x, ease) - dy / length * wave, y: mix(from.y, to.y, ease) + dx / length * wave };
  }
  function mapBounds(width, height, players, count) {
    const capacity = players
      ? Math.min(24, Math.floor(width / 64), Math.floor(height / 22))
      : Math.min(16, Math.floor(width / 76), Math.floor(height / 32));
    const limit = width < 520 ? 6 : Math.max(8, capacity - capacity % 2);
    const visible = Math.min(count, limit);
    const dense = visible > 8;
    const stagger = width / height <= 1.8 && height >= 460 && visible >= 8;
    return {
      limit, innerScale: stagger ? (players ? .71 : .83) : 1,
      cx: width / 2, cy: height * (players ? .48 : .43),
      rx: players && dense && width >= 1100 ? Math.min(width / 2 - 86, height * 1.45) : width >= 600
        ? Math.min(width * .415, width / 2 - 88, height * 1.45) : width * .35,
      ry: players ? height / 2 - 65 : dense ? height * .43 - 52 : height * .31,
    };
  }

  function layout(centerId, peerIds, { cx, cy, rx, ry, innerScale = 1 }, previous = new Map(), oldCenter = "") {
    const positions = new Map([[centerId, { x: cx, y: cy }]]);
    const slots = peerIds.map((_, index) => {
      // Spread crowded side slots vertically on wide ellipses.
      const offset = peerIds.length > 8 && peerIds.length % 4 === 0 ? .5 : 0;
      const base = -Math.PI / 2 + Math.PI * 2 * (index + offset) / peerIds.length;
      // Blend toward equal horizontal spacing along each half of the ellipse.
      const linearX = 1 - 2 * Math.acos(Math.cos(base)) / Math.PI;
      const blend = peerIds.length <= 8 ? 0 : peerIds.length > 16 ? .96 : .7;
      const x = mix(Math.cos(base), linearX, blend);
      const y = Math.sign(Math.sin(base)) * Math.sqrt(Math.max(0, 1 - x * x));
      // For odd counts the two adjacent end slots both stay on the outer ring.
      const scale = index % 2 ? innerScale : 1;
      return { x: cx + x * rx * scale, y: cy + y * ry * scale };
    });
    const remaining = new Set(peerIds), free = new Set(slots.keys());
    const origin = previous.get(centerId);
    function assign(id, wanted) {
      let best = -1, distance = Infinity;
      for (const index of free) {
        const value = Math.hypot(slots[index].x - wanted.x, slots[index].y - wanted.y);
        if (value < distance) { best = index; distance = value; }
      }
      if (best < 0) return;
      positions.set(id, slots[best]); free.delete(best); remaining.delete(id);
    }
    if (origin && remaining.has(oldCenter)) assign(oldCenter, { x: cx * 2 - origin.x, y: cy * 2 - origin.y });
    for (const id of peerIds) if (remaining.has(id) && previous.has(id)) assign(id, previous.get(id));
    for (const id of remaining) assign(id, slots[free.values().next().value]);
    return positions;
  }
  function spring(offset, velocity, seconds, id = "") {
    const time = Math.max(0, seconds), variation = seed(id) % 29 / 28;
    function axis(key, frequency, damping) {
      if (!offset[key] && !velocity[key]) return 0;
      return Math.exp(-damping * time) * (offset[key] * Math.cos(frequency * time)
        + (velocity[key] + damping * offset[key]) / frequency * Math.sin(frequency * time));
    }
    const damping = 1.6 + variation * .2;
    // Independent slow axes and a small sideways eddy avoid a taut, straight rebound.
    const eddy = (1 - Math.exp(-2 * time)) * Math.exp(-1.6 * time) * Math.sin(time * 1.5) * .12 * (seed(id) % 2 ? 1 : -1);
    return { x: axis("x", 2.1 + variation * .25, damping) - offset.y * eddy,
      y: axis("y", 1.7 + variation * .2, damping * .88) + offset.x * eddy };
  }
  function follow(state, target, seconds, id = "") {
    const variation = seed(id) % 23 / 22;
    const time = Math.max(0, Math.min(.05, seconds)), damping = 3.4 + variation * .8, frequency = 3.5 + variation * .7;
    const decay = Math.exp(-damping * time), sine = Math.sin(frequency * time), cosine = Math.cos(frequency * time);
    function axis(position, velocity, destination) {
      const a = position - destination, b = (velocity + damping * a) / frequency;
      const value = a * cosine + b * sine;
      return [destination + decay * value, decay * (-damping * value + frequency * (-a * sine + b * cosine))];
    }
    const [x, vx] = axis(state.x, state.vx, target.x), [y, vy] = axis(state.y, state.vy, target.y);
    return Math.hypot(x, y) < .04 && Math.hypot(vx, vy) < .15 && Math.hypot(target.x, target.y) < .04
      ? { x: 0, y: 0, vx: 0, vy: 0 } : { x, y, vx, vy };
  }
  function wakeAt(samples, time) {
    if (!samples?.length || time < samples[0].time) return { x: 0, y: 0 };
    for (let index = samples.length - 1; index > 0; index--) {
      const before = samples[index - 1], after = samples[index];
      if (time < before.time) continue;
      const t = clamp((time - before.time) / Math.max(1, after.time - before.time));
      return { x: mix(before.x, after.x, t), y: mix(before.y, after.y, t) };
    }
    return { x: samples[0].x, y: samples[0].y };
  }
  function tension(origin, neighbour, displacement, { weight = .24, stiffness = .5, clearance = 0 } = {}) {
    const moved = Math.hypot(displacement.x, displacement.y);
    if (!moved) return { x: 0, y: 0 };
    const baseX = origin.x - neighbour.x, baseY = origin.y - neighbour.y, rest = Math.hypot(baseX, baseY);
    const dx = baseX + displacement.x, dy = baseY + displacement.y, length = Math.hypot(dx, dy);
    const nx = length > .001 ? dx / length : baseX / (rest || 1);
    const ny = length > .001 ? dy / length : baseY / (rest || 1);
    // Stretch adds a directional pull; compression leaves room between portraits.
    const force = Math.max(0, length - rest) * stiffness - Math.max(0, clearance - length) * .9;
    let x = displacement.x * weight + nx * force, y = displacement.y * weight + ny * force;
    const magnitude = Math.hypot(x, y), limit = moved * .8;
    if (magnitude > limit) { x *= limit / magnitude; y *= limit / magnitude; }
    return { x, y };
  }
  function connection(a, b, bend = 0, placement) {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length, ny = dx / length;
    // Keep labels away from names below upper portraits and the centre portrait.
    const t = placement?.t ?? (dy < -Math.abs(dx) * .3 ? .38 : dy > Math.abs(dx) * 1.6 ? .72 : .6);
    const curve = 2 * t * (1 - t);
    const offset = placement?.offset || 0;
    return {
      d: `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2 + nx * bend} ${(a.y + b.y) / 2 + ny * bend} ${b.x} ${b.y}`,
      hit: `${a.x + nx * 22},${a.y + ny * 22} ${b.x + nx * 22},${b.y + ny * 22} ${b.x - nx * 22},${b.y - ny * 22} ${a.x - nx * 22},${a.y - ny * 22}`,
      label: { x: mix(a.x, b.x, t) + nx * (bend * curve + offset), y: mix(a.y, b.y, t) + ny * (bend * curve + offset) },
    };
  }
  function placeLabel(a, b, { width, height, obstacles, bounds }) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const preferred = dy < -Math.abs(dx) * .3 ? .38 : dy > Math.abs(dx) * 1.6 ? .72 : .6;
    let best, bestScore = Infinity;
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
      * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
    // Search along the connection only: a sideways escape detached the count from its line.
    const candidates = [...new Set([preferred, ...Array.from({ length: 36 }, (_, index) => .16 + index * .02)])];
    for (const t of candidates) {
      const placement = { t, offset: 0 }, point = connection(a, b, 0, placement).label;
      const rect = { x: point.x - width / 2, y: point.y - height / 2, width, height };
      const collisions = obstacles.reduce((sum, obstacle) => sum + overlap(rect, obstacle), 0);
      const outside = Math.max(0, 4 - rect.x) + Math.max(0, rect.x + width + 4 - bounds.width)
        + Math.max(0, 4 - rect.y) + Math.max(0, rect.y + height + 4 - bounds.height);
      const score = collisions * 1000 + outside * 1000 + Math.abs(t - preferred) * 100;
      if (score < bestScore) { best = { ...placement, rect }; bestScore = score; }
    }
    return best;
  }
  // Circular avatar footprints keep labels from producing rectangular corners.
  function enclosure(circles, { padding = 12, rounding = 24 } = {}) {
    const points = circles.filter(circle => Number.isFinite(circle.x + circle.y + circle.radius) && circle.radius >= 0)
      .flatMap(circle => Array.from({ length: 24 }, (_, index) => {
        const angle = index * Math.PI / 12, radius = circle.radius + padding;
        return { x: circle.x + Math.cos(angle) * radius, y: circle.y + Math.sin(angle) * radius };
      }))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    if (points.length < 3) return null;
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    function half(source) {
      const result = [];
      for (const point of source) {
        while (result.length > 1 && cross(result.at(-2), result.at(-1), point) <= 0) result.pop();
        result.push(point);
      }
      return result.slice(0, -1);
    }
    const hull = [...half(points), ...half([...points].reverse())];
    if (hull.length < 3) return null;
    const corners = hull.map((point, i) => {
      const previous = hull[(i + hull.length - 1) % hull.length], next = hull[(i + 1) % hull.length];
      const before = Math.hypot(point.x - previous.x, point.y - previous.y), after = Math.hypot(point.x - next.x, point.y - next.y);
      const radius = Math.min(rounding, before * .3, after * .3);
      const toward = (other, distance) => ({ x: point.x + (other.x - point.x) * radius / distance, y: point.y + (other.y - point.y) * radius / distance });
      return { point, entry: toward(previous, before), exit: toward(next, after) };
    });
    const d = corners.map(({ point, entry, exit }, i) => `${i ? "L" : "M"} ${entry.x} ${entry.y} Q ${point.x} ${point.y} ${exit.x} ${exit.y}`).join(" ") + " Z";
    const top = Math.min(...hull.map(point => point.y));
    const topPoints = hull.filter(point => point.y === top);
    return { d, hull, label: { x: (Math.min(...topPoints.map(point => point.x)) + Math.max(...topPoints.map(point => point.x))) / 2, y: top } };
  }
  return { clamp, mix, frameInterval, seed, drift, travel, mapBounds, layout, connection, spring, follow, wakeAt, tension, placeLabel, enclosure };
});
