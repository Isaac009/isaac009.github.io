function initTrainingDistribution({windows, edges, counts, pairs, velocityScale, trainingProgress}) {
  const figure = document.getElementById("training-distribution");
  const lab = figure.querySelector(".distribution-lab");
  const svg = lab.querySelector("svg");
  const axes = svg.querySelector(".dist-axes");
  const marker = svg.querySelector(".dist-marker");
  const slider = document.getElementById("distribution-time");
  const finalStep = counts.length - 1;
  slider.max = finalStep;
  const binWidth = edges[1] - edges[0];
  const maxCount = Math.max(...counts.map(row => Math.max(...row)));
  const topPercent = 5 * Math.ceil((100 * maxCount / windows) / 5);
  const top = 18, baseline = 159, height = 188;
  const first = edges[0], last = edges.at(-1);
  const describe = value => (value > 0 ? "+" : "") + value.toFixed(1).replace("-", "−");
  const left = 43;
  let right = 300;

  const {checkpoints} = trainingProgress;
  const lastCheckpoint = checkpoints.length - 1;
  const play = document.getElementById("checkpoint-play");
  const barsContainer = document.getElementById("checkpoint-bars");
  const columnTemplate = document.getElementById("checkpoint-column");
  const maxLoss = Math.max(...checkpoints.map(checkpoint => checkpoint.heldOutMSE));
  let selected = lastCheckpoint;
  let timer = null;

  const checkpointInputs = checkpoints.map(({updates, heldOutMSE}, index) => {
    const column = columnTemplate.content.firstElementChild.cloneNode(true);
    const input = column.querySelector("input");
    const updateLabel = updates.toLocaleString("en-US");
    const lossLabel = heldOutMSE.toFixed(3);
    input.setAttribute("aria-label", updateLabel + " training updates, held-out mean squared error " + lossLabel);
    column.querySelector(".checkpoint-score").textContent = lossLabel;
    column.querySelector(".checkpoint-updates").textContent = updateLabel;
    column.querySelector(".checkpoint-bar").style.height = (100 * heldOutMSE / maxLoss) + "%";
    input.addEventListener("change", () => { stop(); selectCheckpoint(index); });
    barsContainer.append(column);
    return input;
  });
  document.getElementById("checkpoint-method").textContent = "We kept episode " + trainingProgress.episode +
    " out of training. Every checkpoint sees the same " + trainingProgress.windows +
    " overlapping windows from that demonstration, each with a fixed noise sample at four flow times (" +
    trainingProgress.flowTimes.join(", ") + ").";

  function selectCheckpoint(index) {
    selected = index;
    checkpointInputs[index].checked = true;
    render();
  }
  function stop() {
    window.clearInterval(timer);
    timer = null;
    play.textContent = "Play training";
  }
  play.addEventListener("click", () => {
    if (timer !== null) { stop(); return; }
    if (selected === lastCheckpoint) selectCheckpoint(0);
    play.textContent = "Pause training";
    timer = window.setInterval(() => {
      selectCheckpoint(selected + 1);
      if (selected === lastCheckpoint) stop();
    }, 1400);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  // One scale keeps arrows comparable across examples, flow times and model weights.
  const maxVelocity = Math.max(...pairs.map(pair => Math.abs(pair.demo - pair.noise)),
    ...checkpoints.flatMap(point => point.pairs.flatMap(pair => pair.predictedX.map(Math.abs))));
  const velocityLimit = Math.ceil(maxVelocity / 25) * 25;
  document.getElementById("velocity-min").textContent = "−" + velocityLimit;
  document.getElementById("velocity-max").textContent = "+" + velocityLimit;

  function showVelocity(kind, value) {
    const arrow = document.getElementById("velocity-" + kind + "-arrow");
    arrow.style.width = (Math.abs(value) / velocityLimit * 50) + "%";
    arrow.classList.toggle("leftward", value < 0);
    document.getElementById("velocity-" + kind + "-value").textContent = describe(value);
  }

  function x(value) {
    return left + (value - first) / (last - first) * (right - left);
  }
  function y(percent) {
    return baseline - (baseline - top) * percent / topPercent;
  }
  function outline(row) {
    let line = "M" + x(first) + " " + baseline;
    row.forEach((n, i) => { line += "V" + y(n * 100 / windows) + "H" + x(edges[i + 1]); });
    return line + "V" + baseline;
  }
  function axisElement(tag, attrs, content) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (content !== undefined) el.textContent = content;
    axes.append(el);
  }

  function render() {
    const step = Number(slider.value), tau = step / finalStep;
    const index = Number(figure.querySelector("input[name=distribution-pair]:checked").value);
    const pair = pairs[index];
    const mixed = (1 - tau) * pair.noise + tau * pair.demo;
    const velocity = pair.demo - pair.noise;
    const bin = Math.min(edges.length - 2, Math.floor((mixed - first) / binWidth));
    const row = counts[step];
    const percent = (row[bin] * 100 / windows).toFixed(1);
    const timeLabel = tau.toFixed(2);
    const name = index === 0 ? "Pair A" : "Pair B";

    const bars = row.map((n, i) => {
      const barTop = y(n * 100 / windows);
      return 'M' + (x(edges[i]) + .55) + ' ' + baseline + 'V' + barTop +
        'H' + (x(edges[i + 1]) - .55) + 'V' + baseline + 'Z';
    });
    svg.querySelector(".dist-bars").setAttribute("d", bars.join(" "));
    marker.setAttribute("transform", 'translate(' + x(mixed) + ' 0)');
    const selectedHeight = y(row[bin] * 100 / windows);
    marker.querySelector("line").setAttribute("y1", selectedHeight);
    marker.querySelector("line").setAttribute("y2", baseline);
    marker.querySelector("path").setAttribute("transform", 'translate(0 ' + selectedHeight + ')');
    svg.setAttribute("aria-label", 'At flow time ' + timeLabel + ', ' + percent + '% of windows fall in the selected pair’s interval from ' + edges[bin] + ' up to ' + edges[bin + 1] + ' units.');
    slider.setAttribute("aria-valuetext", 'Flow time ' + timeLabel);
    document.getElementById("distribution-tau").textContent = "τ = " + timeLabel;
    document.getElementById("distribution-pair-title").textContent = name + " · episode " + pair.episode + ", frame " + pair.frame;
    document.getElementById("distribution-start").textContent = describe(pair.noise);
    document.getElementById("distribution-current").textContent = describe(mixed);
    document.getElementById("distribution-end").textContent = describe(pair.demo);
    const checkpoint = checkpoints[selected];
    const score = checkpoint.pairs[index];
    const prediction = score.predictedX[step];
    const gap = Math.abs(prediction - velocity);
    const squaredError = (gap / velocityScale) ** 2;
    showVelocity("target", velocity);
    showVelocity("model", prediction);
    document.getElementById("velocity-context").textContent = name + " · flow time " + timeLabel +
      " · " + checkpoint.updates.toLocaleString("en-US") + " training updates";
    const predictedDirection = prediction < 0 ? "left" : "right";
    const targetDirection = velocity < 0 ? "left" : "right";
    document.getElementById("distribution-target").textContent = "The target arrow points " + targetDirection + " by " + Math.abs(velocity).toFixed(1) + " units per unit of flow time.";
    document.getElementById("velocity-result").textContent = "The model points " + predictedDirection +
      (predictedDirection === targetDirection ? ", the same direction as the target." : ". The target points " + targetDirection + ".") +
      " The two velocities differ by " + gap.toFixed(1) + " tabletop units per unit of flow time.";
    document.getElementById("velocity-equation").textContent = "(" + gap.toFixed(2) + " ÷ " + velocityScale +
      ")² ≈ " + squaredError.toFixed(3);
    document.getElementById("velocity-chunk-loss").textContent = "Averaging the squared errors of all 32 coordinates gives " +
      score.chunkMSE[step].toFixed(3) + " for this whole plan at the selected time.";
    document.getElementById("distribution-bin").textContent = row[bin].toLocaleString("en-US") + " of " + windows.toLocaleString("en-US") + " windows (" + percent + "%) fall from " + edges[bin] + " up to " + edges[bin + 1] + " units, including " + name + ".";
  }

  function layout() {
    const width = svg.clientWidth;
    if (!width) return;
    right = width - 20;
    svg.setAttribute("viewBox", [0, 0, width, height].join(" "));
    axes.replaceChildren();
    for (let pct = 0; pct <= topPercent; pct += 5) {
      const level = y(pct);
      axisElement("line", {x1: left, x2: right, y1: level, y2: level});
      axisElement("text", {x: left - 7, y: level + 4, "text-anchor": "end"}, pct + "%");
    }
    const divisions = width < 430 ? 4 : 6;
    for (let tick = 0; tick <= divisions; tick++) {
      const value = first + (last - first) * tick / divisions;
      const at = x(value);
      axisElement("line", {x1: at, x2: at, y1: baseline, y2: baseline + 4});
      axisElement("text", {x: at, y: baseline + 19, "text-anchor": "middle"}, String(value).replace("-", "−"));
    }
    svg.querySelector(".dist-human").setAttribute("d", outline(counts.at(-1)));
    svg.querySelector(".dist-noise").setAttribute("d", outline(counts[0]));
    render();
  }

  const viewInputs = figure.querySelectorAll("input[name=distribution-view]");
  function showView() {
    stop();
    const velocityView = figure.querySelector("input[name=distribution-view]:checked").value === "velocity";
    figure.querySelector(".distribution-histogram").hidden = velocityView;
    document.getElementById("distribution-bin").hidden = velocityView;
    document.getElementById("distribution-target").hidden = velocityView;
    figure.querySelector(".velocity-check").hidden = !velocityView;
    if (velocityView) render();
    else layout();
  }
  function openLinkedView() {
    const hash = location.hash;
    if (!["#velocity-check", "#training-progress", "#training-distribution"].includes(hash)) return;
    const value = hash === "#training-distribution" ? "histogram" : "velocity";
    figure.querySelector('input[name=distribution-view][value="' + value + '"]').checked = true;
    if (value === "velocity") selectCheckpoint(hash === "#training-progress" ? 0 : lastCheckpoint);
    showView();
    document.querySelector(hash).scrollIntoView();
  }
  viewInputs.forEach(input => input.addEventListener("change", showView));
  document.querySelector('a[href="#training-progress"]').addEventListener("click", () => {
    if (location.hash === "#training-progress") openLinkedView();
  });
  window.addEventListener("hashchange", openLinkedView);
  slider.addEventListener("input", render);
  figure.querySelectorAll("input[name=distribution-pair]").forEach(input => input.addEventListener("change", render));
  lab.hidden = false;
  checkpointInputs[selected].checked = true;
  showView();
  openLinkedView();
  new ResizeObserver(layout).observe(svg);
}
