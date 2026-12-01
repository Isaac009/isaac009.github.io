(() => {
  const board = document.getElementById("route-board");
  const savedLines = document.getElementById("drawn-routes");
  const averageLine = document.getElementById("average-route");
  const chosenLine = document.getElementById("chosen-route");
  const draftLine = document.getElementById("draft-route");
  const cursor = document.getElementById("route-cursor");
  const status = document.getElementById("draw-status");
  const reading = document.getElementById("draw-reading");
  const undo = document.getElementById("undo-path");
  const sampleButton = document.getElementById("sample-path");
  const averageToggle = document.getElementById("show-average");
  const start = [52, 130], goal = [548, 130], obstacle = [300, 130];
  const radius = 44;
  const intervalCount = 100;
  const paths = [];
  let selected = -1;
  let draft = [];
  let pointer = null;

  const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function hitsObstacle(points) {
    return points.slice(1).some((end, index) => {
      const begin = points[index];
      const dx = end[0] - begin[0], dy = end[1] - begin[1];
      const lengthSquared = dx*dx + dy*dy;
      const t = lengthSquared ? clamp(((obstacle[0]-begin[0])*dx + (obstacle[1]-begin[1])*dy)/lengthSquared, 0, 1) : 0;
      return distance(obstacle, [begin[0]+t*dx, begin[1]+t*dy]) <= radius;
    });
  }
  function resample(points) {
    const lengths = [0];
    for (let i=1; i<points.length; i++) {
      lengths.push(lengths[i-1] + distance(points[i-1], points[i]));
    }
    let right = 1;
    return Array.from({length: intervalCount+1}, (_,i) => {
      const pos = lengths.at(-1) * i / intervalCount;
      while (right < points.length-1 && lengths[right] < pos) right++;
      const t = (pos-lengths[right-1]) / (lengths[right]-lengths[right-1] || 1);
      const a = points[right-1], b = points[right];
      return [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])];
    });
  }
  function plot(element, points) {
    element.setAttribute("points", points.map(([x,y]) => x.toFixed(2)+","+y.toFixed(2)).join(" "));
  }
  function renderPaths() {
    savedLines.replaceChildren();
    for (const path of paths) {
      const line = document.createElementNS(board.namespaceURI, "polyline");
      plot(line, path);
      savedLines.append(line);
    }
    const count = paths.length;
    sampleButton.disabled = undo.disabled = count === 0;
    document.getElementById("path-count").textContent = count + (count === 1 ? " path" : " paths");
    plot(chosenLine, paths[selected] || []);
    const average = count ? paths[0].map((_,i) => {
      const totals = paths.reduce(([x,y], path) => [x+path[i][0], y+path[i][1]], [0,0]);
      return totals.map(value => value/count);
    }) : [];
    plot(averageLine, count >= 2 && averageToggle.checked ? average : []);
    if (count < 2) reading.textContent = count ? "One path gives one example. Add a second path round the other side to compare them." : "";
    else if (hitsObstacle(average)) reading.textContent = "Every demonstration clears the obstacle. Their average cuts through it. Sampling a whole route preserves one person’s choice of side.";
    else reading.textContent = "Every demonstration clears the obstacle, and this average does too. Try adding routes on the other side to see when the average moves inside the obstacle.";
  }
  function clearDraft() {
    draft = [];
    plot(draftLine, []);
    cursor.setAttribute("visibility", "hidden");
    if (pointer !== null && board.hasPointerCapture(pointer)) board.releasePointerCapture(pointer);
    pointer = null;
  }
  function updateDraft(point) {
    if (draft.length && distance(draft.at(-1), point) < 1) return;
    draft.push(point);
    plot(draftLine, draft);
    cursor.setAttribute("visibility", "visible");
    cursor.setAttribute("cx", point[0]);
    cursor.setAttribute("cy", point[1]);
  }
  function finish() {
    if (distance(draft.at(-1), goal) > 25) {
      status.textContent = "Finish inside the goal diamond. Draw again from Start.";
    } else {
      const route = [...draft, goal];
      const aligned = resample(route);
      if (hitsObstacle(route) || hitsObstacle(aligned)) {
        status.textContent = "That path touches the obstacle. Try again with a little more room around its edge.";
      } else {
        paths.push(aligned);
        selected = -1;
        renderPaths();
        status.textContent = "Saved path " + paths.length + ".";
      }
    }
    clearDraft();
  }
  function boardPoint(event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(board.getScreenCTM().inverse());
    return [clamp(p.x, 0, 600), clamp(p.y, 0, 260)];
  }
  board.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || pointer !== null) return;
    const point = boardPoint(event);
    if (distance(point, start) > 26) {
      status.textContent = "Begin your drawing at the dark start circle.";
      return;
    }
    clearDraft();
    board.focus({preventScroll:true});
    pointer = event.pointerId;
    board.setPointerCapture(pointer);
    updateDraft(start);
    status.textContent = "Drawing. Reach the goal, then release to save.";
  });
  board.addEventListener("pointermove", event => {
    if (event.pointerId === pointer) updateDraft(boardPoint(event));
  });
  board.addEventListener("pointerup", event => {
    if (event.pointerId !== pointer) return;
    updateDraft(boardPoint(event));
    finish();
  });
  function cancel() {
    if (!draft.length) return;
    clearDraft();
    status.textContent = "Drawing canceled. Your saved paths are still on the board.";
  }
  board.addEventListener("pointercancel", cancel);
  board.addEventListener("lostpointercapture", event => {
    if (event.pointerId === pointer) cancel();
  });
  board.addEventListener("blur", cancel);
  const directions = {ArrowRight:[1,0], ArrowLeft:[-1,0], ArrowUp:[0,-1], ArrowDown:[0,1]};
  board.addEventListener("keydown", event => {
    if (pointer !== null) return;
    if (event.key === "Escape") return cancel();
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (!draft.length) {
        updateDraft(start);
        status.textContent = "Drawing with the keyboard. Use the arrows to move and Enter at Goal to save.";
      } else if (distance(draft.at(-1), goal) <= 25) finish();
      else status.textContent = "Keep drawing toward the diamond, or press Escape to start over.";
      return;
    }
    const direction = directions[event.key];
    if (!direction || !draft.length) return;
    event.preventDefault();
    const step = event.shiftKey ? 24 : 8;
    const last = draft.at(-1);
    updateDraft([clamp(last[0]+direction[0]*step,0,600),clamp(last[1]+direction[1]*step,0,260)]);
  });
  document.getElementById("add-examples").addEventListener("click", () => {
    for (const side of [-1,1]) {
      const route = Array.from({length:101}, (_,i) => {
        const t = i/100;
        return [start[0]+(goal[0]-start[0])*t, start[1]+side*76*Math.sin(Math.PI*t)**2];
      });
      paths.push(resample(route));
    }
    selected = -1;
    renderPaths();
    status.textContent = "Added one upper and one lower example.";
  });
  undo.addEventListener("click", () => {
    paths.pop();
    selected = -1;
    renderPaths();
    status.textContent = paths.length ? "Removed the last path." : "Board cleared. Draw from Start to begin again.";
  });
  sampleButton.addEventListener("click", () => {
    selected = Math.floor(Math.random()*paths.length);
    renderPaths();
    status.textContent = "Sampled path " + (selected+1) + " of " + paths.length + ". Its orange trace follows one complete demonstration.";
  });
  averageToggle.addEventListener("change", renderPaths);
  cursor.removeAttribute("hidden");
  clearDraft();
  renderPaths();
})();
