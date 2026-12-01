(() => {
  const ns = "http://www.w3.org/2000/svg";
  const workbench = document.querySelector(".flow-workbench");
  const slider = document.getElementById("flow-step");
  const picker = document.getElementById("flow-dot");
  const play = document.getElementById("flow-play");
  const status = document.querySelector(".flow-load");

  function coordinates(path) {
    return path.map(point => point.join(",")).join(" ");
  }
  function pair(point) {
    return "(" + point.map(n => n.toFixed(2)).join(", ") + ")";
  }
  function circle(parent, radius) {
    const mark = document.createElementNS(ns, "circle");
    mark.setAttribute("r", radius);
    parent.append(mark);
    return mark;
  }
  function position(mark, [x, y]) {
    mark.setAttribute("cx", x);
    mark.setAttribute("cy", y);
  }
  function arrow([x, y], end) {
    if (!end) return "";
    const dx = end[0] - x, dy = end[1] - y;
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return "";
    const size = Math.min(5, length * .4);
    const ax = size * dx / length, ay = size * dy / length;
    return 'M' + x + ' ' + y + 'L' + end.join(' ') +
      'm' + (-ax - ay * .55) + ' ' + (-ay + ax * .55) + 'L' + end.join(' ') +
      'l' + (-ax + ay * .55) + ' ' + (-ay - ax * .55);
  }

  function teach(data) {
    const {demo, plans, trainingNoise, steps, startBlock} = data;
    const training = plans.map((_, n) => trainingNoise.map((p, i) =>
      p.map((coordinate, j) => coordinate + (demo[i][j] - coordinate) * n / steps)));
    let step = Math.floor(steps / 2), dot = 7, timer = null;
    const panels = workbench.querySelector(".flow-panels");
    slider.max = steps;
    demo.forEach((_, i) => picker.add(new Option(String(i + 1), String(i))));
    picker.value = dot;
    function choose(i) {
      dot = i;
      picker.value = i;
      paint();
    }

    function makePlot(title, phase, frames, reference) {
      const fig = document.getElementById("flow-panel").content.firstElementChild.cloneNode(true);
      fig.querySelector("h3").textContent = title;
      fig.querySelector(".flow-phase").textContent = phase;
      const svg = fig.querySelector("svg");
      svg.setAttribute("viewBox", "242 210 341 333");
      svg.querySelector(".flow-grid").setAttribute("d",
        "M280 210V543 M320 210V543 M360 210V543 M400 210V543 M440 210V543 M480 210V543 M520 210V543 M560 210V543 M242 240H583 M242 280H583 M242 320H583 M242 360H583 M242 400H583 M242 440H583 M242 480H583 M242 520H583");
      const [bx, by, angle] = startBlock;
      svg.querySelector(".flow-block").setAttribute("transform", 'translate(' + bx + ' ' + by + ') rotate(' + angle * 180 / Math.PI + ')');
      if (reference) svg.querySelector(".flow-reference").setAttribute("points", coordinates(reference));
      const marks = demo.map((_, i) => {
        const mark = circle(svg.querySelector(".flow-dots"), 2.8);
        const hit = circle(svg.querySelector(".flow-hits"), 6);
        hit.addEventListener("click", () => choose(i));
        return {mark, hit};
      });
      panels.append(fig);
      return () => {
        const frame = frames[step], current = frame[dot], next = frames[step+1]?.[dot];
        svg.querySelector(".flow-chunk").setAttribute("points", coordinates(frame));
        frame.forEach((p, i) => { position(marks[i].mark, p); position(marks[i].hit, p); });
        position(svg.querySelector(".flow-ring"), current);
        svg.querySelector(".flow-arrow").setAttribute("d", arrow(current, next));
        fig.querySelector(".flow-xy").textContent = pair(current);
        fig.querySelector(".flow-delta").textContent = next ? pair(next.map((v, i) => v - current[i])) : "Finished";
        svg.setAttribute("aria-label", title + '. Dot ' + (dot + 1) + ' at ' + pair(current) + ', step ' + step + ' of ' + steps + '.');
      };
    }

    const updateTraining = makePlot("Training pair", "Known human destination", training, demo);
    const updatePlan = makePlot("New plan", "Predicted velocity", plans);
    function paint() {
      slider.value = step;
      const time = Number((step / steps).toFixed(3));
      slider.setAttribute("aria-valuetext", 'Flow time ' + time + ', step ' + step + ' of ' + steps);
      document.getElementById("flow-time").textContent = 'τ = ' + time + ' · ' + step + '/' + steps;
      updateTraining();
      updatePlan();
      play.textContent = timer !== null ? "Pause" : step === steps ? "Replay" : "Play";
      const note = step === 0 ? "Both drafts start with noise. The human example supplies the arrow on the left. The model predicts the arrow on the right."
        : step === steps ? "The left path has reached the recorded push. The right path is the model’s finished proposal. Its first dot is the command sent in the replay below."
        : "The mint arrow shows one solver step for dot " + (dot + 1) + ". The training pair follows a straight line. The model chooses a fresh direction at every step.";
      document.getElementById("flow-caption").textContent = note;
    }
    function stop() {
      window.clearInterval(timer);
      timer = null;
    }
    picker.addEventListener("change", () => choose(Number(picker.value)));
    slider.addEventListener("pointerdown", () => { stop(); paint(); });
    slider.addEventListener("input", () => { stop(); step = Number(slider.value); paint(); });
    play.addEventListener("click", () => {
      if (timer !== null) stop();
      else {
        if (step === steps) step = 0;
        timer = window.setInterval(() => {
          step++;
          if (step === steps) stop();
          paint();
        }, 750);
      }
      paint();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && timer !== null) { stop(); paint(); }
    });
    paint();
    workbench.hidden = false;
  }

  function compareSolvers({solverComparison, startTip, startBlock}) {
    const {referenceSteps, trials} = solverComparison;
    const reference = trials[referenceSteps];
    const lab = document.querySelector(".solver-lab");
    const svg = lab.querySelector("svg");
    const [bx, by, angle] = startBlock;
    svg.querySelector(".solver-block").setAttribute("transform",
      'translate(' + bx + ' ' + by + ') rotate(' + angle * 180 / Math.PI + ')');

    function draw(path, kind, isPlan) {
      const trail = isPlan ? path : [startTip, ...path];
      svg.querySelector(".solver-" + kind).setAttribute("points", coordinates(trail));
      const marks = svg.querySelector(kind === "trial" ? ".solver-selected-marks" : ".solver-reference-marks");
      marks.replaceChildren();
      const ends = isPlan ? path : path.filter((_, index) => (index + 1) % 10 === 0);
      ends.forEach((point, i) => {
        const radius = isPlan ? 1.05 : .65;
        position(circle(marks, i === ends.length - 1 ? radius * 1.7 : radius), point);
      });
    }

    function distance(a, b) {
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    function render() {
      const count = Number(lab.querySelector("input[name=solver-count]:checked").value);
      const trial = trials[count];
      const view = lab.querySelector("input[name=solver-view]:checked").value;
      const isPlan = view === "plan";
      const meanGap = trial.plan.reduce((sum, point, i) =>
        sum + distance(point, reference.plan[i]), 0) / trial.plan.length;
      const tipGap = distance(trial.fingertip.at(-1), reference.fingertip.at(-1));
      const label = count === 1 ? '1 update' : count + ' updates';
      svg.setAttribute("viewBox", isPlan ? "299 232 142 89" : "351 278 85 53.125");
      svg.setAttribute("aria-label", isPlan
        ? 'Planned destinations with ' + label + ' and the 64-update reference. Average gap ' + meanGap.toFixed(2) + ' units.'
        : 'Fingertip paths over eight controller moves. End positions differ by ' + tipGap.toFixed(2) + ' units.');
      draw(trial[view], "trial", isPlan);
      draw(reference[view], "reference", isPlan);
      document.getElementById("solver-key").textContent = label;
      document.getElementById("solver-size").textContent = count === 1 ? "1" : "1/" + count;
      document.getElementById("solver-command-gap").textContent = meanGap.toFixed(2) + " units";
      document.getElementById("solver-tip-gap").textContent = tipGap.toFixed(2) + " units";
      document.getElementById("solver-caption").textContent = isPlan
        ? "Each dot is a finished command. Compare the shape of all 16 destinations against the dashed reference plan."
        : "Each dot marks the end of a controller move. The larger dots show where the fingertips ended after 0.8 seconds. The gray outline shows the block at the start.";
    }
    lab.addEventListener("change", render);
    render();
    lab.hidden = false;
  }

  async function loadLesson() {
    const response = await fetch("./flow/trace.json");
    if (!response.ok) throw new Error("Trace unavailable");
    const trace = await response.json();
    teach(trace);
    initPairedReplay(trace, 1);
    compareSolvers(trace);
    initTrainingDistribution(trace.trainingDistribution);
    status.hidden = true;
  }
  loadLesson().catch(() => {
    status.textContent = "The recorded diagrams could not load. Reload the page to try again, or download the trace under “Reproduce this push.”";
  });
})();
