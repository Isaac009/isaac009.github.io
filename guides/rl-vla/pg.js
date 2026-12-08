/* Lesson 2: what a baseline does to one batch, and the course's REINFORCE learning curves. */
(() => {
  // ---------------------------------------------------------------- baseline lab
  const lab = document.getElementById("baseline-lab");
  if (lab) {
    lab.hidden = false;
    const success = [false, true, false, false, false, true, false, false];
    const holder = document.getElementById("bl-attempts");
    const cells = success.map((_, i) => {
      const wrap = document.createElement("div");
      wrap.className = "rlv-attempt";
      wrap.innerHTML = `<button type="button" aria-pressed="false"></button><div class="rlv-adv"><i></i></div><strong></strong><small>try ${i + 1}</small>`;
      wrap.querySelector("button").addEventListener("click", () => { success[i] = !success[i]; render(); });
      holder.appendChild(wrap);
      return wrap;
    });
    function render() {
      const shift = +document.getElementById("bl-shift").value;
      const mode = lab.querySelector("[name=bl-mode]:checked").value;
      document.getElementById("bl-shift-value").textContent = `+${shift.toFixed(1)}`;
      const G = success.map(s => (s ? 1 : 0) + shift), mean = G.reduce((a, b) => a + b, 0) / G.length;
      const w = mode === "raw" ? G : G.map(g => g - mean);
      const scale = Math.max(1, ...w.map(Math.abs));
      cells.forEach((cell, i) => {
        const b = cell.querySelector("button");
        b.setAttribute("aria-pressed", String(success[i]));
        b.textContent = success[i] ? "success" : "failure";
        b.setAttribute("aria-label", `Try ${i + 1}: ${success[i] ? "success" : "failure"}, return ${G[i].toFixed(1)}. Click to switch.`);
        const bar = cell.querySelector("i"), h = Math.abs(w[i]) / scale * 50;
        bar.className = w[i] < 0 ? "neg" : "";
        bar.style.height = `${h}%`;
        bar.style.top = w[i] < 0 ? "50%" : `${50 - h}%`;
        cell.querySelector("strong").textContent = RLV.signed(w[i]);
      });
      const nS = success.filter(Boolean).length, wS = w[success.indexOf(true)], wF = w[success.indexOf(false)];
      let verdict;
      if (nS === 0 || nS === 8) verdict = mode === "raw"
        ? (shift ? "Every try has the same positive weight, so every action is pushed up equally: pure noise." : nS ? "Every try succeeded, so every action is pushed up equally." : "Nothing succeeded and every weight is zero: no update.")
        : "Every try scored the same, so every weight is zero. The batch teaches nothing.";
      else if (mode === "raw" && shift > 0) verdict = `All eight tries are pushed up. Successes get ${RLV.fmt(wS, 1)}, failures ${RLV.fmt(wF, 1)}: the signal is the small difference between them.`;
      else if (mode === "raw") verdict = "Successes are pushed up and failures are left alone. Shift the returns to see what happens when failures also score.";
      else verdict = `Successes are pushed up (${RLV.signed(wS)}) and failures pushed down (${RLV.signed(wF)}). The shift no longer matters.`;
      document.getElementById("bl-summary").innerHTML = `<span>Batch mean return <strong>${mean.toFixed(2)}</strong></span><span>${verdict}</span>`;
    }
    lab.addEventListener("input", render);
    render();
  }

  // ---------------------------------------------------------------- learning curves
  const fig = document.getElementById("pg-chart-fig");
  if (fig) RLV.load("reinforce_log.json").then(log => {
    fig.hidden = false;
    const xs = log.episodes;
    const mean = runs => runs[0].map((_, i) => runs.reduce((s, r) => s + r[i], 0) / runs.length);
    const pts = ys => RLV.movingAverage(ys, 10).map((y, i) => [xs[i], y]);
    const draw = RLV.lineChart(document.getElementById("pg-chart"), () => {
      const view = fig.querySelector("[name=pg-view]:checked").value;
      const series = view === "mean"
        ? [{ points: pts(mean(log.results["no baseline"])), cls: "s1" }, { points: pts(mean(log.results["mean baseline"])), cls: "s2" }]
        : [...log.results["no baseline"].map(r => ({ points: pts(r), cls: "s1" })), ...log.results["mean baseline"].map(r => ({ points: pts(r), cls: "s2" }))];
      return { series, xMax: 19200, xTicks: [0, 4000, 8000, 12000, 16000], xLabel: "Episodes played",
        yLabel: "Training success", hlines: [{ y: 0.153, label: "random agent 15%" }],
        ariaLabel: "REINFORCE training success. Both versions stay near 15% for about 2,500 episodes, then rise to about 95%." };
    });
    fig.addEventListener("input", draw);
  });
})();
