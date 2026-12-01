(() => {
  const byId = id => document.getElementById(id);
  const board = byId("score-board");
  const block = byId("score-block");
  const intersection = byId("score-intersection");
  const x = byId("pose-x");
  const y = byId("pose-y");
  const angle = byId("pose-angle");
  const guess = byId("overlap-guess");
  const status = byId("score-status");
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  // The bar and stem share an edge, so their pixel areas add.
  const targetArea = 120 * 30 + 30 * 60;
  const extent = Math.ceil(Math.hypot(60, 30));
  const presets = [[0, 0, 8], [12, 0, 0], [-16, 8, -12], [0, 0, 35], [6, -10, 0]];
  let preset = 0;
  let revealed = false;
  let drag = null;

  function insideT(px, py) {
    if (py < -30 || py >= 60) return false;
    const halfWidth = py < 0 ? 60 : 15;
    return px >= -halfWidth && px < halfWidth;
  }

  function overlap(dx, dy, degrees) {
    const radians = degrees * Math.PI / 180;
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    let shared = 0;
    let movedArea = 0;
    // Test fixed grid-cell centers in the moved silhouette's bounding square.
    // Inverse rotation expresses each candidate pixel in the block's own frame.
    for (let row = dy - extent; row < dy + extent; row++) {
      for (let col = dx - extent; col < dx + extent; col++) {
        const px = col + 0.5, py = row + 0.5;
        const localX = (px - dx) * cosine + (py - dy) * sine;
        const localY = -(px - dx) * sine + (py - dy) * cosine;
        if (!insideT(localX, localY)) continue;
        movedArea++;
        if (insideT(px, py)) shared++;
      }
    }
    const union = targetArea + movedArea - shared;
    return {shared, union, ratio: shared / union};
  }

  function renderPose() {
    const dx = Number(x.value), dy = Number(y.value), degrees = Number(angle.value);
    const transform = 'translate(' + dx + ' ' + dy + ') rotate(' + degrees + ')';
    block.setAttribute("transform", transform);
    intersection.setAttribute("transform", transform);
    byId("pose-x-value").textContent = dx > 0 ? "+" + dx : dx;
    byId("pose-y-value").textContent = dy > 0 ? "+" + dy : dy;
    byId("pose-angle-value").textContent = degrees + "°";
    angle.setAttribute("aria-valuetext", degrees + " degrees");
    byId("score-diagram-description").textContent = "Block offsets in grid units: horizontal " + dx + ", vertical " + dy + ". Rotation " + degrees + " degrees.";
    if (!revealed) return;
    const result = overlap(dx, dy, degrees);
    byId("intersection-count").textContent = result.shared.toLocaleString("en-US");
    byId("union-count").textContent = result.union.toLocaleString("en-US");
    byId("iou-value").textContent = (100 * result.ratio).toFixed(1) + "%";
    return result;
  }

  function setPose(values) {
    [x.value, y.value, angle.value] = values;
    renderPose();
  }

  function reveal(show) {
    revealed = show;
    byId("estimate-row").hidden = show;
    byId("score-result").hidden = !show;
    byId("score-overlap-key").hidden = !show;
    intersection.toggleAttribute("hidden", !show);
  }

  for (const input of [x, y, angle]) input.addEventListener("input", renderPose);
  function showEstimate() {
    byId("overlap-guess-value").textContent = guess.value + "%";
    guess.setAttribute("aria-valuetext", guess.value + " percent");
  }
  guess.addEventListener("input", showEstimate);
  byId("align-block").addEventListener("click", () => setPose([0, 0, 0]));
  byId("reveal-score").addEventListener("click", () => {
    reveal(true);
    const score = renderPose().ratio * 100;
    byId("guess-result").textContent = "At reveal, you estimated " + guess.value + "% and the measured overlap was " + score.toFixed(1) + "%.";
    status.textContent = "The shared area is shaded green. Move or rotate the block to see the score change.";
    byId("score-result").focus({preventScroll:true});
  });
  byId("next-pose").addEventListener("click", () => {
    preset = (preset + 1) % presets.length;
    reveal(false);
    guess.value = guess.defaultValue;
    showEstimate();
    setPose(presets[preset]);
    status.textContent = "New pose. Make a fresh estimate, then reveal its score.";
    guess.focus({preventScroll:true});
  });

  function boardPoint(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(board.getScreenCTM().inverse());
  }
  block.addEventListener("pointerdown", event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const pos = boardPoint(event);
    drag = {id:event.pointerId, startX:pos.x, startY:pos.y, dx:Number(x.value), dy:Number(y.value)};
    board.setPointerCapture(event.pointerId);
    board.classList.add("dragging");
    event.preventDefault();
  });
  function moveBlock(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const pos = boardPoint(event);
    x.value = clamp(Math.round(drag.dx + pos.x - drag.startX), Number(x.min), Number(x.max));
    y.value = clamp(Math.round(drag.dy + pos.y - drag.startY), Number(y.min), Number(y.max));
    renderPose();
  }
  function stopDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    board.classList.remove("dragging");
    if (board.hasPointerCapture(event.pointerId)) board.releasePointerCapture(event.pointerId);
  }
  board.addEventListener("pointermove", moveBlock);
  board.addEventListener("pointerup", event => { moveBlock(event); stopDrag(event); });
  board.addEventListener("pointercancel", stopDrag);
  board.addEventListener("lostpointercapture", stopDrag);
  renderPose();
  showEstimate();
})();
