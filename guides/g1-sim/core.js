/* Shared pieces for the G1 in Simulation guide: data loading, SVG drawing,
   number formatting, line charts and signed bar lists. */
(() => {
  const G1 = (window.G1 = {});
  const NS = "http://www.w3.org/2000/svg";

  // ------------------------------------------------------------------ data
  const cache = new Map();
  G1.load = name => {
    if (!cache.has(name)) cache.set(name, fetch(`./data/${name}`).then(r => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.json();
    }));
    return cache.get(name);
  };

  // ------------------------------------------------------------------ formatting
  const minus = s => s.replace("-", "−");
  G1.fmt = (v, digits = 2) => minus(Number(v).toFixed(digits));
  G1.signed = (v, digits = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(digits);
  G1.pct = (v, digits = 0) => `${(100 * v).toFixed(digits)}%`;
  G1.int = v => Math.round(v).toLocaleString("en-US");
  G1.steps = v => v >= 1e6 ? `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : `${v}`;
  G1.deg = rad => rad * 180 / Math.PI;
  G1.jointLabel = name => name.replaceAll("_", " ");
  G1.clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // ------------------------------------------------------------------ SVG
  G1.el = (name, attrs = {}, parent) => {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  };
  G1.text = (parent, x, y, str, attrs = {}) => {
    const t = G1.el("text", { x, y, ...attrs }, parent);
    t.textContent = str;
    return t;
  };

  // ------------------------------------------------------------------ line charts
  /* spec: { series: [{points: [[x,y]], cls, marks, band: [[x, lo, hi]]}], xLabel, xMin, xMax, xTicks,
             yMin, yMax, yTicks, xFormat, yFormat, hlines: [{y, label}], vline: x, ariaLabel, height } */
  G1.lineChart = (holder, getSpec) => {
    const svg = G1.el("svg", { class: "g1-chart-svg", role: "img" });
    holder.appendChild(svg);
    const draw = () => {
      const spec = getSpec();
      if (!spec) return;
      const W = Math.max(280, holder.clientWidth);
      const H = spec.height || Math.round(Math.min(330, Math.max(210, W * 0.48)));
      const m = { l: spec.left || 54, r: 22, t: 14, b: spec.xLabel ? 44 : 28 };
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      svg.setAttribute("aria-label", spec.ariaLabel || spec.yLabel || "Chart");
      svg.replaceChildren();
      const { xMin = 0, xMax, yMin = 0, yMax = 1 } = spec;
      const X = x => m.l + (x - xMin) / (xMax - xMin) * (W - m.l - m.r);
      const Y = y => H - m.b - (y - yMin) / (yMax - yMin) * (H - m.t - m.b);
      const yf = spec.yFormat || (v => G1.fmt(v, 0)), xf = spec.xFormat || (v => `${v}`);
      for (const v of spec.yTicks) {
        G1.el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "g1-gridline" }, svg);
        G1.text(svg, m.l - 8, Y(v) + 4, yf(v), { class: "g1-tick", "text-anchor": "end" });
      }
      for (const v of spec.xTicks) {
        G1.el("line", { x1: X(v), x2: X(v), y1: H - m.b, y2: H - m.b + 5, class: "g1-axis" }, svg);
        G1.text(svg, X(v), H - m.b + 19, xf(v), { class: "g1-tick", "text-anchor": "middle" });
      }
      G1.el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: "g1-axis" }, svg);
      if (spec.xLabel) G1.text(svg, (m.l + W - m.r) / 2, H - 6, spec.xLabel, { class: "g1-axis-label", "text-anchor": "middle" });
      if (spec.yLabel) G1.text(svg, 14, m.t + (H - m.t - m.b) / 2, spec.yLabel,
        { class: "g1-axis-label", "text-anchor": "middle", transform: `rotate(-90 14 ${m.t + (H - m.t - m.b) / 2})` });
      for (const h of spec.hlines || []) {
        G1.el("line", { x1: m.l, x2: W - m.r, y1: Y(h.y), y2: Y(h.y), class: "g1-hline" }, svg);
        if (h.label) G1.text(svg, W - m.r - 4, Y(h.y) - 5, h.label, { class: "g1-hline-label", "text-anchor": "end" });
      }
      for (const s of spec.series) {
        if (!s.band) continue;
        const top = s.band.map(([x, , hi]) => `${X(x).toFixed(1)},${Y(Math.min(hi, yMax)).toFixed(1)}`);
        const bottom = s.band.slice().reverse().map(([x, lo]) => `${X(x).toFixed(1)},${Y(Math.max(lo, yMin)).toFixed(1)}`);
        G1.el("polygon", { points: top.concat(bottom).join(" "), class: `g1-area ${s.cls || ""}` }, svg);
      }
      if (spec.vline != null) G1.el("line", { x1: X(spec.vline), x2: X(spec.vline), y1: m.t, y2: H - m.b, class: "g1-vline" }, svg);
      for (const s of spec.series) {
        if (!s.points.length) continue;
        G1.el("polyline", { points: s.points.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" "),
          class: `g1-line ${s.cls || ""}` }, svg);
        if (s.marks) for (const [x, y] of s.points) G1.el("circle", { cx: X(x), cy: Y(y), r: s.markRadius || 3.5, class: `g1-mark ${s.cls || ""}` }, svg);
      }
      for (const p of spec.points || []) G1.el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 6, class: `g1-mark ${p[2] || "now"}` }, svg);
    };
    new ResizeObserver(draw).observe(holder);
    return draw;
  };

  // ------------------------------------------------------------------ signed bars
  /* rows: [{label, value, title}], scale: the value that fills half the bar (zero sits in the middle) */
  G1.bars = (holder, rows, scale, digits = 2) => {
    holder.replaceChildren();
    for (const row of rows) {
      const div = document.createElement("div");
      div.className = "g1-bar";
      if (row.title) div.title = row.title;
      const label = document.createElement("span");
      label.textContent = row.label;
      const track = document.createElement("i");
      const fill = document.createElement("b");
      const frac = G1.clamp(Math.abs(row.value) / scale, 0, 1) * 50;
      fill.style.left = row.value >= 0 ? "50%" : `${50 - frac}%`;
      fill.style.width = `${frac}%`;
      if (row.value < 0) fill.className = "neg";
      track.appendChild(fill);
      const num = document.createElement("strong");
      num.textContent = G1.signed(row.value, digits);
      div.append(label, track, num);
      holder.appendChild(div);
    }
  };

  // ------------------------------------------------------------------ small helpers
  G1.reveal = id => {
    const node = document.getElementById(id);
    if (node) node.hidden = false;
    return node;
  };
  G1.onInput = (node, fn) => node.addEventListener("input", fn);
  G1.failed = (id, error) => {
    const node = document.getElementById(id);
    if (!node) return;
    const p = document.createElement("p");
    p.className = "g1-note";
    p.textContent = `This lab could not load its data (${error.message}). Open the page from a web server, not as a local file.`;
    node.replaceChildren(p);
    node.hidden = false;
  };
})();
