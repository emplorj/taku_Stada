// Elastic character dragging is scoped to the relationship view; universe panning stays separate.
export function createElasticDrag(host, { nodes, getPicture, isActive, onUpdate, onRelease }) {
  let gesture;
  function point(event) {
    const picture = getPicture(), matrix = picture?.getScreenCTM();
    if (!matrix) return null;
    const position = picture.createSVGPoint(); position.x = event.clientX; position.y = event.clientY;
    return position.matrixTransform(matrix.inverse());
  }
  function cancel() {
    if (!gesture) return;
    const { record, pointerId } = gesture;
    gesture = null; delete record.dragPoint;
    record.group.classList.remove("co-node-dragging");
    if (record.group.hasPointerCapture(pointerId)) record.group.releasePointerCapture(pointerId);
    onUpdate();
  }
  host.addEventListener("pointerdown", event => {
    if (!isActive() || gesture || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    const group = event.target.closest?.("[data-co-id]"), record = group && nodes.get(group.getAttribute("data-co-id"));
    const position = point(event);
    if (!record?.active || !position) return;
    record.suppressClick = false;
    gesture = { record, pointerId: event.pointerId, start: position, last: position,
      grab: { x: record.x - position.x, y: record.y - position.y }, time: performance.now(), vx: 0, vy: 0, moved: false };
  });
  host.addEventListener("pointermove", event => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const position = point(event); if (!position) return;
    const { record, start, grab } = gesture;
    if (!gesture.moved && Math.hypot(position.x - start.x, position.y - start.y) < 6) return;
    event.preventDefault(); gesture.moved = true; record.suppressClick = true;
    record.group.setPointerCapture(event.pointerId); record.group.classList.add("co-node-dragging");
    record.spring = null;
    const now = performance.now(), elapsed = Math.max(10, now - gesture.time);
    gesture.vx = Math.max(-1200, Math.min(1200, (position.x - gesture.last.x) / elapsed * 1000));
    gesture.vy = Math.max(-1200, Math.min(1200, (position.y - gesture.last.y) / elapsed * 1000));
    gesture.last = position; gesture.time = now;
    const box = getPicture().viewBox.baseVal, margin = record.radius + 12;
    record.dragPoint = { x: Math.max(margin, Math.min(box.width - margin - record.appearanceWidth, position.x + grab.x)),
      y: Math.max(margin + 16, Math.min(box.height - (record.labelBounds?.y + record.labelBounds?.height || margin), position.y + grab.y)) };
    onUpdate();
  });
  function end(event) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const { record, moved, vx, vy, time } = gesture;
    if (moved) {
      record.suppressClick = true;
      onRelease(record, performance.now() - time < 100 && event.type !== "pointercancel" ? { x: vx, y: vy } : { x: 0, y: 0 });
    }
    cancel();
  }
  window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  host.addEventListener("lostpointercapture", event => { if (gesture?.pointerId === event.pointerId) end(event); });
  return { cancel };
}
