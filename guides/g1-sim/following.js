/* Lesson 6: the walker's measured speeds, and three follow runs replayed from above. */
(() => {
  const { el, text, fmt } = G1;

  // ------------------------------------------------------------------ speed chart
  // Run 5 through unitree_mujoco's G1: each forward command held 4 s, then measured over 8 s (NOTES.md, section 5).
  const SPEEDS = [[0.1, 0], [0.2, 0], [0.3, 0.21], [0.5, 0.28], [0.6, 0.32], [0.7, 0.56], [0.8, 0.71], [1.0, 0.94]];

  function speedChart() {
    const holder = document.getElementById("speed-chart");
    if (!holder) return;
    G1.lineChart(holder, () => ({
      series: [{ points: [[0, 0], [1, 1]], cls: "s4 dash thin" }, { points: SPEEDS, cls: "s1", marks: true }],
      xMin: 0, xMax: 1, xTicks: [0, 0.2, 0.4, 0.6, 0.8, 1], xFormat: v => fmt(v, 1), xLabel: "Forward speed asked (m/s)",
      yMin: 0, yMax: 1, yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: v => fmt(v, 2), yLabel: "Measured (m/s)",
      left: 62, height: 260,
      ariaLabel: "Measured forward speed against the speed asked: zero up to 0.2 m/s, 0.21 to 0.32 m/s for 0.3 to 0.6 asked, then 0.56, 0.71 and 0.94 m/s for 0.7, 0.8 and 1.0 asked.",
    }));
  }

  // ------------------------------------------------------------------ replay
  const NOTES = {
    loop: "The person walks a 3 × 3 m lap at 0.4 m/s, turning left four times and stopping 3 s at the far corner. The robot keeps 1.05–1.94 m from them once they set off, faces them throughout, and never loses sight of them: perception is 5 cm off on average.",
    approach: "The person waits 4 m away, then walks straight at the robot at 0.4 m/s. The robot walks towards them at first. At 4.9 s, with them 2.0 m away and coming, it gives way: it steps about 1.4 m to the side, hardly moving forward or back, and turns to keep facing them as they pass, never more than 31° off. It stood only 0.26 m from their path and stepped across it, about 1.45 m in front of them (see “What it can’t do yet”). The camera never loses them once they set off. They pass 0.95 m away at 9.4 s, the only time it is under 1 m from them, and it follows again at 11.7 s.",
    visit: "The person walks past the coat stand to the table and waits there while the robot stands about 1 m away. Their next leg, to the coat stand, passes right by the robot. It gives way at 20.0 s with them 0.81 m away: it steps 0.85 m to the side and 0.3 m back while turning towards them, and they pass 0.73 m from it 0.9 s later. As they go by its side, perception predicts them for 1.3 s (21.1–22.4 s). While they are in view, perception is never more than 16 cm off: the detector never takes the furniture for them.",
  };
  const FOV = 89 / 2 * Math.PI / 180;   // the head camera's horizontal field of view, half
  const VIEW = 3.5;                      // how far ahead it sees the floor (m)
  const SEEN = 0.2;                      // s: older than this, perception is predicting (as g1_nav.TrackMetrics)

  async function replayLab() {
    const lab = document.getElementById("replay-lab");
    if (!lab) return;
    let data;
    try { data = await G1.load("follow.json"); } catch (e) { return G1.failed("replay-lab", e); }
    const C = Object.fromEntries(data.columns.map((c, i) => [c, i]));
    const svg = document.getElementById("fo-svg"), slider = document.getElementById("fo-time");
    const choices = document.getElementById("fo-runs");
    const W = 640, H = 420, PAD = 22;

    for (const [key, run] of Object.entries(data.runs)) {
      const label = document.createElement("label");
      label.innerHTML = `<input type="radio" name="fo-run" value="${key}"><span>${run.title}</span>`;
      choices.appendChild(label);
    }

    let key, run, rows, map, scale, layer, robotTrail, personTrail, at = 0;
    const pt = (x, y) => map(x, y).map(v => v.toFixed(1)).join(",");
    const dist = r => Math.hypot(r[C.person_x] - r[C.robot_x], r[C.person_y] - r[C.robot_y]);
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const offHeading = r => Math.abs(wrap(Math.atan2(r[C.person_y] - r[C.robot_y], r[C.person_x] - r[C.robot_x])
                                          - r[C.heading_deg] * Math.PI / 180));
    const givingWay = t => {
      let on = false;
      for (const [te, kind] of run.events) if (te <= t && (kind === "giving way" || kind === "following again")) on = kind === "giving way";
      return on;
    };

    const chartHolder = document.getElementById("fo-chart");
    const drawChart = G1.lineChart(chartHolder, () => {
      if (!rows) return null;
      const end = rows[rows.length - 1][C.t];
      const series = rows.map(r => [r[C.t], dist(r)]);
      return {
        series: [{ points: [], cls: "s2", band: [[0, 1, 2], [end, 1, 2]] }, { points: series, cls: "s1" }],
        xMin: 0, xMax: end, xTicks: Array.from({ length: Math.floor(end / 5) + 1 }, (_, i) => 5 * i), xFormat: v => `${v} s`,
        yMin: 0, yMax: 3, yTicks: [0, 1, 2, 3], yFormat: v => `${v} m`,
        vline: rows[at][C.t], height: 190, left: 48,
        ariaLabel: `Distance from the robot to the person over the ${run.title} run`,
      };
    });

    const select = k => {
      key = k; run = data.runs[k]; rows = run.rows;
      slider.max = rows.length - 1;
      at = Math.min(at, rows.length - 1);

      // Fit both full paths into the view, with equal scale on both axes.
      const xs = rows.flatMap(r => [r[C.robot_x], r[C.person_x]]), ys = rows.flatMap(r => [r[C.robot_y], r[C.person_y]]);
      const margin = 1.0;
      const x0 = Math.min(...xs) - margin, x1 = Math.max(...xs) + margin;
      const y0 = Math.min(...ys) - margin, y1 = Math.max(...ys) + margin;
      scale = Math.min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD) / (y1 - y0));
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      map = (x, y) => [W / 2 + (x - cx) * scale, H / 2 - (y - cy) * scale];

      svg.replaceChildren();
      const half = [W / 2 / scale, H / 2 / scale];
      for (let gx = Math.ceil(cx - half[0]); gx <= cx + half[0]; gx += 1) {
        const [px] = map(gx, 0);
        el("line", { x1: px, x2: px, y1: 0, y2: H, class: "floor" }, svg);
        if (px > 34) text(svg, px + 3, H - 6, `${gx} m`, { class: "axis-label" });
      }
      for (let gy = Math.ceil(cy - half[1]); gy <= cy + half[1]; gy += 1) {
        const [, py] = map(0, gy);
        el("line", { x1: 0, x2: W, y1: py, y2: py, class: "floor" }, svg);
        if (py < H - 22 && py > 14) text(svg, 4, py - 3, `${gy} m`, { class: "axis-label" });
      }
      // The furnished room, from above (rectangles turn with the piece).
      for (const f of data.furniture) {
        const [fx, fy] = map(f.x, f.y);
        if (f.r) el("circle", { cx: fx, cy: fy, r: f.r * scale, class: "piece" }, svg);
        else el("rect", { x: fx - f.w * scale / 2, y: fy - f.h * scale / 2, width: f.w * scale, height: f.h * scale,
          transform: `rotate(${-f.yaw * 180 / Math.PI} ${fx} ${fy})`, class: "piece" }, svg);
      }
      el("polyline", { points: rows.map(r => pt(r[C.person_x], r[C.person_y])).join(" "), class: "person-path" }, svg);
      personTrail = el("polyline", { class: "person-walked" }, svg);
      robotTrail = el("polyline", { class: "walked" }, svg);
      layer = el("g", {}, svg);
      show();
    };

    const show = () => {
      const r = rows[at], t = r[C.t];
      const upTo = rows.slice(0, at + 1);
      robotTrail.setAttribute("points", upTo.map(q => pt(q[C.robot_x], q[C.robot_y])).join(" "));
      personTrail.setAttribute("points", upTo.map(q => pt(q[C.person_x], q[C.person_y])).join(" "));
      layer.replaceChildren();

      const [px, py] = map(r[C.person_x], r[C.person_y]);
      const ring = (radius) => `M${px - radius},${py}a${radius},${radius} 0 1,0 ${2 * radius},0a${radius},${radius} 0 1,0 ${-2 * radius},0`;
      el("path", { d: ring(2 * scale) + ring(1 * scale), class: "band" }, layer);

      const [rx, ry] = map(r[C.robot_x], r[C.robot_y]);
      const h = r[C.heading_deg] * Math.PI / 180;
      const edge = a => map(r[C.robot_x] + VIEW * Math.cos(a), r[C.robot_y] + VIEW * Math.sin(a));
      const [ax, ay] = edge(h - FOV), [bx, by] = edge(h + FOV);
      el("path", { d: `M${rx},${ry}L${ax},${ay}A${VIEW * scale},${VIEW * scale} 0 0,0 ${bx},${by}Z`, class: "fov" }, layer);

      const seenAgo = r[C.seen_ago], tracked = r[C.perceived_x] != null;
      if (tracked) {
        const [ex, ey] = map(r[C.perceived_x], r[C.perceived_y]);
        el("circle", { cx: ex, cy: ey, r: 11, class: `perceived${seenAgo > SEEN ? " predicted" : ""}` }, layer);
      }
      el("circle", { cx: px, cy: py, r: 6.5, class: "person" }, layer);
      el("line", { x1: rx, y1: ry, x2: rx + 18 * Math.cos(h), y2: ry - 18 * Math.sin(h), class: "heading" }, layer);
      el("circle", { cx: rx, cy: ry, r: 7.5, class: "robot" }, layer);

      // Readings at this moment.
      const d = dist(r), off = offHeading(r) * 180 / Math.PI;
      const err = tracked ? Math.hypot(r[C.perceived_x] - r[C.person_x], r[C.perceived_y] - r[C.person_y]) : null;
      const perception = !tracked ? "nobody yet"
        : seenAgo > SEEN ? `predicting, unseen ${fmt(seenAgo, 1)} s; ${Math.round(100 * err)} cm off`
        : `sees them; ${Math.round(100 * err)} cm off`;
      const items = [
        ["Distance to the person", `${fmt(d, 2)} m${d < 1 ? ", too close" : d > 2 ? ", too far" : ""}`],
        ["Person off its heading", `${Math.round(off)}°${off <= 30 ? ", facing them" : ""}`],
        ["Perception", perception],
        ["Follower", givingWay(t) ? "giving way" : "following"],
        ["Forward command", `${fmt(r[C.forward_cmd], 2)} m/s`],
        ...(C.side_cmd != null ? [["Sideways command", `${fmt(r[C.side_cmd], 2)} m/s`]] : []),
        ["Turn command", `${fmt(r[C.turn_cmd], 2)} rad/s`],
      ];
      const dl = document.getElementById("fo-state");
      dl.replaceChildren();
      for (const [name, value] of items) {
        const div = document.createElement("div");
        const dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = name; dd.textContent = value;
        div.append(dt, dd);
        dl.appendChild(div);
      }
      const s = run.summary;
      document.getElementById("fo-time-value").textContent = `${t.toFixed(1)} s`;
      document.getElementById("fo-title").textContent = run.title;
      document.getElementById("fo-heading").textContent =
        `Following rate ${s.rate}%: 1–2 m away ${s.away}% of the time, facing them ${s.facing}%; closest ${fmt(s.closest, 2)} m`;
      document.getElementById("fo-reading").textContent = NOTES[key] || "";
      drawChart();
    };

    for (const input of choices.querySelectorAll("input")) input.addEventListener("change", () => { stop(); at = 0; slider.value = 0; select(input.value); });
    let timer = null;
    const button = document.getElementById("fo-play");
    const stop = () => { clearInterval(timer); timer = null; button.textContent = "Play"; };
    button.addEventListener("click", () => {
      if (timer) return stop();
      if (at >= +slider.max) at = 0;
      button.textContent = "Pause";
      timer = setInterval(() => {
        at = Math.min(at + 1, +slider.max);
        slider.value = at;
        show();
        if (at >= +slider.max) stop();
      }, 50);
    });
    G1.onInput(slider, () => { stop(); at = +slider.value; show(); });

    lab.hidden = false;
    const first = choices.querySelector("input");
    first.checked = true;
    select(first.value);
    slider.value = at;
  }

  speedChart();
  replayLab();
})();
