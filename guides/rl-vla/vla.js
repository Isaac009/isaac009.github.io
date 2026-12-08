/* Lesson 4: the action tokenizer, the trained TinyVLA running live, and the imitation loss curves. */
(() => {
  // ---------------------------------------------------------------- tokenizer
  const tokLab = document.getElementById("tok-lab");
  if (tokLab) {
    tokLab.hidden = false;
    const LOW = -11.6888722744822, HIGH = 11.735907641693289;   // dz range in mm, 1st and 99th percentiles
    const svg = document.getElementById("tok-strip");
    function render() {
      const v = +document.getElementById("tok-value").value, n = +tokLab.querySelector("[name=tok-bins]:checked").value;
      const width = (HIGH - LOW) / n, clipped = Math.min(HIGH, Math.max(LOW, v));
      const bin = Math.min(n - 1, Math.max(0, Math.floor((clipped - LOW) / width))), centre = LOW + (bin + 0.5) * width;
      document.getElementById("tok-value-out").textContent = `${RLV.signed(v)} mm`;
      document.getElementById("tok-bin").textContent = `${bin} of 0–${n - 1}`;
      document.getElementById("tok-centre").textContent = `${RLV.signed(centre, 3)} mm`;
      document.getElementById("tok-error").textContent = `${Math.abs(v - centre).toFixed(3)} mm`;
      document.getElementById("tok-llm").textContent = n === 256 ? (31999 - bin).toLocaleString("en-US") : "needs 256 bins";
      let reading = `Each bin is ${width < 0.1 ? (width * 1000).toFixed(0) + " µm" : width.toFixed(2) + " mm"} wide. The robot executes the bin centre, so the error is at most half a bin.`;
      if (v !== clipped) reading = `${RLV.signed(v)} mm is outside the 1st–99th percentile range, so it is clipped into the ${bin === 0 ? "lowest" : "highest"} bin. Rare extremes are sacrificed to make the common range finer.`;
      document.getElementById("tok-reading").textContent = reading;
      // draw the strip
      const X = mm => 30 + (mm + 15) / 30 * 580;
      svg.replaceChildren();
      const el = RLV.el;
      el("line", { x1: X(LOW), x2: X(HIGH), y1: 52, y2: 52, class: "axis" }, svg);
      const every = n <= 64 ? 1 : n === 256 ? 16 : 64;
      for (let k = 0; k <= n; k += every) el("line", { x1: X(LOW + k * width), x2: X(LOW + k * width), y1: 42, y2: 62, class: "tick" }, svg);
      el("rect", { x: X(LOW + bin * width), y: 40, width: Math.max(2, X(LOW + (bin + 1) * width) - X(LOW + bin * width)), height: 24, class: "bin" }, svg);
      el("circle", { cx: X(centre), cy: 52, r: 4.5, class: "centre" }, svg);
      el("line", { x1: X(v), x2: X(v), y1: 30, y2: 74, class: "value" }, svg);
      for (const [mm, anchor] of [[LOW, "start"], [HIGH, "end"]]) el("text", { x: X(mm), y: 90, "text-anchor": anchor }, svg).textContent = `${RLV.signed(mm)} mm`;
      el("text", { x: X(v), y: 22, "text-anchor": "middle" }, svg).textContent = `token ${bin}`;
    }
    tokLab.addEventListener("input", render);
    render();
  }

  // ---------------------------------------------------------------- live TinyVLA
  const liveLab = document.getElementById("live-lab");
  if (liveLab) (async () => {
    const layouts = await RLV.load("layouts.json");
    const models = {};
    const getModel = name => (models[name] ||= RLV.TinyVLA.load(name));
    const svg = document.getElementById("live-world"), taskSel = document.getElementById("live-task"), modelSel = document.getElementById("live-model");
    const instrSet = document.getElementById("live-instr");
    layouts.forEach((l, i) => taskSel.add(new Option(`Task ${i + 1}`, i)));
    taskSel.value = liveLab.dataset.task || "0";
    if (liveLab.dataset.model) modelSel.value = liveLab.dataset.model;
    let world, model, timer = null;
    const status = document.getElementById("live-status");

    function buildInstructions() {
      const layout = layouts[+taskSel.value];
      instrSet.querySelectorAll("label").forEach(l => l.remove());
      layout.objects.forEach((o, j) => {
        const label = document.createElement("label");
        label.innerHTML = `<input type="radio" name="live-target" value="${j}"${j === 0 ? " checked" : ""}><span>${RLV.objectName(o)}</span>`;
        instrSet.appendChild(label);
      });
    }
    function newWorld() {
      clearInterval(timer);
      const layout = layouts[+taskSel.value], target = +liveLab.querySelector("[name=live-target]:checked").value;
      world = new RLV.World(layout, target);
      render();
    }
    function bars(holder, probs, chosen, labels) {
      holder.replaceChildren();
      probs.forEach((p, k) => {
        const row = document.createElement("div");
        row.className = "rlv-bar" + (k === chosen ? " chosen" : "");
        row.innerHTML = `<span>${labels[k]}</span><i><b style="width:${(100 * p).toFixed(1)}%"></b></i><strong>${(100 * p).toFixed(1)}%</strong>`;
        holder.appendChild(row);
      });
    }
    function render() {
      if (!model) return;
      const out = model.forward(world), layer = +liveLab.querySelector("[name=live-att]:checked").value;
      const pdx = RLV.softmax(out.logits[0]), pdy = RLV.softmax(out.logits[1]);
      const tdx = RLV.argmax(out.logits[0]), tdy = RLV.argmax(out.logits[1]);
      const dx = RLV.BINS[tdx], dy = RLV.BINS[tdy];
      let heat = null, share = null;
      if (layer >= 0) {
        const att = out.attention[layer], img = Array.from({ length: 64 }, (_, k) => (att[0][8 + k] + att[1][8 + k]) / 2);
        share = img.reduce((a, b) => a + b, 0);
        const max = Math.max(...img);
        heat = img.map(v => v / max);
      }
      RLV.drawWorld(svg, world, { path: world.path, showTarget: true, heat, marks: null });
      if (heat) svg.querySelectorAll(".rlv-heat").forEach(c => c.classList.add("att"));
      document.getElementById("live-title").textContent = `“${world.text}”`;
      document.getElementById("live-caption").textContent = layer >= 0
        ? `Brighter cells get more of the action tokens’ attention in layer ${layer + 1}. The dashed outline marks the named object.`
        : "The dashed outline marks the object the instruction names. Click an empty cell to move the robot there.";
      bars(document.getElementById("live-dx"), pdx, tdx, ["dx −1 ←", "dx 0", "dx +1 →"]);
      bars(document.getElementById("live-dy"), pdy, tdy, ["dy −1 ↑", "dy 0", "dy +1 ↓"]);
      const move = dx || dy ? RLV.arrow(dx, dy) : "stay";
      document.getElementById("live-next").textContent = world.done ? `${RLV.outcomeLabel[world.outcome]} after ${world.t} moves` : `Most likely move: ${move}`;
      const ldx = Math.log(pdx[tdx]), ldy = Math.log(pdy[tdy]), d = ldx + ldy > -0.01 ? 4 : 3;   // a 4th decimal for near-certain moves
      const lg = v => (v > -0.5 * 10 ** -d ? (0).toFixed(d) : RLV.fmt(v, d));
      document.getElementById("live-logp").textContent = `${lg(ldx)} + ${lg(ldy)} = ${lg(ldx + ldy)}`;
      const trained = modelSel.value.startsWith("vla_ppo");
      document.getElementById("live-value").textContent = trained ? out.value.toFixed(3) : "untrained";
      document.getElementById("live-t").textContent = `${world.t} / ${world.maxSteps}`;
      document.getElementById("live-att-share").textContent = share == null ? "turn on attention" : RLV.pct(share);
      let reading;
      if (world.done) reading = world.outcome === "success" ? "The named object was reached." : world.outcome === "timeout" ? "Twenty moves passed without touching anything: a timeout." : "The robot touched a decoy, the wrong object.";
      else if (!trained) reading = modelSel.value === "vla_bc"
        ? "The value head was never trained during imitation, so its number means nothing yet. Lesson 5 warms it up before PPO."
        : "GRPO needs no critic, so this checkpoint’s value head was never trained.";
      else reading = `The critic expects a discounted return of ${out.value.toFixed(2)} from here. A value of 1 would mean certain success on the very next move.`;
      document.getElementById("live-reading").textContent = reading;
      document.getElementById("live-step").disabled = world.done;
      document.getElementById("live-play").disabled = world.done;
      return [dx, dy];
    }
    function step() {
      if (world.done) return clearInterval(timer);
      const out = model.forward(world);
      world.step(RLV.BINS[RLV.argmax(out.logits[0])], RLV.BINS[RLV.argmax(out.logits[1])]);
      render();
    }
    async function loadModel() {
      status.textContent = "Loading weights…";
      model = await getModel(modelSel.value);
      status.textContent = `${modelSel.options[modelSel.selectedIndex].text} · greedy`;
      render();
    }
    svg.addEventListener("click", e => {
      const cell = RLV.cellFromEvent(svg, e);
      if (!cell || world.objectAt(...cell) >= 0) return;
      clearInterval(timer);
      world.reset(cell);
      render();
    });
    document.getElementById("live-step").addEventListener("click", () => { clearInterval(timer); step(); });
    document.getElementById("live-play").addEventListener("click", () => { clearInterval(timer); timer = setInterval(step, 320); });
    document.getElementById("live-reset").addEventListener("click", newWorld);
    taskSel.addEventListener("change", () => { buildInstructions(); newWorld(); });
    instrSet.addEventListener("change", newWorld);
    modelSel.addEventListener("change", loadModel);
    liveLab.querySelectorAll("[name=live-att]").forEach(r => r.addEventListener("change", render));
    buildInstructions();
    world = new RLV.World(layouts[+taskSel.value]);
    liveLab.hidden = false;
    try { await loadModel(); } catch (err) { status.textContent = "Could not load the weights."; }
  })();

  // ---------------------------------------------------------------- imitation curves
  const fig = document.getElementById("bc-chart-fig");
  if (fig) RLV.load("bc_log.json").then(log => {
    fig.hidden = false;
    RLV.lineChart(document.getElementById("bc-chart"), () => ({
      series: [{ points: log.step.map((s, i) => [s, log.train_loss[i]]), cls: "s1" }, { points: log.step.map((s, i) => [s, log.val_loss[i]]), cls: "s2" }],
      xMax: 3000, xTicks: [0, 500, 1000, 1500, 2000, 2500, 3000], xLabel: "Gradient steps", yMax: 1.4,
      yTicks: [0, .35, .7, 1.05, 1.4], yFormat: v => v.toFixed(2), yLabel: "Loss",
      ariaLabel: "Training loss falls to 0.04 while validation loss bottoms out near 0.62 around step 1,100 and rises to 1.27.",
    }));
    const best = log.val_loss.indexOf(Math.min(...log.val_loss));
    document.getElementById("bc-chart-note").textContent =
      `Validation loss is lowest (${log.val_loss[best].toFixed(2)}) at step ${log.step[best].toLocaleString("en-US")}, then climbs to ${log.val_loss.at(-1).toFixed(2)}. ` +
      `Greedy success on 300 new tasks still rose: ${log.eval_step.map((s, i) => `${RLV.pct(log.eval_success[i])} at ${s.toLocaleString("en-US")}`).join(", ")}.`;
  });
})();
