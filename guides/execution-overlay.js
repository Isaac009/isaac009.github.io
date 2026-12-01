(() => {
  const viewer = document.querySelector(".execution-viewer");
  const {startTip, startBlock, runs} = JSON.parse(document.getElementById("execution-samples").textContent);
  const firstChunk = runs[8].slice(0, 8);
  const block = [startBlock, ...firstChunk.map(move => move.block)];
  const tipByMove = firstChunk.map(move => move.tip);
  const targets = JSON.parse(document.getElementById("noise-trace").textContent).at(-1).planning;
  const picker = document.getElementById("tracked-dot");
  const slider = document.getElementById("execution-step");
  const output = viewer.querySelector("output");
  const replay = viewer.querySelector("[data-replay]");
  const plot = viewer.querySelector("svg");
  const commandPath = plot.querySelector(".command-path");
  const measuredPath = plot.querySelector(".measured-path");
  const commandRing = plot.querySelector(".command-ring");
  const measuredRing = plot.querySelector(".measurement-ring");
  const gap = plot.querySelector(".tracking-gap");
  const initialTip = plot.querySelector(".initial-tip");
  const strip = viewer.querySelector(".execution-slots");
  let horizon = Number(viewer.querySelector("input[type=radio]:checked").value);
  let move = horizon;
  let timer = null;

  function addMark(parent, tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }

  function chooseDot(index) {
    picker.selectedIndex = index;
    picker.dispatchEvent(new Event("change"));
  }

  const dotControls = targets.map(([x, y], index) => {
    const mark = addMark(plot.querySelector("[data-targets]"), "circle", {cx: x, cy: y, r: 1.35});
    mark.addEventListener("click", () => chooseDot(index));
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = index + 1;
    button.addEventListener("click", () => chooseDot(index));
    strip.append(button);
    return {mark, button};
  });
  const measuredMarks = tipByMove.map((samples, index) => {
    const [x, y] = samples.at(-1);
    const mark = addMark(plot.querySelector("[data-measurements]"), "rect",
      {x: x - 1.2, y: y - 1.2, width: 2.4, height: 2.4});
    mark.addEventListener("click", () => chooseDot(index + 1));
    return mark;
  });

  function points(path) {
    return path.map(point => point.join(",")).join(" ");
  }

  function formatPoint([x, y]) {
    return "(" + x.toFixed(2) + ", " + y.toFixed(2) + ")";
  }

  function dotState(index) {
    if (index === 0) return "history";
    if (index <= move) return "sent";
    return index <= horizon ? "queued" : "unused";
  }

  function render() {
    const selected = picker.selectedIndex;
    const state = dotState(selected);
    const target = targets[selected];
    const names = {history: "earlier observation", sent: "sent to controller",
      queued: "queued in this chunk", unused: "outside this chunk"};
    const [bx, by, angle] = block[move];
    plot.querySelector(".execution-block").setAttribute("transform",
      `translate(${bx} ${by}) rotate(${angle * 180 / Math.PI})`);
    commandPath.setAttribute("points", points(targets.slice(1, move + 1)));
    measuredPath.setAttribute("points", points([startTip, ...tipByMove.slice(0, move).flat()]));
    initialTip.setAttribute("visibility", move === 0 ? "visible" : "hidden");
    measuredMarks.forEach((mark, i) => mark.setAttribute("visibility", i < move ? "visible" : "hidden"));
    dotControls.forEach(({button, mark}, i) => {
      const status = dotState(i);
      mark.dataset.state = button.dataset.state = status;
      button.setAttribute("aria-pressed", String(i === selected));
      button.setAttribute("aria-label", `Dot ${i + 1}, ${names[status]}`);
    });
    commandRing.setAttribute("cx", target[0]);
    commandRing.setAttribute("cy", target[1]);
    viewer.querySelector("[data-selected-heading]").textContent = "Dot " + (selected + 1);
    viewer.querySelector("[data-target-value]").textContent = formatPoint(target);
    const sent = state === "sent";
    measuredRing.setAttribute("visibility", sent ? "visible" : "hidden");
    gap.setAttribute("visibility", sent ? "visible" : "hidden");
    let measuredText = "—";
    let distanceText = "—";
    let dispatch;
    if (sent) {
      const measured = tipByMove[selected - 1].at(-1);
      const distance = Math.hypot(target[0] - measured[0], target[1] - measured[1]);
      measuredText = formatPoint(measured);
      distanceText = distance.toFixed(2) + " units";
      measuredRing.setAttribute("x", measured[0] - 3);
      measuredRing.setAttribute("y", measured[1] - 3);
      gap.setAttribute("x1", target[0]);
      gap.setAttribute("y1", target[1]);
      gap.setAttribute("x2", measured[0]);
      gap.setAttribute("y2", measured[1]);
      dispatch = `Sent as move ${selected}. The square marks the fingertip at the end of that move.`;
    } else if (state === "history") {
      dispatch = "This dot aligns with the earlier observation. The first command is dot 2.";
    } else if (state === "queued") {
      dispatch = `Queued for move ${selected}. Advance the replay to see its measurement.`;
    } else {
      dispatch = `Outside this chunk. The robot replans after dot ${horizon + 1}, before sending this destination.`;
    }
    viewer.querySelector("[data-dispatch]").textContent = dispatch;
    viewer.querySelector("[data-measured-value]").textContent = measuredText;
    viewer.querySelector("[data-distance]").textContent = distanceText;

    const completed = `${move} of ${horizon}`;
    slider.max = horizon;
    slider.value = move;
    slider.setAttribute("aria-valuetext", completed + " moves completed");
    output.textContent = completed;
    replay.textContent = timer !== null ? "Pause" : move === horizon ? "Replay" : "Play";
    const sentDots = move === 1 ? "Dot 2 has reached" : `Dots 2–${move + 1} have reached`;
    const status = move === 0
      ? `At the starting pose. Dots 2–${horizon + 1} are queued for this chunk.`
      : sentDots + " the controller. " + (move === horizon ? "Time to look again." : `Dot ${move + 2} is next.`);
    viewer.querySelector("[data-chunk-status]").textContent = status;
    plot.setAttribute("aria-label", `Execution overlay, ${completed} moves completed. Dot ${selected + 1} is selected. ${status}`);
  }

  function stop() {
    window.clearInterval(timer);
    timer = null;
  }

  viewer.querySelectorAll("input[name=execution-horizon]").forEach(radio => {
    radio.addEventListener("change", () => {
      const atEnd = move === horizon;
      stop();
      horizon = Number(radio.value);
      move = atEnd ? horizon : Math.min(move, horizon);
      render();
    });
  });
  slider.addEventListener("pointerdown", () => { stop(); render(); });
  slider.addEventListener("input", () => { stop(); move = Number(slider.value); render(); });
  replay.addEventListener("click", () => {
    if (timer !== null) {
      stop();
    } else {
      if (move === horizon) move = 0;
      timer = window.setInterval(() => {
        move++;
        if (move === horizon) stop();
        render();
      }, 700);
    }
    render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer !== null) { stop(); render(); }
  });
  const inspector = document.getElementById("first-plan-dots");
  function openLinkedInspector() {
    if (location.hash === "#first-plan-dots") inspector.open = true;
  }
  window.addEventListener("hashchange", openLinkedInspector);
  openLinkedInspector();
  inspector.addEventListener("toggle", () => {
    if (!inspector.open && timer !== null) { stop(); render(); }
  });
  picker.addEventListener("change", render);
  initialTip.setAttribute("x", startTip[0] - 1.2);
  initialTip.setAttribute("y", startTip[1] - 1.2);
  plot.querySelector(".plan-tail").setAttribute("points", points(targets));
  render();
  viewer.hidden = false;
})();
