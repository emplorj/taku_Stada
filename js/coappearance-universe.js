import "./coappearance-universe-layout.js";
const Layout = globalThis.TakuUniverseLayout;

export function createUniverse(host, { isActive, reducedMotion, onFrame }) {
  let field, key = "", camera = { x: 0, y: 0, zoom: 1.25 }, bounds;
  let frame = 0, inertia = 0, drag, pinch, suppressNextClick = false;
  const pointers = new Map();
  const order = new Map(), cameras = new Map();
  function draw() {
    frame = 0;
    if (!isActive() || !field) return;
    camera = Layout.constrain(camera, field);
    onFrame(Layout.visible(field, camera, bounds), bounds, camera.zoom);
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
  function stop() { cancelAnimationFrame(inertia); inertia = 0; }
  function pan(dx, dy) { camera.x -= dx / camera.zoom; camera.y -= dy / camera.zoom; schedule(); }
  function zoom(factor, anchor) {
    stop();
    const previousZoom = camera.zoom;
    camera = Layout.constrain({ ...camera, zoom: camera.zoom * factor }, field);
    if (anchor) {
      camera.x += (anchor.x - bounds.width / 2) * (1 / previousZoom - 1 / camera.zoom);
      camera.y += (anchor.y - bounds.height / 2) * (1 / previousZoom - 1 / camera.zoom);
    }
    schedule();
  }
  function coordinates(event) {
    const rect = host.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  host.addEventListener("pointerdown", event => {
    if (!isActive() || (event.pointerType === "mouse" && event.button !== 0)) return;
    stop(); const point = coordinates(event); pointers.set(event.pointerId, point);
    suppressNextClick = false;
    if (pointers.size === 1) drag = { ...point, startX: point.x, startY: point.y, time: performance.now(), vx: 0, vy: 0, moved: false };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag) drag.moved = true;
    }
  });
  host.addEventListener("pointermove", event => {
    if (!isActive() || !pointers.has(event.pointerId)) return;
    const point = coordinates(event); pointers.set(event.pointerId, point);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) zoom(distance / pinch);
      pinch = distance; suppressNextClick = true; return;
    }
    if (!drag) return;
    if (!drag.moved && Math.hypot(point.x - drag.startX, point.y - drag.startY) < 6) return;
    drag.moved = true; host.setPointerCapture(event.pointerId); host.classList.add("co-is-dragging");
    suppressNextClick = true;
    const now = performance.now(), elapsed = Math.max(12, now - drag.time);
    const dx = point.x - drag.x, dy = point.y - drag.y;
    drag.vx = dx / elapsed; drag.vy = dy / elapsed;
    Object.assign(drag, point, { time: now }); pan(dx, dy);
  });
  function end(event) {
    pointers.delete(event.pointerId); pinch = null;
    if (!drag) return;
    if (pointers.size) {
      const point = pointers.values().next().value;
      drag = { ...point, startX: point.x, startY: point.y, time: performance.now(), vx: 0, vy: 0, moved: true }; return;
    }
    const gesture = drag; drag = null; host.classList.remove("co-is-dragging");
    if (!gesture.moved) return;
    suppressNextClick = true;
    if (event.type === "pointercancel" || reducedMotion.matches || performance.now() - gesture.time > 100) return;
    let vx = Math.max(-1.2, Math.min(1.2, gesture.vx)), vy = Math.max(-1.2, Math.min(1.2, gesture.vy));
    let last = performance.now();
    function glide(now) {
      if (!isActive() || document.hidden) return;
      const elapsed = Math.min(32, now - last); last = now;
      pan(vx * elapsed, vy * elapsed); vx *= .9; vy *= .9;
      if (Math.hypot(vx, vy) > .025) inertia = requestAnimationFrame(glide);
    }
    inertia = requestAnimationFrame(glide);
  }
  host.addEventListener("pointerup", end); host.addEventListener("pointercancel", end);
  window.addEventListener("pointerup", event => { if (pointers.has(event.pointerId)) end(event); });
  host.addEventListener("wheel", event => {
    if (!isActive()) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1;
    const delta = Math.max(-180, Math.min(180, event.deltaY * unit));
    zoom(Math.exp(-delta * .0018), coordinates(event));
  }, { passive: false });
  host.addEventListener("keydown", event => {
    if (!isActive()) return;
    const moves = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 82], ArrowDown: [0, -82] };
    if (moves[event.key]) { event.preventDefault(); stop(); pan(...moves[event.key]); }
    if (["+", "=", "-"].includes(event.key)) { event.preventDefault(); zoom(event.key === "-" ? 1 / 1.2 : 1.2); }
  });
  return {
    show(characters, size) {
      const nextKey = characters.map(character => character.id).join("|");
      if (nextKey !== key || !field) {
        if (field) {
          cameras.delete(key); cameras.set(key, { ...camera });
          if (cameras.size > 8) cameras.delete(cameras.keys().next().value);
        }
        key = nextKey; field = Layout.layout(characters, order);
        camera = { ...(cameras.get(key) || { x: 0, y: 0, zoom: 1.25 }) };
      }
      bounds = size; draw();
    },
    zoom,
    reset() { stop(); camera = { x: 0, y: 0, zoom: 1.25 }; schedule(); },
    suppressClick: () => { const suppress = suppressNextClick; suppressNextClick = false; return suppress; },
    stop() { stop(); cancelAnimationFrame(frame); frame = 0; pointers.clear(); drag = pinch = null; host.classList.remove("co-is-dragging"); },
  };
}
