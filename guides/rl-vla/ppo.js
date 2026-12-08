/* Lesson 3: GAE on two real episodes, the clipped objective, and PPO against REINFORCE. */
(() => {
  // ---------------------------------------------------------------- GAE
  const gaeLab = document.getElementById("gae-lab");
  if (gaeLab) RLV.load("gae_episode.json").then(data => {
    gaeLab.hidden = false;
    const svg = document.getElementById("gae-world"), body = document.querySelector("#gae-table tbody");
    const order = ["success", "wrong_object"];
    const episodes = order.map(k => data.episodes.find(e => e.kind === k));
    function render() {
      const ep = episodes[+gaeLab.querySelector("[name=gae-ep]:checked").value];
      const lam = +document.getElementById("gae-lambda").value, gamma = data.gamma, T = ep.values.length;
      document.getElementById("gae-lambda-value").textContent = lam.toFixed(2);
      const world = new RLV.World(ep.layout);
      document.getElementById("gae-title").textContent = `“${ep.layout.text}”`;
      RLV.drawWorld(svg, world, { path: ep.path });
      document.getElementById("gae-caption").textContent = ep.kind === "success"
        ? `Sampled by the PPO-tuned TinyVLA. It reached the ${RLV.objectName(ep.layout.objects[0])} in ${T} moves.`
        : `Sampled by the PPO-tuned TinyVLA. After ${T} moves it touched a decoy, the ${RLV.objectName(ep.layout.objects.find(o => o.pos[0] === ep.path[T][0] && o.pos[1] === ep.path[T][1]))}.`;
      const delta = ep.values.map((v, t) => ep.rewards[t] + gamma * (t + 1 < T ? ep.values[t + 1] : 0) - v);
      const adv = new Array(T);
      let running = 0;
      for (let t = T - 1; t >= 0; t--) adv[t] = running = delta[t] + gamma * lam * running;
      body.replaceChildren();
      const cls = v => (v > 0.005 ? "rlv-pos" : v < -0.005 ? "rlv-neg" : "");
      for (let t = 0; t < T; t++) {
        const tr = body.insertRow();
        const [x0, y0] = ep.path[t], [x1, y1] = ep.path[t + 1];
        tr.innerHTML = `<td>${t}</td><td>${RLV.arrow(x1 - x0, y1 - y0)}</td><td class="rlv-num">${ep.rewards[t]}</td><td class="rlv-num">${ep.values[t].toFixed(3)}</td>` +
          `<td class="rlv-num ${cls(delta[t])}">${RLV.signed(delta[t], 3)}</td><td class="rlv-num ${cls(adv[t])}">${RLV.signed(adv[t], 3)}</td>`;
      }
      let reading;
      if (ep.kind === "success") reading = lam === 0
        ? `With λ = 0 each move is judged only by its own one-step surprise. The last move earns the most: the critic expected ${ep.values[T - 1].toFixed(2)} and got 1.`
        : `The critic already expected success (V rises from ${ep.values[0].toFixed(2)} to ${ep.values[T - 1].toFixed(2)}), so the advantages are small and positive. Raise λ and the final surprise is shared with earlier moves.`;
      else reading = lam === 0
        ? `With λ = 0 only the last move is blamed: the critic expected ${ep.values[T - 1].toFixed(2)} and got 0. Earlier moves look fine.`
        : `The critic was confident until the last move. With λ = ${lam.toFixed(2)} the blame for touching the decoy flows back to the earlier moves that led there, shrinking by γλ = ${(gamma * lam).toFixed(2)} per step.`;
      document.getElementById("gae-reading").textContent = reading;
    }
    gaeLab.addEventListener("input", render);
    render();
  });

  // ---------------------------------------------------------------- clipping
  const clipLab = document.getElementById("clip-lab");
  if (clipLab) {
    clipLab.hidden = false;
    const read = () => ({ A: +clipLab.querySelector("[name=clip-sign]:checked").value, eps: +document.getElementById("clip-eps").value, rho: +document.getElementById("clip-rho").value });
    const L = (rho, A, eps) => Math.min(rho * A, Math.min(1 + eps, Math.max(1 - eps, rho)) * A);
    const draw = RLV.lineChart(document.getElementById("clip-chart"), () => {
      const { A, eps, rho } = read(), xs = Array.from({ length: 201 }, (_, i) => i / 100);
      return {
        series: [{ points: xs.map(x => [x, x * A]), cls: "s4 dash" }, { points: xs.map(x => [x, L(x, A, eps)]), cls: "s1" },
          { points: [[rho, L(rho, A, eps)]], cls: "now", marks: true, markRadius: 7 }],
        xMax: 2, xTicks: [0, 0.5, 1, 1.5, 2], xFormat: v => v.toFixed(1), xLabel: "Ratio ρ",
        yMin: A > 0 ? 0 : -2, yMax: A > 0 ? 2 : 0, yTicks: A > 0 ? [0, .5, 1, 1.5, 2] : [-2, -1.5, -1, -.5, 0], yFormat: v => RLV.fmt(v, 1),
        band: [1 - eps, 1 + eps], yLabel: "Objective",
        ariaLabel: A > 0 ? "For a positive advantage the objective rises with the ratio, then goes flat above 1 plus epsilon." : "For a negative advantage the objective is flat below 1 minus epsilon, then falls as the ratio grows.",
      };
    });
    function render() {
      const { A, eps, rho } = read();
      document.getElementById("clip-eps-value").textContent = eps.toFixed(2);
      document.getElementById("clip-rho-value").textContent = rho.toFixed(2);
      const clipped = Math.min(1 + eps, Math.max(1 - eps, rho));
      const flows = A > 0 ? rho <= 1 + eps : rho >= 1 - eps;
      const change = `${rho >= 1 ? "+" : "−"}${Math.abs(100 * (rho - 1)).toFixed(0)}%`;
      const verdict = flows
        ? `<strong>Gradient flows.</strong> The update keeps ${A > 0 ? "raising" : "lowering"} this action’s probability.`
        : `<strong>Gradient stops.</strong> The probability already changed by ${change}, past the ±${(100 * eps).toFixed(0)}% limit, so this batch stops pushing it.`;
      document.getElementById("clip-summary").innerHTML =
        `<span>ρA = ${RLV.fmt(rho * A)}</span><span>clip(ρ)A = ${RLV.fmt(clipped * A)}</span><span>min = <strong>${RLV.fmt(L(rho, A, eps))}</strong></span><span>${verdict}</span>`;
      draw();
    }
    clipLab.addEventListener("input", render);
    render();
  }

  // ---------------------------------------------------------------- PPO vs REINFORCE
  const fig = document.getElementById("ppo-chart-fig");
  if (fig) Promise.all([RLV.load("ppo_log.json"), RLV.load("reinforce_log.json")]).then(([ppo, rf]) => {
    fig.hidden = false;
    const mean = runs => runs[0].map((_, i) => runs.reduce((s, r) => s + r[i], 0) / runs.length);
    const curve = (log, runs) => RLV.movingAverage(mean(runs), 10).map((y, i) => [log.episodes[i], y]);
    const a = curve(ppo, ppo.results), b = curve(rf, rf.results["mean baseline"]);
    const cross = pts => (pts.find(([, y]) => y >= 0.9) || [NaN])[0];
    RLV.lineChart(document.getElementById("ppo-chart"), () => ({
      series: [{ points: b, cls: "s2" }, { points: a, cls: "s1" }],
      xMax: 19200, xTicks: [0, 4000, 8000, 12000, 16000], xLabel: "Episodes played", yLabel: "Training success",
      hlines: [{ y: 0.9, label: "90%" }],
      ariaLabel: "PPO reaches 90% training success after about 1,500 episodes; REINFORCE needs about 9,000.",
    }));
    document.getElementById("ppo-chart-note").textContent =
      `PPO first passes 90% after ${cross(a).toLocaleString("en-US")} episodes. REINFORCE needs ${cross(b).toLocaleString("en-US")}.`;
  });
})();
