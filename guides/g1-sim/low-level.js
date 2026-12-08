/* Lesson 2: a PD controller on the G1's right elbow, stepped like the simulator steps it.
   Physics: semi-implicit Euler at 5 ms with implicit joint damping (MuJoCo's Euler integrator),
   torque from the PD law evaluated once per step and clipped to the motor limit,
   gravity torque interpolated from a table computed with the MuJoCo model. */
(() => {
  const { fmt } = G1;
  const T_END = 1.5, Q0 = 0.3;

  async function pdLab() {
    const box = document.getElementById("pd-lab-box");
    if (!box) return;
    let P;
    try { P = await G1.load("pd.json"); } catch (e) { return G1.failed("pd-lab-box", e); }
    const I = P.inertia, b = P.damping, dt = P.sim_dt, limit = P.torque_limit;
    const gravityAt = q => {   // linear interpolation in the model's table
      const a = P.angles, g = P.gravity;
      if (q <= a[0]) return g[0];
      if (q >= a[a.length - 1]) return g[g.length - 1];
      let i = 1;
      while (a[i] < q) i++;
      const t = (q - a[i - 1]) / (a[i] - a[i - 1]);
      return g[i - 1] + t * (g[i] - g[i - 1]);
    };
    const $ = id => document.getElementById(id);
    const kpIn = $("pd-kp"), kdIn = $("pd-kd"), targetIn = $("pd-target"), preset = $("pd-preset");
    let view = "angle";

    function simulate() {
      const kp = +kpIn.value, kd = +kdIn.value, target = +targetIn.value;
      const ff = box.querySelector('input[name="pd-ff"]:checked').value === "1" ? -gravityAt(target) : 0;
      let q = Q0, dq = 0;
      const angle = [[0, Q0]], torque = [];
      let unstable = false, peak = 0;
      for (let k = 0; k < Math.round(T_END / dt); k++) {
        let tau = ff + kp * (target - q) - kd * dq;
        tau = G1.clamp(tau, -limit, limit);
        peak = Math.max(peak, Math.abs(tau));
        torque.push([k * dt, tau]);
        dq = (dq + dt * (tau + gravityAt(q)) / I) / (1 + dt * b / I);
        q += dt * dq;
        angle.push([(k + 1) * dt, q]);
        if (!isFinite(q) || Math.abs(q - target) > 4) { unstable = true; break; }
      }
      torque.push([angle[angle.length - 1][0], torque[torque.length - 1][1]]);
      return { kp, kd, target, ff, angle, torque, unstable, peak };
    }

    function metrics(r) {
      const move = r.target - Q0, a = r.angle;
      const tail = a.slice(-Math.round(0.2 / dt));
      const swing = Math.max(...tail.map(p => p[1])) - Math.min(...tail.map(p => p[1]));
      const settled = tail.reduce((s, p) => s + p[1], 0) / tail.length;
      let rise = null, over = 0;
      for (const [t, q] of a) {
        if (rise === null && Math.abs(move) > 1e-6 && (q - Q0) / move >= 0.9) rise = t;
        over = Math.max(over, (q - settled) * Math.sign(move || 1));   // beyond where it settles
      }
      const final = settled - r.target;
      const saturated = r.peak >= limit - 1e-6;
      // torque sign flips in the last 0.5 s: the signature of a damper too strong for the step
      const last = r.torque.slice(-Math.round(0.5 / dt));
      let flips = 0;
      for (let i = 1; i < last.length; i++) if (Math.sign(last[i][1]) !== Math.sign(last[i - 1][1]) && Math.abs(last[i][1]) > 5) flips++;
      const chatter = flips > last.length / 2;
      return { rise, over, final, swing, saturated, chatter };
    }

    const chart = $("pd-chart");
    let result;
    const draw = G1.lineChart(chart, () => {
      if (!result) return null;
      const deg = v => v * 180 / Math.PI;
      if (view === "angle") {
        const pts = result.angle.map(([t, q]) => [t, deg(q)]);
        const ys = pts.map(p => p[1]).concat([deg(result.target), deg(Q0)]);
        const lo = Math.max(-120, Math.floor((Math.min(...ys) - 8) / 20) * 20);
        const hi = Math.min(180, Math.ceil((Math.max(...ys) + 8) / 20) * 20);
        const ticks = [];
        for (let v = lo; v <= hi; v += (hi - lo) > 120 ? 40 : 20) ticks.push(v);
        return {
          series: [{ points: pts.map(([t, y]) => [t, G1.clamp(y, lo, hi)]), cls: "s1" }],
          hlines: [{ y: deg(result.target), label: `target ${fmt(deg(result.target), 0)}°` }],
          xMin: 0, xMax: T_END, xTicks: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], xFormat: v => `${v} s`,
          yMin: lo, yMax: hi, yTicks: ticks, yFormat: v => `${fmt(v, 0)}°`, xLabel: "Time after the new target",
          ariaLabel: "Elbow angle over time",
        };
      }
      return {
        series: [{ points: result.torque, cls: "s2" }],
        hlines: [{ y: limit, label: `motor limit ${limit} N·m` }, { y: -limit, label: "" }],
        xMin: 0, xMax: T_END, xTicks: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], xFormat: v => `${v} s`,
        yMin: -30, yMax: 30, yTicks: [-30, -20, -10, 0, 10, 20, 30], yFormat: v => `${fmt(v, 0)}`,
        xLabel: "Time after the new target (torque in N·m)", ariaLabel: "Motor torque over time",
      };
    });

    function update() {
      $("pd-kp-value").textContent = kpIn.value;
      $("pd-kd-value").textContent = (+kdIn.value).toFixed(1);
      $("pd-target-value").textContent = `${(+targetIn.value).toFixed(2)} rad (${fmt(+targetIn.value * 180 / Math.PI, 0)}°)`;
      result = simulate();
      const m = metrics(result);
      $("pd-key").innerHTML = view === "angle"
        ? '<li class="s1">Elbow angle</li><li class="s4 dash">Target</li>'
        : '<li class="s2">Torque sent to the motor</li><li class="s4 dash">±25 N·m limit</li>';
      const sagDeg = Math.abs(m.final) * 180 / Math.PI;
      $("pd-rise").textContent = m.rise === null ? "not reached" : `${(m.rise * 1000).toFixed(0)} ms`;
      $("pd-over").textContent = result.unstable ? "—" : `${fmt(m.over * 180 / Math.PI, 1)}°`;
      $("pd-error").textContent = result.unstable ? "—" : m.swing > 0.02 && !m.chatter ? `still swinging ±${fmt(m.swing * 90 / Math.PI, 1)}°` : `${fmt(sagDeg, 1)}°`;
      $("pd-peak").textContent = `${fmt(result.peak, 1)} N·m${m.saturated ? " (at the limit)" : ""}`;
      const dampRatio = result.kd * dt / I;
      let verdict, reading;
      if (result.unstable || m.chatter) {
        verdict = "Unstable: the torque chatters between the limits.";
        reading = `kd·dt/I = ${fmt(dampRatio, 2)}, above 2. Each 5 ms damping correction reverses the velocity instead of shrinking it, so the next one pushes back even harder. Only the ±25 N·m limit stops it, and the torque flips sign every step. Switch the plot to Motor torque to see it. The angle still creeps to the target because the flips average out. On hardware this would shake the gearbox. Lower kd below ${fmt(2 * I / dt, 1)}, or use a smaller time step.`;
      } else if (result.kp === 0) {
        verdict = "No spring: gravity wins.";
        reading = "With kp at zero nothing pulls the elbow toward its target, so gravity swings the forearm down to hang straight.";
      } else if (m.swing > 0.02) {
        verdict = "Still ringing after 1.5 s.";
        reading = "There is too little damping to absorb the spring’s energy. Each swing is only slightly smaller than the last. Raise kd.";
      } else if (m.over > 0.15 * Math.abs(result.target - Q0)) {
        verdict = "Fast, with a big overshoot.";
        reading = `It overshoots by ${fmt(m.over * 180 / Math.PI, 1)}° before settling. More damping trades a little speed for a cleaner stop.`;
      } else if (sagDeg > 3) {
        verdict = "Settled off the target.";
        reading = `Gravity pulls the forearm down with ${fmt(Math.abs(gravityAt(result.target)), 2)} N·m here. A spring of kp ${result.kp} has to be stretched about ${fmt(sagDeg, 1)}° to push back that hard. Raise kp or add the gravity feed-forward.`;
      } else {
        verdict = "Fast and accurate.";
        reading = result.ff !== 0
          ? `The feed-forward supplies the ${fmt(Math.abs(result.ff), 2)} N·m gravity needs, so the spring only corrects small errors and the final error is ${fmt(sagDeg, 2)}°.`
          : `It reaches 90% of the move in ${m.rise === null ? "—" : (m.rise * 1000).toFixed(0) + " ms"} and settles ${fmt(sagDeg, 1)}° off the target, where the spring’s pull balances gravity’s.`;
      }
      $("pd-verdict").textContent = verdict;
      $("pd-reading").textContent = reading;
      draw();
    }

    preset.addEventListener("change", () => {
      if (preset.value === "custom") return;
      const [kp, kd] = preset.value.split(",").map(Number);
      kpIn.value = kp;
      kdIn.value = kd;
      update();
    });
    for (const input of [kpIn, kdIn]) G1.onInput(input, () => { preset.value = "custom"; update(); });
    G1.onInput(targetIn, update);
    for (const r of box.querySelectorAll('input[name="pd-ff"]')) r.addEventListener("change", update);
    for (const r of box.querySelectorAll('input[name="pd-view"]')) r.addEventListener("change", () => { view = r.value; update(); });
    box.hidden = false;
    update();
  }

  pdLab();
})();
