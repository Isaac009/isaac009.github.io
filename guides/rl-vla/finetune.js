/* Lesson 5: roll out a real GRPO group, chart the runs, and compare four checkpoints task by task. */
(() => {
  const NAMES = { vla_bc: "Imitation only", vla_ppo_from_bc: "Imitation + PPO", vla_grpo_from_bc: "Imitation + GRPO", vla_ppo_from_scratch: "PPO from scratch" };
  const COLOR = { success: "#2d8a63", wrong_object: "#d0602e", timeout: "#8d968d" };

  // ---------------------------------------------------------------- GRPO group
  const lab = document.getElementById("grpo-lab");
  if (lab) (async () => {
    const layouts = await RLV.load("layouts.json");
    const taskSel = document.getElementById("grpo-task"), temp = document.getElementById("grpo-temp"), svg = document.getElementById("grpo-world");
    const rollBtn = document.getElementById("grpo-roll"), status = document.getElementById("grpo-status");
    layouts.forEach((l, i) => taskSel.add(new Option(`Task ${i + 1}: ${l.text}`, i)));
    taskSel.value = "12";
    let model = null, attempts = [], rewards = new Array(8).fill(null), busy = false;
    const holder = document.getElementById("grpo-attempts");
    const cells = rewards.map((_, i) => {
      const wrap = document.createElement("div");
      wrap.className = "rlv-attempt";
      wrap.innerHTML = `<button type="button" aria-pressed="false"></button><div class="rlv-adv"><i></i></div><strong></strong><small>attempt ${i + 1}</small>`;
      wrap.querySelector("button").addEventListener("click", () => {
        if (busy) return;
        rewards[i] = rewards[i] === 1 ? 0 : 1;
        renderGroup();
      });
      holder.appendChild(wrap);
      return wrap;
    });
    lab.hidden = false;

    function bars(holderEl, probs, labels) {
      holderEl.replaceChildren();
      probs.forEach((p, k) => {
        const row = document.createElement("div");
        row.className = "rlv-bar";
        row.innerHTML = `<span>${labels[k]}</span><i><b style="width:${(100 * p).toFixed(1)}%"></b></i><strong>${(100 * p).toFixed(1)}%</strong>`;
        holderEl.appendChild(row);
      });
    }
    function renderWorld() {
      const layout = layouts[+taskSel.value], T = +temp.value, world = new RLV.World(layout);
      document.getElementById("grpo-title").textContent = `“${layout.text}”`;
      document.getElementById("grpo-temp-value").textContent = T.toFixed(1);
      document.getElementById("grpo-t2").textContent = T.toFixed(1);
      RLV.drawWorld(svg, world, {
        showTarget: true,
        ghostPaths: attempts.map(w => ({ path: w.path, cls: w.outcome === "success" ? "rlv-ghost-b" : "rlv-ghost-a" })),
      });
      document.getElementById("grpo-caption").textContent = attempts.length
        ? "Dashed teal paths succeeded. Solid orange paths failed. Identical attempts overlap."
        : "Press “Roll out 8 attempts” to sample the imitation checkpoint eight times on this task.";
      if (!model) return;
      const { logits } = model.forward(world), pdx = RLV.softmax(logits[0], T), pdy = RLV.softmax(logits[1], T);
      bars(document.getElementById("grpo-dx"), pdx, ["dx −1 ←", "dx 0", "dx +1 →"]);
      bars(document.getElementById("grpo-dy"), pdy, ["dy −1 ↑", "dy 0", "dy +1 ↓"]);
      let same = 0;
      for (const a of pdx) for (const b of pdy) same += (a * b) ** 8;
      document.getElementById("grpo-agree").textContent =
        `Chance that all 8 attempts take the same first move: ${RLV.pct(same, same < 0.1 ? 1 : 0)}. Lower the temperature and watch it rise.`;
    }
    function renderGroup() {
      const known = rewards.every(r => r !== null);
      const mean = known ? rewards.reduce((a, b) => a + b, 0) / 8 : 0;
      const std = known ? Math.sqrt(rewards.reduce((s, r) => s + (r - mean) ** 2, 0) / 8) : 0;
      const adv = rewards.map(r => (known ? (r - mean) / (std + 1e-6) : 0));
      cells.forEach((cell, i) => {
        const b = cell.querySelector("button");
        b.setAttribute("aria-pressed", String(rewards[i] === 1));
        b.textContent = rewards[i] === null ? "?" : rewards[i] === 1 ? "R = 1" : "R = 0";
        b.setAttribute("aria-label", rewards[i] === null ? `Attempt ${i + 1}: not rolled out yet` : `Attempt ${i + 1}: reward ${rewards[i]}. Click to flip.`);
        const bar = cell.querySelector("i"), h = Math.min(50, Math.abs(adv[i]) / 2.7 * 50);
        bar.className = adv[i] < 0 ? "neg" : "";
        bar.style.height = `${h}%`;
        bar.style.top = adv[i] < 0 ? "50%" : `${50 - h}%`;
        cell.querySelector("strong").textContent = known ? RLV.signed(adv[i]) : "";
      });
      const summary = document.getElementById("grpo-summary");
      if (!known) { summary.textContent = "Roll out a group to fill in the rewards, or click the attempts to set them yourself."; return; }
      const wins = rewards.filter(r => r === 1).length;
      summary.innerHTML = `<span>Successes <strong>${wins} / 8</strong></span><span>Mean ${mean.toFixed(3)}</span><span>Std ${std.toFixed(3)}</span><span>` +
        (std === 0
          ? `<strong>Not useful.</strong> Every attempt ${wins ? "succeeded" : "failed"}, so every advantage is 0. Dynamic sampling would discard this group and roll out another.`
          : `<strong>Useful.</strong> Successes get ${RLV.signed(adv[rewards.indexOf(1)])}, failures ${RLV.signed(adv[rewards.indexOf(0)])}. Every move of an attempt shares its advantage.`) + "</span>";
    }
    async function rollOut() {
      if (!model || busy) return;
      busy = true;
      rollBtn.disabled = true;
      attempts = [];
      rewards = new Array(8).fill(null);
      renderGroup();
      const T = +temp.value, layout = layouts[+taskSel.value];
      for (let i = 0; i < 8; i++) {
        status.textContent = `Sampling attempt ${i + 1} of 8…`;
        await new Promise(r => setTimeout(r, 30));
        const w = RLV.playEpisode(model, new RLV.World(layout), { greedy: false, temperature: T });
        attempts.push(w);
        rewards[i] = w.outcome === "success" ? 1 : 0;
        renderWorld();
      }
      renderGroup();
      status.textContent = `Imitation checkpoint · T = ${T.toFixed(1)}`;
      busy = false;
      rollBtn.disabled = false;
    }
    function resetGroup() { attempts = []; rewards = new Array(8).fill(null); renderWorld(); renderGroup(); }
    rollBtn.addEventListener("click", rollOut);
    taskSel.addEventListener("change", resetGroup);
    temp.addEventListener("input", () => { renderWorld(); });
    temp.addEventListener("change", () => { if (attempts.length) resetGroup(); });
    renderWorld();
    renderGroup();
    try {
      model = await RLV.TinyVLA.load("vla_bc");
      status.textContent = "Imitation checkpoint · ready";
      renderWorld();
    } catch (err) { status.textContent = "Could not load the weights."; rollBtn.disabled = true; }
  })();

  // ---------------------------------------------------------------- runs chart
  const fig = document.getElementById("ft-chart-fig");
  if (fig) Promise.all(["ppo_from_bc_log.json", "grpo_from_bc_log.json", "ppo_from_scratch_log.json"].map(RLV.load)).then(([ppo, grpo, scratch]) => {
    fig.hidden = false;
    const pts = log => log.episodes.map((e, i) => [e, log.eval_success[i]]);
    RLV.lineChart(document.getElementById("ft-chart"), () => ({
      series: [{ points: pts(ppo), cls: "s1", marks: true }, { points: pts(grpo), cls: "s2", marks: true }, { points: pts(scratch), cls: "s3", marks: true }],
      xMax: 40000, xTicks: [0, 10000, 20000, 30000, 40000], xLabel: "RL episodes played", yLabel: "Greedy test success",
      hlines: [{ y: 0.484, label: "imitation start 48.4%" }],
      ariaLabel: "PPO from imitation rises from 48% to about 80% in 19,200 episodes. GRPO rises to 61% in 39,680. PPO from scratch stays below 10%.",
    }));
  });

  // ---------------------------------------------------------------- four policies, task by task
  const cmp = document.getElementById("cmp-lab");
  if (cmp) RLV.load("layouts.json").then(layouts => {
    cmp.hidden = false;
    const selA = document.getElementById("cmp-a"), selB = document.getElementById("cmp-b"), grid = document.getElementById("cmp-grid"), svg = document.getElementById("cmp-world");
    for (const sel of [selA, selB]) for (const [k, v] of Object.entries(NAMES)) sel.add(new Option(v, k));
    selA.value = "vla_bc";
    selB.value = "vla_ppo_from_bc";
    let selected = 12;
    const buttons = layouts.map((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = i + 1;
      b.addEventListener("click", () => { selected = i; render(); });
      grid.appendChild(b);
      return b;
    });
    // totals over the 48 tasks
    const body = document.querySelector("#cmp-table tbody");
    for (const [k, v] of Object.entries(NAMES)) {
      const count = o => layouts.filter(l => l.greedy[k].outcome === o).length;
      body.insertAdjacentHTML("beforeend", `<tr><th scope="row">${v}</th><td class="rlv-num">${count("success")}</td><td class="rlv-num">${count("wrong_object")}</td><td class="rlv-num">${count("timeout")}</td></tr>`);
    }
    function render() {
      const a = selA.value, b = selB.value, layout = layouts[selected];
      buttons.forEach((btn, i) => {
        const oa = layouts[i].greedy[a].outcome, ob = layouts[i].greedy[b].outcome;
        btn.style.background = `linear-gradient(90deg, ${COLOR[oa]} 50%, ${COLOR[ob]} 50%)`;
        btn.setAttribute("aria-pressed", String(i === selected));
        btn.setAttribute("aria-label", `Task ${i + 1}: ${NAMES[a]} ${RLV.outcomeLabel[oa].toLowerCase()}, ${NAMES[b]} ${RLV.outcomeLabel[ob].toLowerCase()}`);
      });
      const ga = layout.greedy[a], gb = layout.greedy[b];
      document.getElementById("cmp-title").textContent = `Task ${selected + 1}: “${layout.text}”`;
      RLV.drawWorld(svg, new RLV.World(layout), { showTarget: true, ghostPaths: [{ path: ga.path, cls: "rlv-ghost-a" }, { path: gb.path, cls: "rlv-ghost-b" }] });
      const steps = g => (g.outcome === "timeout" ? "20 moves" : `${g.path.length - 1} moves`);
      document.getElementById("cmp-caption").textContent =
        `Solid orange: ${NAMES[a]}, ${RLV.outcomeLabel[ga.outcome].toLowerCase()} after ${steps(ga)}. Dashed teal: ${NAMES[b]}, ${RLV.outcomeLabel[gb.outcome].toLowerCase()} after ${steps(gb)}.`;
      const fixed = layouts.filter(l => l.greedy[a].outcome !== "success" && l.greedy[b].outcome === "success").length;
      const broke = layouts.filter(l => l.greedy[a].outcome === "success" && l.greedy[b].outcome !== "success").length;
      const fixedLoops = layouts.filter(l => l.greedy[a].outcome === "timeout" && l.greedy[b].outcome === "success").length;
      document.getElementById("cmp-reading").textContent = a === b
        ? "Choose two different checkpoints to compare them."
        : `${NAMES[b]} solves ${fixed} tasks that ${NAMES[a]} fails (${fixedLoops} of them were timeouts) and fails ${broke} that ${NAMES[a]} solves. Totals count the first 48 of the 500 test tasks.`;
    }
    selA.addEventListener("change", render);
    selB.addEventListener("change", render);
    render();
  });
})();
