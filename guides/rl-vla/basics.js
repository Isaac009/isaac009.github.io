/* Lesson 1: drive the robot yourself, then replay the course's Q-learning run. */
(() => {
  const { World, drawWorld, arrow } = RLV;
  const MOVES = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];   // pad order

  // ---------------------------------------------------------------- be the policy
  async function playLab() {
    const lab = document.getElementById("play-lab");
    if (!lab) return;
    const layouts = await RLV.load("layouts.json");
    lab.hidden = false;
    const svg = document.getElementById("play-world"), select = document.getElementById("play-task");
    const pad = document.getElementById("play-pad"), log = document.getElementById("play-log");
    layouts.forEach((l, i) => select.add(new Option(`Task ${i + 1}: ${l.text}`, i)));
    let world, ret, timer = null;
    const buttons = MOVES.map(([dx, dy]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = arrow(dx, dy);
      b.setAttribute("aria-label", dx || dy ? `Move ${[dy < 0 ? "up" : dy > 0 ? "down" : "", dx < 0 ? "left" : dx > 0 ? "right" : ""].filter(Boolean).join(" and ")}` : "Stay");
      b.addEventListener("click", () => { stop(); move(dx, dy); });
      pad.appendChild(b);
      return b;
    });
    function stop() { clearInterval(timer); timer = null; }
    function reset() {
      stop();
      world = new World(layouts[+select.value]);
      ret = 0;
      log.replaceChildren();
      render();
    }
    function move(dx, dy) {
      if (world.done) return;
      const r = world.step(dx, dy);
      ret += r;
      const li = document.createElement("li");
      li.textContent = `move ${world.t}: ${arrow(dx, dy)}  reward ${r}${world.done ? `  (${RLV.outcomeLabel[world.outcome].toLowerCase()})` : ""}`;
      log.prepend(li);
      render();
    }
    function render() {
      drawWorld(svg, world, { path: world.path });
      document.getElementById("play-instr").textContent = `“${world.text}”`;
      document.getElementById("play-caption").textContent = "Touching any object ends the episode. Only the one named in the instruction pays.";
      document.getElementById("play-t").textContent = `${world.t} / ${world.maxSteps}`;
      document.getElementById("play-return").textContent = ret;
      const status = document.getElementById("play-status");
      if (!world.done) status.textContent = world.t ? "No reward yet. Rewards only arrive at the end." : "Pick a move. The robot can’t leave the table.";
      else status.innerHTML = `<span class="rlv-outcome ${world.outcome}">${RLV.outcomeLabel[world.outcome]}</span> ` +
        (world.outcome === "success" ? `The single reward of the episode arrived on move ${world.t}.` : "The episode ended with a return of 0.");
      buttons.forEach(b => (b.disabled = world.done));
    }
    function watch(chooser) {
      reset();
      timer = setInterval(() => {
        if (world.done) return stop();
        const [dx, dy] = chooser();
        move(dx, dy);
      }, 380);
    }
    let seed = 1;
    document.getElementById("play-random").addEventListener("click", () => {
      const rng = RLV.rng(seed++ * 7919);
      watch(() => MOVES[Math.floor(rng() * 9)]);
    });
    document.getElementById("play-expert").addEventListener("click", () => {
      const rng = RLV.rng(seed++);
      watch(() => world.expertMove(rng));
    });
    document.getElementById("play-reset").addEventListener("click", reset);
    select.addEventListener("change", reset);
    reset();
  }

  // ---------------------------------------------------------------- Q-learning replay
  async function qLab() {
    const lab = document.getElementById("q-lab");
    if (!lab) return;
    const data = await RLV.load("qlearning.json");
    lab.hidden = false;
    const world = new World(data.layout), svg = document.getElementById("q-world"), slider = document.getElementById("q-snap");
    slider.max = data.snapshots.length - 1;
    let selected = data.worked.s;
    document.getElementById("q-instr").textContent = `“${data.layout.text}”`;

    const greedyRun = q => {
      const w = new World(data.layout);
      while (!w.done) {
        const row = q[w.agent[1] * 8 + w.agent[0]];
        const [dx, dy] = RLV.jointToMove(row.indexOf(Math.max(...row)));
        w.step(dx, dy);
      }
      return w;
    };
    const chartDraw = RLV.lineChart(document.getElementById("q-chart"), () => {
      const snap = data.snapshots[+slider.value];
      return {
        series: [{ points: data.success_per_50.map((v, i) => [(i + 1) * 50, v]), cls: "s1" }],
        xMax: 3000, xTicks: [0, 500, 1000, 1500, 2000, 2500, 3000], xLabel: "Episodes played",
        yLabel: "Success rate", ariaLabel: "Success rate of Q-learning over 3,000 episodes, rising from about 25% to 100%",
        band: [Math.max(0, snap.episode - 25), Math.min(3000, snap.episode + 25)],
      };
    });

    function render() {
      const snap = data.snapshots[+slider.value], q = snap.q;
      const view = lab.querySelector("[name=q-view]:checked").value;
      const V = q.map(row => Math.max(...row));
      const arrows = q.map(row => {
        const m = Math.max(...row);
        if (m <= 0) return "";
        return arrow(...RLV.jointToMove(row.indexOf(m)));
      });
      const maxVisits = Math.max(1, ...snap.visits);
      const heat = view === "value" ? V : snap.visits.map(v => Math.log1p(v) / Math.log1p(maxVisits));
      const labels = view === "value" ? V.map(v => (v > 0 ? v.toFixed(2) : "")) : snap.visits.map(v => String(v));
      const run = greedyRun(q);
      drawWorld(svg, world, { heat, heatLabels: labels, arrows, highlight: selected, path: run.path });
      document.getElementById("q-snap-value").textContent = `${snap.episode.toLocaleString("en-US")} episodes`;
      document.getElementById("q-caption").textContent = view === "value"
        ? "Brighter = higher value. Numbers are V(s). The white line is the greedy run from the start."
        : "Brighter = visited more often. Numbers count visits to each cell.";
      document.getElementById("q-heading").textContent = snap.episode ? `After ${snap.episode.toLocaleString("en-US")} episodes` : "Before any episode";
      document.getElementById("q-eps").textContent = snap.episode ? snap.epsilon.toFixed(2) : "1.00";
      document.getElementById("q-visited").textContent = `${snap.visits.filter(v => v > 0).length} of 64`;
      const block = snap.episode ? data.success_per_50[Math.min(59, Math.ceil(snap.episode / 50) - 1)] : null;
      document.getElementById("q-success").textContent = block == null ? "–" : RLV.pct(block);
      document.getElementById("q-greedy").textContent = `${RLV.outcomeLabel[run.outcome]}${run.outcome === "success" ? `, ${run.t} moves` : ""}`;
      // the selected cell's nine Q-values, laid out like the moves they stand for
      const x = selected % 8, y = Math.floor(selected / 8), occupant = world.objectAt(x, y);
      document.getElementById("q-cell-title").textContent = occupant >= 0
        ? `Cell (${x}, ${y}) holds the ${RLV.objectName(world.objects[occupant])}. The episode ends there, so its Q-values are never updated.`
        : `Q-values in cell (${x}, ${y}). Each entry sits where its move would take the robot.`;
      const table = document.getElementById("q-cell");
      table.replaceChildren();
      if (occupant < 0) for (const dy of [-1, 0, 1]) {
        const tr = table.insertRow();
        for (const dx of [-1, 0, 1]) {
          const v = q[selected][RLV.moveToJoint(dx, dy)], td = tr.insertCell();
          td.className = "rlv-num";
          td.textContent = `${arrow(dx, dy)} ${v.toFixed(3)}`;
          if (v === Math.max(...q[selected]) && v > 0) td.style.fontWeight = 700;
        }
      }
      chartDraw();
    }
    svg.addEventListener("click", e => {
      const cell = RLV.cellFromEvent(svg, e);
      if (cell) { selected = cell[1] * 8 + cell[0]; render(); }
    });
    lab.addEventListener("input", render);
    render();
  }

  playLab();
  qLab();
})();
