/* Lesson 3: step through a recording of the trained policy, and the gait clock. */
(() => {
  const { el, text, fmt } = G1;

  // A slider plus a Play button that walks it at half real time (one control step per 40 ms).
  function player(slider, button, onStep) {
    let timer = null;
    const stop = () => { clearInterval(timer); timer = null; button.textContent = "Play"; };
    button.addEventListener("click", () => {
      if (timer) return stop();
      button.textContent = "Pause";
      timer = setInterval(() => {
        slider.value = (+slider.value + 1) % (+slider.max + 1);
        onStep(+slider.value);
      }, 40);
    });
    G1.onInput(slider, () => { stop(); onStep(+slider.value); });
  }

  const timeLabel = (trace, i) => `${(trace.start + i * trace.ctrl_dt).toFixed(2)} s`;

  // ------------------------------------------------------------------ inside one control step
  const GROUPS = [
    { from: 0, n: 3, label: "vel", name: "pelvis velocity", unit: "m/s", parts: ["forward", "left", "up"],
      text: "How fast the pelvis moves, in its own frame." },
    { from: 3, n: 3, label: "gyro", name: "rotation rate", unit: "rad/s", parts: ["roll", "pitch", "yaw"],
      text: "How fast the pelvis rotates, from the gyroscope." },
    { from: 6, n: 3, label: "down", name: "gravity direction", unit: "", parts: ["x", "y", "z"],
      text: "The direction of down, seen from the pelvis. Standing upright it is (0, 0, −1)." },
    { from: 9, n: 3, label: "cmd", name: "command", unit: "", parts: ["forward speed, m/s", "sideways speed, m/s", "turn rate, rad/s"],
      text: "What you asked for. It stays fixed for the whole recording." },
    { from: 12, n: 29, label: "joint angles", name: "joint angle", unit: "rad", joint: true,
      text: "The joint’s angle minus its default pose angle." },
    { from: 41, n: 29, label: "joint velocities", name: "joint velocity", unit: "rad/s", joint: true,
      text: "How fast the joint is turning." },
    { from: 70, n: 29, label: "last action", name: "previous action", unit: "", joint: true,
      text: "What the policy output for this joint one step ago." },
    { from: 99, n: 4, label: "clock", name: "gait clock", unit: "", parts: ["cos, left foot", "cos, right foot", "sin, left foot", "sin, right foot"],
      text: "The gait phase of each foot, as cosine and sine so that −π and π look the same." },
  ];
  const OUT_GROUPS = [["left leg", 0, 6], ["right leg", 6, 6], ["waist", 12, 3], ["left arm", 15, 7], ["right arm", 22, 7]];

  // Map a value in [-1, 1] to the diverging scale used by the strip: blue, background, orange.
  const BASE = [30, 40, 34], POS = [255, 138, 74], NEG = [79, 179, 200];
  const color = v => {
    const t = G1.clamp(Math.abs(v), 0, 1) ** 0.8, to = v >= 0 ? POS : NEG;
    return `rgb(${BASE.map((b, k) => Math.round(b + (to[k] - b) * t)).join(",")})`;
  };
  // A group's typical size: the 98th percentile of |value| over the recording.
  const typical = values => {
    const a = values.map(Math.abs).sort((x, y) => x - y);
    return Math.max(a[Math.floor(0.98 * (a.length - 1))], 1e-3);
  };

  async function insideLab() {
    const lab = document.getElementById("inside-lab");
    if (!lab) return;
    let trace, joints;
    try { [trace, joints] = await Promise.all([G1.load("trace.json"), G1.load("joints.json")]); }
    catch (e) { return G1.failed("inside-lab", e); }
    joints = joints.joints;
    const { obs, act } = trace, def = trace.default, N = obs.length;
    const jointName = j => G1.jointLabel(joints[j].name);

    const inScale = GROUPS.map(g => typical(obs.flatMap(o => o.slice(g.from, g.from + g.n))));
    const outScale = typical(act.flat());

    // ---- strip: the small groups in one row, then one row per joint group, columns aligned by joint
    const svg = document.getElementById("in-strip");
    const VB = 760, LABEL_W = 146, JW = (VB - LABEL_W) / 29, SW = 28, GAP = 22;
    const box = [], inCells = [], outCells = [];
    const cell = (x, y, w, h) => el("rect", { x, y, width: w, height: h, class: "cell" }, svg);
    let x = 0;
    for (const g of GROUPS.filter(g => !g.joint)) {
      text(svg, x + (g.n * SW) / 2, 14, g.label, { class: "group-label", "text-anchor": "middle" });
      for (let k = 0; k < g.n; k++) box[g.from + k] = [x + k * SW, 22, SW, 34];
      x += g.n * SW + GAP;
    }
    const ROW_H = 28, rowY = [72, 106, 140];
    GROUPS.filter(g => g.joint).forEach((g, r) => {
      text(svg, 0, rowY[r] + ROW_H / 2 + 5, g.label, { class: "group-label" });
      for (let k = 0; k < g.n; k++) box[g.from + k] = [LABEL_W + k * JW, rowY[r], JW, ROW_H];
    });
    box.forEach((b, i) => { inCells[i] = cell(...b); });
    text(svg, LABEL_W + (VB - LABEL_W) / 2, 196, "↓ policy network ↓", { class: "group-label", "text-anchor": "middle" });
    const OUT_Y = 206;
    text(svg, 0, OUT_Y + ROW_H / 2 + 5, "outputs", { class: "group-label" });
    const outBox = j => [LABEL_W + j * JW, OUT_Y, JW, ROW_H];
    for (let j = 0; j < 29; j++) outCells.push(cell(...outBox(j)));
    for (const [label, from, n] of OUT_GROUPS) {
      text(svg, LABEL_W + (from + n / 2) * JW, OUT_Y + ROW_H + 18, label, { class: "group-label", "text-anchor": "middle" });
      if (from) el("line", { x1: LABEL_W + from * JW, x2: LABEL_W + from * JW, y1: rowY[0] - 4, y2: OUT_Y + ROW_H + 22, class: "group-line" }, svg);
    }
    const focus = el("rect", { class: "focus", width: 0, height: 0 }, svg);

    // ---- controls
    const slider = document.getElementById("in-step"), select = document.getElementById("in-joint");
    slider.max = N - 1;
    joints.forEach((j, i) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = `${i} · ${G1.jointLabel(j.name)}`;
      select.appendChild(o);
    });
    select.value = 3;

    let step = 0, picked = { kind: "in", index: 15 };

    const describe = () => {
      const o = obs[step];
      let title, body;
      if (picked.kind === "out") {
        const j = picked.index, a = act[step][j];
        title = `Output ${j} · ${jointName(j)}`;
        body = `Action ${fmt(a, 3)}. The target is the default ${fmt(def[j], 3)} rad + 0.5 × ${fmt(a, 3)} = ${fmt(def[j] + 0.5 * a, 3)} rad.`;
      } else {
        const i = picked.index, g = GROUPS.find(g => i >= g.from && i < g.from + g.n), k = i - g.from, v = o[i];
        const what = g.joint ? jointName(k) : g.parts[k];
        title = `Input ${i} · ${g.name}, ${what}`;
        body = `${g.text} Value ${fmt(v, 3)}${g.unit ? ` ${g.unit}` : ""}.`;
        if (g.from === 12) body += ` Add the default ${fmt(def[k], 3)} rad: the joint is at ${fmt(v + def[k], 3)} rad.`;
      }
      document.getElementById("in-cell-title").textContent = title;
      document.getElementById("in-cell-text").textContent = body;
    };

    const placeFocus = () => {
      const [fx, fy, fw, fh] = picked.kind === "in" ? box[picked.index] : outBox(picked.index);
      for (const [k, v] of Object.entries({ x: fx, y: fy, width: fw, height: fh })) focus.setAttribute(k, v);
    };

    const pick = (kind, index) => {
      picked = { kind, index };
      const g = kind === "in" && GROUPS.find(g => index >= g.from && index < g.from + g.n);
      if (kind === "out" || g.joint) {
        select.value = kind === "out" ? index : index - g.from;
        draw();
      }
      placeFocus();
      describe();
    };
    inCells.forEach((c, i) => c.addEventListener("click", () => pick("in", i)));
    outCells.forEach((c, j) => c.addEventListener("click", () => pick("out", j)));
    select.addEventListener("change", () => draw());

    // ---- chart: one joint's target and measured angle
    const draw = G1.lineChart(document.getElementById("in-chart"), () => {
      const j = +select.value, t = i => trace.start + i * trace.ctrl_dt;
      const target = act.map((a, i) => [t(i), def[j] + 0.5 * a[j]]);
      const measured = obs.map((o, i) => [t(i), def[j] + o[12 + j]]);
      const ys = target.concat(measured).map(p => p[1]);
      let lo = Math.min(...ys), hi = Math.max(...ys);
      const pad = Math.max(0.03, (hi - lo) * 0.12);
      lo -= pad; hi += pad;
      const span = hi - lo, stepY = span > 1.2 ? 0.4 : span > 0.6 ? 0.2 : span > 0.25 ? 0.1 : 0.05;
      const yTicks = [];
      for (let v = Math.ceil(lo / stepY) * stepY; v <= hi + 1e-9; v += stepY) yTicks.push(+v.toFixed(3));
      document.getElementById("in-chart-title").textContent = `${jointName(j)}: target and measured angle, rad`;
      return {
        series: [{ points: target, cls: "s1" }, { points: measured, cls: "s2" }],
        xMin: trace.start, xMax: trace.start + (N - 1) * trace.ctrl_dt, xTicks: [4, 4.5, 5, 5.5, 6, 6.5, 7],
        xFormat: v => `${v} s`, yMin: lo, yMax: hi, yTicks, yFormat: v => fmt(v, stepY < 0.1 ? 2 : 1),
        vline: t(step), height: 230, ariaLabel: `Target and measured angle of the ${jointName(j)} over the recording`,
      };
    });

    const show = i => {
      step = i;
      const o = obs[i], a = act[i];
      inCells.forEach((c, k) => {
        const g = GROUPS.find(g => k >= g.from && k < g.from + g.n);
        c.setAttribute("fill", color(o[k] / inScale[GROUPS.indexOf(g)]));
      });
      outCells.forEach((c, j) => c.setAttribute("fill", color(a[j] / outScale)));
      document.getElementById("in-step-value").textContent = `${timeLabel(trace, i)} · step ${i + 1} of ${N}`;
      document.getElementById("in-title").textContent = `Control step at ${timeLabel(trace, i)}`;
      document.getElementById("in-vx").textContent = `${fmt(o[0])} m/s`;
      document.getElementById("in-wz").textContent = `${fmt(o[5])} rad/s`;
      document.getElementById("in-phase").textContent = `${fmt(trace.phase[i][0])} rad`;
      let m = 0;
      a.forEach((v, j) => { if (Math.abs(v) > Math.abs(a[m])) m = j; });
      document.getElementById("in-max").textContent = `${fmt(a[m])}, ${jointName(m)}`;
      describe();
      draw();
    };

    player(slider, document.getElementById("in-play"), show);
    lab.hidden = false;
    placeFocus();
    show(0);
  }

  // ------------------------------------------------------------------ the gait clock
  const bezier = x => x ** 3 + 3 * x ** 2 * (1 - x);
  // Playground's reference foot height for phase phi (gait.get_rz).
  const refHeight = (phi, h) => {
    const x = (phi + Math.PI) / (2 * Math.PI);
    return x <= 0.5 ? h * bezier(2 * x) : h - h * bezier(2 * x - 1);
  };
  const cm = v => `${(100 * v).toFixed(1)} cm`;
  const STAND = 0.042;   // the foot's sensor point sits ~3.5 cm up when the sole is flat on the floor

  async function clockLab() {
    const lab = document.getElementById("clock-lab");
    if (!lab) return;
    let trace;
    try { trace = await G1.load("trace.json"); } catch (e) { return G1.failed("clock-lab", e); }
    const { feet, phase } = trace, H = trace.swing_height, N = feet.length;
    const ref = phase.map(p => [refHeight(p[0], H), refHeight(p[1], H)]);

    // ---- dial: phase 0 at the top, increasing clockwise; ring brightness = reference height
    const svg = document.getElementById("clk-dial");
    const cx = 150, cy = 128, R = 84;
    const at = (phi, r) => [cx + r * Math.sin(phi), cy - r * Math.cos(phi)];
    el("circle", { cx, cy, r: R, class: "ring" }, svg);
    const SEG = 72;
    for (let s = 0; s < SEG; s++) {
      const a0 = -Math.PI + (2 * Math.PI * s) / SEG, a1 = a0 + (2 * Math.PI) / SEG;
      const [x0, y0] = at(a0, R), [x1, y1] = at(a1 + 0.01, R);
      el("path", { d: `M${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`,
        class: "swing", "stroke-opacity": (refHeight((a0 + a1) / 2, H) / H).toFixed(2) }, svg);
    }
    text(svg, cx, cy - R - 16, "0 · peak, 15 cm", { "text-anchor": "middle" });
    text(svg, cx, cy + R + 26, "±π · down", { "text-anchor": "middle" });
    text(svg, cx - R - 12, cy + 4, "rising", { "text-anchor": "end" });
    text(svg, cx + R + 12, cy + 4, "falling", { "text-anchor": "start" });
    const hands = ["l", "r"].map(side => {
      const line = el("line", { x1: cx, y1: cy, class: `hand-${side}` }, svg);
      const label = text(svg, 0, 0, side.toUpperCase(), { "text-anchor": "middle" });
      return { line, label };
    });
    el("circle", { cx, cy, r: 5, fill: "#d8e0d4" }, svg);

    const slider = document.getElementById("clk-step");
    slider.max = N - 1;
    let step = 0;

    const draw = G1.lineChart(document.getElementById("clk-chart"), () => {
      const t = i => trace.start + i * trace.ctrl_dt;
      const line = (k, src) => src.map((v, i) => [t(i), 100 * v[k]]);
      return {
        series: [
          { points: line(0, ref), cls: "s1 dash thin" }, { points: line(1, ref), cls: "s2 dash thin" },
          { points: line(0, feet), cls: "s1" }, { points: line(1, feet), cls: "s2" },
        ],
        xMin: trace.start, xMax: trace.start + (N - 1) * trace.ctrl_dt, xTicks: [4, 4.5, 5, 5.5, 6, 6.5, 7],
        xFormat: v => `${v} s`, yMin: 0, yMax: 16, yTicks: [0, 4, 8, 12, 16], yFormat: v => `${v} cm`,
        vline: t(step), height: 230, left: 58, ariaLabel: "Reference and actual foot heights over the recording",
      };
    });

    const show = i => {
      step = i;
      phase[i].forEach((phi, k) => {
        const [x, y] = at(phi, R - 14), [lx, ly] = at(phi + 0.3, R - 26);
        hands[k].line.setAttribute("x2", x.toFixed(1));
        hands[k].line.setAttribute("y2", y.toFixed(1));
        hands[k].label.setAttribute("x", lx.toFixed(1));
        hands[k].label.setAttribute("y", (ly + 4).toFixed(1));
      });
      document.getElementById("clk-step-value").textContent = `${timeLabel(trace, i)} · step ${i + 1} of ${N}`;
      document.getElementById("clk-ref-l").textContent = cm(ref[i][0]);
      document.getElementById("clk-act-l").textContent = cm(feet[i][0]);
      document.getElementById("clk-ref-r").textContent = cm(ref[i][1]);
      document.getElementById("clk-act-r").textContent = cm(feet[i][1]);
      const down = feet[i].map(z => z < STAND);
      document.getElementById("clk-heading").textContent =
        down[0] && down[1] ? "Both feet on the ground"
          : down[0] ? "Left foot down, right foot swinging"
          : down[1] ? "Right foot down, left foot swinging" : "Both feet in the air";
      const k = down[0] ? 1 : 0, side = k ? "right" : "left";
      const miss = ref[i][k] - feet[i][k];
      document.getElementById("clk-reading").textContent = down[0] && down[1]
        ? "Both feet are flat. The reference never has both feet down at once: it only touches a foot to the floor at the instant its phase passes ±π."
        : `The ${side} foot is ${cm(Math.abs(miss))} ${miss > 0 ? "below" : "above"} its reference. ` +
          `A foot that stands flat reads about 3.5 cm, the height of its sensor point.`;
      draw();
    };

    player(slider, document.getElementById("clk-play"), show);
    lab.hidden = false;
    show(0);
  }

  insideLab();
  clockLab();
})();
