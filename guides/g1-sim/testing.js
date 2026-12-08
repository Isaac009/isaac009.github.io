/* Lesson 5: top-down paths of both policies for eight commands. */
(() => {
  const { el, text, fmt } = G1;

  const NAMES = {
    forward: "Forward 0.5", fast: "Forward 1.0", backward: "Back 0.5", sideways: "Left 0.4",
    turn: "Turn 0.8", arc: "Arc", stand: "Stand", rough: "Rough",
  };
  const NOTES = {
    forward: "Both start straight and curve left, yours by 39° and the pretrained policy by 19°. Yours averages 0.49 m/s and the pretrained policy 0.59 m/s, for 0.5 m/s asked.",
    fast: "At 1 m/s both curve right, by 62° and 52°. Yours ends 18.2 m from the start and the pretrained policy 17.7 m, of the 20 m asked.",
    backward: "Walking backward, yours ends 9.2 m from the start, close to the 10 m asked. The pretrained policy manages less than half of that.",
    sideways: "Both step left at about 0.22 m/s, about half of the 0.4 m/s asked, and the pretrained policy turns 131° on the way.",
    turn: "Asked for 917° in 20 s, yours turns 381° and stays on the spot. The pretrained policy turns 587° but wanders 1.2 m.",
    arc: "The command traces a circle of radius 2 m, more than once round. Both policies turn too slowly, yours 189° and the pretrained policy 238° of 458°, so they cut a wider curve.",
    stand: "Asked to stand still, both keep stepping. Yours drifts 2.5 m, and the pretrained policy 2.4 m while turning 90°.",
    rough: "On bumps up to 5 cm, both wander off course. Yours falls at 19.5 s and the pretrained policy at 12.3 s. Neither trained on rough ground.",
  };
  const POLICIES = [["trained", "walked", "robot"], ["pretrained", "walked other", "robot other"]];

  // Where a perfect walker goes: the body-frame command integrated with a steadily turning heading.
  function idealPath(cmd, n, dt) {
    const [vx, vy, wz] = cmd, out = [[0, 0, 0]];
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const th = wz * (i + 0.5) * dt;
      x += (vx * Math.cos(th) - vy * Math.sin(th)) * dt;
      y += (vx * Math.sin(th) + vy * Math.cos(th)) * dt;
      out.push([x, y, wz * (i + 1) * dt]);
    }
    return out;
  }

  async function pathsLab() {
    const lab = document.getElementById("paths-lab");
    if (!lab) return;
    let data;
    try { data = await G1.load("paths.json"); } catch (e) { return G1.failed("paths-lab", e); }
    const dt = data.sample_dt, svg = document.getElementById("pa-svg");
    const W = 640, H = 420, PAD = 28;
    const slider = document.getElementById("pa-time");
    const choices = document.getElementById("pa-commands");

    for (const c of data.commands) {
      const label = document.createElement("label");
      label.innerHTML = `<input type="radio" name="pa-command" value="${c.key}"><span>${NAMES[c.key] || c.key}</span>`;
      choices.appendChild(label);
    }
    choices.querySelector('input[value="forward"]').checked = true;

    let cmd, runs, ideal, map, layer, at = 200;

    const select = key => {
      cmd = data.commands.find(c => c.key === key);
      runs = POLICIES.map(([p]) => {
        const r = data.runs[`${p}/${key}`];
        return { ...r, path: [[0, 0, 0, r.path[0][3]], ...r.path] };
      });
      const n = runs[0].path.length - 1;
      ideal = idealPath(cmd.command, n, dt);
      slider.max = n;
      at = Math.min(at, n);

      // Fit all three full paths into the view with equal scale on both axes.
      const pts = ideal.concat(...runs.map(r => r.path.slice(0, upTo(r, n) + 1)));
      let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0]));
      let y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
      const margin = 0.8;
      x0 -= margin; x1 += margin; y0 -= margin; y1 += margin;
      const s = Math.min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD) / (y1 - y0));
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      map = (x, y) => [W / 2 + (x - cx) * s, H / 2 - (y - cy) * s];

      svg.replaceChildren();
      const span = Math.max(x1 - x0, y1 - y0), grid = span > 14 ? 2 : span > 5 ? 1 : 0.5;
      const half = [(W / 2) / s, (H / 2) / s];
      for (let gx = Math.ceil((cx - half[0]) / grid) * grid; gx <= cx + half[0]; gx += grid) {
        const [px] = map(gx, 0);
        el("line", { x1: px, x2: px, y1: 0, y2: H, class: "floor" }, svg);
        if (px > 34) text(svg, px + 3, H - 6, `${fmt(gx, grid < 1 ? 1 : 0)} m`, { class: "axis-label" });
      }
      for (let gy = Math.ceil((cy - half[1]) / grid) * grid; gy <= cy + half[1]; gy += grid) {
        const [, py] = map(0, gy);
        el("line", { x1: 0, x2: W, y1: py, y2: py, class: "floor" }, svg);
        if (py < H - 22 && py > 14) text(svg, 4, py - 3, `${fmt(gy, grid < 1 ? 1 : 0)} m`, { class: "axis-label" });
      }
      const line = (pts, cls) => el("polyline", { points: pts.map(p => map(p[0], p[1]).map(v => v.toFixed(1)).join(",")).join(" "), class: cls }, svg);
      if (Math.hypot(...ideal[ideal.length - 1].slice(0, 2)) > 0.05 || cmd.command[2]) line(ideal, "ideal");
      runs.forEach((r, k) => { r.svg = line([], POLICIES[k][1]); });
      const [sx, sy] = map(0, 0);
      el("circle", { cx: sx, cy: sy, r: 5, class: "start" }, svg);
      text(svg, sx + 8, sy + 16, "start", { class: "axis-label" });
      layer = el("g", {}, svg);
      show();
    };

    // Index of the last sample before a fall (the pelvis sinks through the floor after it).
    const upTo = (r, i) => r.fell_at == null ? i : Math.min(i, Math.round(r.fell_at / dt));

    const marker = (p, heading, cls) => {
      const [x, y] = map(p[0], p[1]);
      el("line", { x1: x, y1: y, x2: x + 16 * Math.cos(heading), y2: y - 16 * Math.sin(heading), class: "heading" }, layer);
      el("circle", { cx: x, cy: y, r: 7, class: cls }, layer);
    };

    const show = () => {
      const t = at * dt;
      layer.replaceChildren();
      runs.forEach((r, k) => {
        const end = upTo(r, at);
        r.svg.setAttribute("points", r.path.slice(0, end + 1).map(p => map(p[0], p[1]).map(v => v.toFixed(1)).join(",")).join(" "));
        if (r.fell_at != null && at * dt >= r.fell_at) {
          const [fx, fy] = map(r.path[end][0], r.path[end][1]);
          el("path", { d: `M${fx - 8},${fy - 8}L${fx + 8},${fy + 8}M${fx - 8},${fy + 8}L${fx + 8},${fy - 8}`, class: "fall" }, layer);
        } else marker(r.path[end], r.path[end][2], POLICIES[k][2]);
      });
      if (cmd.command.some(v => v)) marker(ideal[at], ideal[at][2], "robot ideal-dot");

      document.getElementById("pa-time-value").textContent = `${t.toFixed(1)} s`;
      document.getElementById("pa-title").textContent = `${NAMES[cmd.key]} · ${cmd.terrain} ground`;
      const [vx, vy, wz] = cmd.command;
      document.getElementById("pa-heading").textContent =
        `Command: forward ${fmt(vx, 1)} m/s, left ${fmt(vy, 1)} m/s, turn ${fmt(wz, 1)} rad/s · after ${t.toFixed(1)} s`;

      const dist = p => Math.hypot(p[0], p[1]);
      const gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      const cells = r => {
        const end = upTo(r, at), p = r.path[end], fell = r.fell_at != null && at * dt >= r.fell_at;
        return {
          dist: `${fmt(dist(p), 2)} m`, turned: `${fmt(G1.deg(p[2]), 0)}°`,
          gap: `${fmt(gap(p, ideal[end]), 2)} m`, z: fell ? `fell at ${fmt(r.fell_at, 1)} s` : `${fmt(r.path[at][3], 2)} m`,
        };
      };
      const [a, b] = runs.map(cells), id = ideal[at];
      const rows = [
        ["Distance from start", `${fmt(dist(id), 2)} m`, a.dist, b.dist],
        ["Turned", `${fmt(G1.deg(id[2]), 0)}°`, a.turned, b.turned],
        ["Gap to the command’s position", "0 m", a.gap, b.gap],
        ["Pelvis height", "", a.z, b.z],
      ];
      const tbody = document.getElementById("pa-table");
      tbody.replaceChildren();
      for (const row of rows) {
        const tr = document.createElement("tr");
        row.forEach((v, k) => {
          const c = document.createElement(k ? "td" : "th");
          if (!k) c.scope = "row"; else c.className = "g1-num";
          c.textContent = v;
          tr.appendChild(c);
        });
        tbody.appendChild(tr);
      }
      document.getElementById("pa-reading").textContent = NOTES[cmd.key] || "";
    };

    for (const r of choices.querySelectorAll("input")) r.addEventListener("change", () => select(r.value));
    let timer = null;
    const button = document.getElementById("pa-play");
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
    select("forward");
    slider.value = at;
  }

  pathsLab();
})();
