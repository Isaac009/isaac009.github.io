/* Lesson 1: the joint map and the elastic band calculator. */
(() => {
  const { el, text, fmt, deg } = G1;

  // ------------------------------------------------------------------ joint map
  const MOVES = {
    hip_pitch: "Swings the thigh forward and back.",
    hip_roll: "Moves the leg out to the side and back in.",
    hip_yaw: "Twists the leg about its own length, turning the foot in or out.",
    knee: "Bends and straightens the knee.",
    ankle_pitch: "Tips the foot toes-up or toes-down.",
    ankle_roll: "Tilts the foot onto its inner or outer edge.",
    waist_yaw: "Turns the upper body left and right.",
    waist_roll: "Leans the upper body to the side.",
    waist_pitch: "Leans the upper body forward and back.",
    shoulder_pitch: "Swings the arm forward and back.",
    shoulder_roll: "Raises the arm out to the side.",
    shoulder_yaw: "Twists the upper arm about its own length.",
    elbow: "Bends and straightens the elbow.",
    wrist_roll: "Rotates the forearm and hand like turning a key.",
    wrist_pitch: "Bends the hand up and down.",
    wrist_yaw: "Bends the hand side to side.",
  };
  const kind = name => name.replace(/^(left|right)_/, "");
  const title = name => {
    const t = G1.jointLabel(name);
    return t[0].toUpperCase() + t.slice(1);
  };

  async function jointLab() {
    const lab = document.getElementById("joint-lab");
    if (!lab) return;
    let data;
    try { data = await G1.load("joints.json"); } catch (e) { return G1.failed("joint-lab", e); }
    const joints = data.joints, img = data.image;
    const svg = document.getElementById("jl-robot");
    const select = document.getElementById("jl-select");
    svg.setAttribute("viewBox", `0 0 ${img.width} ${img.height}`);
    el("image", { href: `./${img.src}`, width: img.width, height: img.height }, svg);
    const marks = joints.map(j => {
      const g = el("g", { class: "g1-joint", tabindex: 0, role: "button", "aria-label": `${j.index}: ${G1.jointLabel(j.name)}` }, svg);
      el("line", { x1: j.anchor[0], y1: j.anchor[1], x2: j.dot[0], y2: j.dot[1], class: "lead" }, g);
      el("circle", { cx: j.anchor[0], cy: j.anchor[1], r: 4, class: "pin" }, g);
      el("circle", { cx: j.dot[0], cy: j.dot[1], r: 15, class: "dot" }, g);
      text(g, j.dot[0], j.dot[1] + 1, String(j.index));
      g.addEventListener("click", () => show(j.index));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(j.index); } });
      return g;
    });
    for (const j of joints) {
      const o = document.createElement("option");
      o.value = j.index;
      o.textContent = `${j.index} · ${G1.jointLabel(j.name)}`;
      select.appendChild(o);
    }
    select.addEventListener("change", () => show(+select.value));
    let group = "all";
    for (const r of lab.querySelectorAll('input[name="jl-group"]')) r.addEventListener("change", () => {
      group = r.value;
      marks.forEach((g, i) => g.classList.toggle("dim", group !== "all" && joints[i].group !== group));
      const first = joints.find(j => group === "all" || j.group === group);
      if (group !== "all" && joints[+select.value].group !== group) show(first.index);
    });

    const dial = document.getElementById("jl-dial");
    function drawDial(j) {
      dial.replaceChildren();
      const cx = 130, cy = 88, R = 56;
      // joint angle θ drawn as a clock hand: 0 points up, positive turns clockwise
      const P = (a, r = R) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
      const arc = (a0, a1) => {
        const [x0, y0] = P(a0), [x1, y1] = P(a1);
        return `M${x0},${y0} A${R},${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`;
      };
      el("circle", { cx, cy, r: R, class: "arc-bg" }, dial);
      el("path", { d: arc(j.range[0], j.range[1]), class: "arc" }, dial);
      const [zx, zy] = P(0, R + 8);
      el("line", { x1: cx, y1: cy, x2: zx, y2: zy, class: "zero" }, dial);
      const [nx, ny] = P(j.default, R - 4);
      el("line", { x1: cx, y1: cy, x2: nx, y2: ny, class: "needle" }, dial);
      for (const a of j.range) {
        const [tx, ty] = P(a, R + 14);
        text(dial, tx, ty + 4, `${fmt(deg(a), 0)}°`, { "text-anchor": Math.abs(Math.sin(a)) < .3 ? "middle" : (Math.sin(a) < 0 ? "end" : "start") });
      }
    }

    function show(i) {
      const j = joints[i];
      select.value = i;
      marks.forEach((g, k) => g.classList.toggle("on", k === i));
      document.getElementById("jl-title").textContent = `${j.index} · ${title(j.name)}`;
      document.getElementById("jl-name").textContent = title(j.name);
      document.getElementById("jl-desc").textContent = MOVES[kind(j.name)] || "";
      document.getElementById("jl-index").textContent = `${j.index}`;
      document.getElementById("jl-range").textContent = `${fmt(deg(j.range[0]), 0)}° to ${fmt(deg(j.range[1]), 0)}°`;
      document.getElementById("jl-torque").textContent = `±${j.torque} N·m`;
      document.getElementById("jl-default").textContent = `${fmt(j.default, 2)} rad`;
      document.getElementById("jl-sdk").textContent = `kp ${j.kp_sdk}, kd ${j.kd_sdk}`;
      document.getElementById("jl-kp").textContent = `kp ${j.kp_policy}`;
      drawDial(j);
      document.getElementById("jl-dial-note").textContent =
        `The green arc is the joint’s range, the dashed line is 0 and the needle is the walking pose (${Math.round(deg(j.default))}°).`;
    }
    lab.hidden = false;
    show(3);
  }

  // ------------------------------------------------------------------ elastic band
  async function bandLab() {
    const lab = document.getElementById("band-lab");
    if (!lab) return;
    let data;
    try { data = await G1.load("joints.json"); } catch (e) { return G1.failed("band-lab", e); }
    const { stiffness: k, anchor_z: top } = data.band;
    const weight = data.mass * 9.81, stretch = weight / k;
    const TORSO_TO_SOLE = 0.846;   // torso link above the soles, straight legs (from the model)
    const slider = document.getElementById("band-length");
    const svg = document.getElementById("band-svg");
    const Y = z => 320 - z * 100;  // 1 m = 100 px, floor at y = 320

    function draw() {
      const L = +slider.value;
      const torso = top - L - stretch;            // equilibrium height of the torso link
      const feet = torso - TORSO_TO_SOLE;
      const touching = feet <= 0.005;
      const torsoDrawn = touching ? TORSO_TO_SOLE : torso;   // once the feet land, the floor holds it up
      document.getElementById("band-length-value").textContent = `${L.toFixed(1)} m`;
      document.getElementById("band-presses").textContent = `${Math.round(L / 0.1)}`;
      document.getElementById("band-force").textContent = touching ? "less than 344 N" : `${Math.round(weight)} N`;
      document.getElementById("band-torso").textContent = `${torsoDrawn.toFixed(2)} m`;
      document.getElementById("band-feet").textContent = touching ? "0 (standing)" : `${(feet * 100).toFixed(0)} cm`;
      document.getElementById("band-heading").textContent = touching ? "The feet are on the floor." : "The robot hangs in the air.";
      document.getElementById("band-reading").textContent = touching
        ? `The band would need to stretch ${stretch.toFixed(2)} m to carry the whole weight, but the floor stops the feet first. From here the legs carry part of the load. Without a balance controller, the limp legs fold.`
        : `The band stretches ${stretch.toFixed(2)} m to hold 344 N, so the torso hangs ${torsoDrawn.toFixed(2)} m above the floor. ${Math.ceil((feet - 0.001) / 0.1)} more press${Math.ceil((feet - 0.001) / 0.1) === 1 ? "" : "es"} of 8 will put the feet down.`;
      document.getElementById("band-caption").textContent = `Anchor 3 m up · band length ${L.toFixed(1)} m + stretch`;

      svg.replaceChildren();
      el("rect", { x: 0, y: 0, width: 320, height: 340, fill: "#1e2822" }, svg);
      for (let z = 0; z <= 3; z += 0.5) {
        el("line", { x1: 34, x2: 320, y1: Y(z), y2: Y(z), class: "g1-gridline" }, svg);
        text(svg, 28, Y(z) + 4, `${z.toFixed(1)} m`, { class: "g1-tick", "text-anchor": "end", style: "font-size:10px" });
      }
      el("rect", { x: 34, y: Y(0), width: 286, height: 20, fill: "#3b4c41" }, svg);
      const cx = 190;
      el("circle", { cx, cy: Y(top), r: 5, fill: "#ffc49f" }, svg);
      // the band: a zigzag from the anchor down to the torso
      const y0 = Y(top), y1 = Y(torsoDrawn);
      const n = 14, pts = [[cx, y0]];
      for (let i = 1; i < n; i++) pts.push([cx + (i % 2 ? 7 : -7), y0 + (y1 - y0) * i / n]);
      pts.push([cx, y1]);
      el("polyline", { points: pts.map(p => p.join(",")).join(" "), fill: "none", stroke: "#ffab78", "stroke-width": 2 }, svg);
      // a simple robot: torso, head, legs and arms
      const s = 100, base = torsoDrawn;
      el("rect", { x: cx - 14, y: Y(base + 0.36), width: 28, height: 0.36 * s, rx: 6, fill: "#d6ddd2" }, svg);
      el("circle", { cx, cy: Y(base + 0.47), r: 9, fill: "#d6ddd2" }, svg);
      el("rect", { x: cx - 13, y: Y(base + 0.02), width: 26, height: 0.1 * s, rx: 4, fill: "#b9c3b5" }, svg);
      for (const dx of [-7, 7]) {
        el("line", { x1: cx + dx, y1: Y(base - 0.08), x2: cx + dx, y2: Y(base - TORSO_TO_SOLE + 0.03), stroke: "#d6ddd2", "stroke-width": 8, "stroke-linecap": "round" }, svg);
        el("line", { x1: cx + dx * 2.6, y1: Y(base + 0.32), x2: cx + dx * 2.9, y2: Y(base + 0.02), stroke: "#d6ddd2", "stroke-width": 6, "stroke-linecap": "round" }, svg);
      }
      if (!touching) {
        const yf = Y(base - TORSO_TO_SOLE), yfl = Y(0);
        el("line", { x1: cx + 40, x2: cx + 40, y1: yf, y2: yfl, stroke: "#99dfd0", "stroke-width": 1.5, "stroke-dasharray": "3 3" }, svg);
        text(svg, cx + 46, (yf + yfl) / 2 + 4, `${(feet * 100).toFixed(0)} cm`, { class: "g1-tick" });
      }
    }
    G1.onInput(slider, draw);
    const nudge = d => { slider.value = Math.min(1, Math.max(0, +slider.value + d)).toFixed(1); draw(); };
    document.getElementById("band-7").addEventListener("click", () => nudge(-0.1));
    document.getElementById("band-8").addEventListener("click", () => nudge(+0.1));
    lab.hidden = false;
    draw();
  }

  jointLab();
  bandLab();
})();
