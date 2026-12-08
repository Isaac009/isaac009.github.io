/* Shared pieces for the RL for VLAs guide: LangGrid in the browser, SVG drawing,
   line charts and a JavaScript copy of TinyVLA that runs the trained checkpoints. */
(() => {
  const RLV = (window.RLV = {});
  const GRID = (RLV.GRID = 8);
  RLV.COLORS = ["red", "green", "blue", "yellow"];
  RLV.RGB = [[235, 64, 52], [60, 200, 90], [66, 135, 245], [245, 215, 66]];
  RLV.SHAPES = ["ball", "box"];
  RLV.VOCAB = ["<pad>", "go", "move", "reach", "find", "to", "the", "red", "green", "blue", "yellow", "ball", "box"];
  RLV.TEMPLATES = ["go to the {c} {s}", "move to the {c} {s}", "reach the {c} {s}", "find the {c} {s}"];
  RLV.BINS = [-1, 0, 1];
  const ARROWS = { "-1,-1": "↖", "0,-1": "↑", "1,-1": "↗", "-1,0": "←", "0,0": "·", "1,0": "→", "-1,1": "↙", "0,1": "↓", "1,1": "↘" };
  RLV.arrow = (dx, dy) => ARROWS[`${dx},${dy}`];
  RLV.jointToMove = a => [RLV.BINS[Math.floor(a / 3)], RLV.BINS[a % 3]];
  RLV.moveToJoint = (dx, dy) => (dx + 1) * 3 + (dy + 1);
  RLV.hex = rgb => "#" + rgb.map(v => v.toString(16).padStart(2, "0")).join("");
  RLV.pct = (v, digits = 0) => `${(100 * v).toFixed(digits)}%`;
  RLV.fmt = (v, digits = 2) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(digits);
  RLV.signed = (v, digits = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(digits);
  RLV.objectName = o => `${RLV.COLORS[o.color]} ${RLV.SHAPES[o.shape]}`;

  // ------------------------------------------------------------------ data
  const cache = new Map();
  RLV.load = name => {
    if (!cache.has(name)) cache.set(name, fetch(`./data/${name}`).then(r => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return name.endsWith(".bin") ? r.arrayBuffer() : r.json();
    }));
    return cache.get(name);
  };

  RLV.tokenize = text => {
    const ids = text.split(" ").map(w => RLV.VOCAB.indexOf(w));
    while (ids.length < 5) ids.push(0);
    return ids;
  };
  // the instruction naming object j, using the same verb as the layout's original sentence
  RLV.instructionFor = (layout, j) => {
    const verb = layout.text.split(" ")[0];
    const template = RLV.TEMPLATES.find(t => t.startsWith(verb));
    const o = layout.objects[j];
    return template.replace("{c}", RLV.COLORS[o.color]).replace("{s}", RLV.SHAPES[o.shape]);
  };

  // ------------------------------------------------------------------ the world
  class World {
    constructor(layout, target = 0, maxSteps = 20) {
      this.layout = layout;
      this.objects = layout.objects;
      this.target = target;
      this.maxSteps = maxSteps;
      this.text = target === 0 ? layout.text : RLV.instructionFor(layout, target);
      this.instr = RLV.tokenize(this.text);
      this.reset();
    }
    reset(agent = this.layout.agent) {
      this.agent = [...agent];
      this.t = 0;
      this.done = false;
      this.outcome = null;
      this.path = [[...this.agent]];
      return this;
    }
    objectAt(x, y) { return this.objects.findIndex(o => o.pos[0] === x && o.pos[1] === y); }
    step(dx, dy) {
      if (this.done) return 0;
      this.agent = [Math.min(GRID - 1, Math.max(0, this.agent[0] + dx)), Math.min(GRID - 1, Math.max(0, this.agent[1] + dy))];
      this.t += 1;
      this.path.push([...this.agent]);
      const hit = this.objectAt(...this.agent);
      if (hit === this.target) { this.done = true; this.outcome = "success"; return 1; }
      if (hit >= 0) { this.done = true; this.outcome = "wrong_object"; return 0; }
      if (this.t >= this.maxSteps) { this.done = true; this.outcome = "timeout"; }
      return 0;
    }
    // shortest distance (8-connected) from every cell to the target, never through another object
    distances() {
      const INF = 1e6, dist = new Array(GRID * GRID).fill(INF);
      const [gx, gy] = this.objects[this.target].pos;
      const blocked = new Set(this.objects.filter((_, j) => j !== this.target).map(o => o.pos[1] * GRID + o.pos[0]));
      dist[gy * GRID + gx] = 0;
      const queue = [[gx, gy]];
      while (queue.length) {
        const [x, y] = queue.shift();
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const nx = x + dx, ny = y + dy, k = ny * GRID + nx;
          if ((dx || dy) && nx >= 0 && ny >= 0 && nx < GRID && ny < GRID && !blocked.has(k) && dist[k] === INF) {
            dist[k] = dist[y * GRID + x] + 1;
            queue.push([nx, ny]);
          }
        }
      }
      return dist;
    }
    expertMove(random = Math.random) {
      const dist = this.distances();
      let best = [], bestD = Infinity;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = this.agent[0] + dx, ny = this.agent[1] + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
        const d = dist[ny * GRID + nx];
        if (d < bestD) { best = [[dx, dy]]; bestD = d; } else if (d === bestD) best.push([dx, dy]);
      }
      return best[Math.floor(random() * best.length)];
    }
  }
  RLV.World = World;

  // a small seeded random generator, so "random agent" replays are repeatable
  RLV.rng = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ------------------------------------------------------------------ drawing the table
  const NS = "http://www.w3.org/2000/svg";
  const C = 40;
  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  }
  RLV.el = el;

  /* opts: heat (64 values in [0,1]), heatLabels (64 strings), arrows (64 strings), path ([[x,y]]),
           ghostPaths ([{path, cls}]), hideAgent, highlight (cell index), marks ({index: cls}) */
  RLV.drawWorld = (svg, world, opts = {}) => {
    svg.setAttribute("viewBox", `0 0 ${GRID * C} ${GRID * C}`);
    svg.replaceChildren();
    el("rect", { width: GRID * C, height: GRID * C, class: "rlv-table" }, svg);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      const k = y * GRID + x;
      const cell = el("rect", { x: x * C + .5, y: y * C + .5, width: C - 1, height: C - 1, class: "rlv-cell", "data-cell": k }, svg);
      if (opts.heat) cell.setAttribute("style", `fill-opacity:${(0.1 + 0.9 * opts.heat[k]).toFixed(3)}`), cell.classList.add("rlv-heat");
      if (opts.marks && opts.marks[k]) cell.classList.add(opts.marks[k]);
    }
    for (const ghost of opts.ghostPaths || []) drawPath(svg, ghost.path, ghost.cls);
    if (opts.path) drawPath(svg, opts.path, "rlv-path");
    world.objects.forEach((o, j) => {
      const [x, y] = o.pos, g = el("g", { class: "rlv-object" + (j === world.target && opts.showTarget ? " is-target" : "") }, svg);
      const fill = RLV.hex(RLV.RGB[o.color]);
      if (o.shape === 0) el("circle", { cx: x * C + C / 2, cy: y * C + C / 2, r: 13, fill }, g);
      else el("rect", { x: x * C + 8, y: y * C + 8, width: 24, height: 24, rx: 2, fill }, g);
      el("title", {}, g).textContent = RLV.objectName(o) + (j === world.target ? " (named in the instruction)" : "");
    });
    if (opts.arrows || opts.heatLabels) for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      const k = y * GRID + x;
      if (world.objectAt(x, y) >= 0) continue;
      if (opts.arrows && opts.arrows[k]) el("text", { x: x * C + C / 2, y: y * C + (opts.heatLabels ? 19 : 26), class: "rlv-arrow" }, svg).textContent = opts.arrows[k];
      if (opts.heatLabels && opts.heatLabels[k]) el("text", { x: x * C + C / 2, y: y * C + 34, class: "rlv-heat-label" }, svg).textContent = opts.heatLabels[k];
    }
    if (!opts.hideAgent) {
      const [ax, ay] = world.agent;
      el("circle", { cx: ax * C + C / 2, cy: ay * C + C / 2, r: 14, class: "rlv-robot" }, svg);
    }
    if (opts.highlight != null) {
      const x = opts.highlight % GRID, y = Math.floor(opts.highlight / GRID);
      el("rect", { x: x * C + 2, y: y * C + 2, width: C - 4, height: C - 4, class: "rlv-focus" }, svg);
    }
  };
  function drawPath(svg, path, cls) {
    if (!path || path.length < 2) return;
    el("polyline", { points: path.map(([x, y]) => `${x * C + C / 2},${y * C + C / 2}`).join(" "), class: cls }, svg);
    for (const [x, y] of path.slice(1)) el("circle", { cx: x * C + C / 2, cy: y * C + C / 2, r: 3.2, class: cls + "-dot" }, svg);
  }
  RLV.cellFromEvent = (svg, event) => {
    const box = svg.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) / box.width * GRID), y = Math.floor((event.clientY - box.top) / box.height * GRID);
    return x >= 0 && y >= 0 && x < GRID && y < GRID ? [x, y] : null;
  };

  // ------------------------------------------------------------------ line charts
  /* spec: { series: [{label, points: [[x,y]], cls}], xLabel, yLabel, xMax, yMin, yMax,
             yTicks, xTicks, yFormat, xFormat, hlines: [{y, label}], band: [x0, x1] } */
  RLV.lineChart = (holder, getSpec) => {
    const svg = el("svg", { class: "rlv-chart-svg", role: "img" });
    holder.appendChild(svg);
    const draw = () => {
      const spec = getSpec();
      const W = Math.max(280, holder.clientWidth), H = Math.round(Math.min(340, Math.max(220, W * 0.5)));
      const m = { l: 52, r: 28, t: 14, b: 44 };
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      svg.setAttribute("aria-label", spec.ariaLabel || spec.yLabel);
      svg.replaceChildren();
      const yMin = spec.yMin ?? 0, yMax = spec.yMax ?? 1, xMax = spec.xMax, xMin = spec.xMin ?? 0;
      const X = x => m.l + (x - xMin) / (xMax - xMin) * (W - m.l - m.r);
      const Y = y => H - m.b - (y - yMin) / (yMax - yMin) * (H - m.t - m.b);
      const yf = spec.yFormat || (v => RLV.pct(v)), xf = spec.xFormat || (v => v.toLocaleString("en-US"));
      if (spec.band) el("rect", { x: X(spec.band[0]), y: m.t, width: X(spec.band[1]) - X(spec.band[0]), height: H - m.t - m.b, class: "rlv-band" }, svg);
      for (const v of spec.yTicks || [0, .25, .5, .75, 1]) {
        el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "rlv-gridline" }, svg);
        el("text", { x: m.l - 8, y: Y(v) + 4, class: "rlv-tick", "text-anchor": "end" }, svg).textContent = yf(v);
      }
      for (const v of spec.xTicks) {
        el("line", { x1: X(v), x2: X(v), y1: H - m.b, y2: H - m.b + 5, class: "rlv-axis" }, svg);
        el("text", { x: X(v), y: H - m.b + 19, class: "rlv-tick", "text-anchor": "middle" }, svg).textContent = xf(v);
      }
      el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: "rlv-axis" }, svg);
      el("text", { x: (m.l + W - m.r) / 2, y: H - 6, class: "rlv-axis-label", "text-anchor": "middle" }, svg).textContent = spec.xLabel;
      for (const h of spec.hlines || []) {
        el("line", { x1: m.l, x2: W - m.r, y1: Y(h.y), y2: Y(h.y), class: "rlv-hline" }, svg);
        el("text", { x: W - m.r - 4, y: Y(h.y) - 5, class: "rlv-hline-label", "text-anchor": "end" }, svg).textContent = h.label;
      }
      for (const s of spec.series) {
        if (!s.points.length) continue;
        el("polyline", { points: s.points.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" "), class: `rlv-line ${s.cls || ""}` }, svg);
        if (s.marks) for (const [x, y] of s.points) el("circle", { cx: X(x), cy: Y(y), r: s.markRadius || 3.5, class: `rlv-mark ${s.cls || ""}` }, svg);
      }
    };
    new ResizeObserver(draw).observe(holder);
    return draw;
  };
  RLV.movingAverage = (ys, k) => ys.map((_, i) => {
    const lo = Math.max(0, i - k + 1);
    let s = 0;
    for (let j = lo; j <= i; j++) s += ys[j];
    return s / (i - lo + 1);
  });

  // ------------------------------------------------------------------ TinyVLA in JavaScript
  // Same computation as common/tiny_vla.py: patchify + positions, words, 3 query tokens,
  // 2 pre-LayerNorm transformer blocks (4 heads), final LayerNorm, action and value heads.
  RLV.renderImage = world => {
    const img = new Float32Array(3 * 32 * 32).fill(24 / 255);
    const paint = (cx, cy, rgb, mask) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (mask(i, j))
        for (let c = 0; c < 3; c++) img[c * 1024 + (cy * 4 + i) * 32 + cx * 4 + j] = rgb[c] / 255;
    };
    for (const o of world.objects) {
      const corner = (i, j) => (i === 0 || i === 3) && (j === 0 || j === 3);
      paint(o.pos[0], o.pos[1], RLV.RGB[o.color], o.shape === 0 ? (i, j) => !corner(i, j) : () => true);
    }
    const [ax, ay] = world.agent;
    paint(ax, ay, [24, 24, 24], () => true);
    paint(ax, ay, [255, 255, 255], (i, j) => i === 0 || i === 3 || j === 0 || j === 3);
    return img;
  };

  function erf(x) {  // Numerical Recipes erfc approximation, fractional error < 1.2e-7
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
      t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? 1 - r : r - 1;
  }
  const gelu = x => 0.5 * x * (1 + erf(x / Math.SQRT2));

  class TinyVLA {
    static async load(name) {
      const [manifest, buffer] = await Promise.all([RLV.load("weights/manifest.json"), RLV.load(`weights/${name}.bin`)]);
      const all = new Float32Array(buffer), entry = manifest[name], p = {};
      for (const { name: key, shape, offset } of entry.params) p[key] = all.subarray(offset, offset + shape.reduce((a, b) => a * b, 1));
      return new TinyVLA(p, entry.config);
    }
    constructor(p, config) {
      this.p = p;
      this.d = config.d_model;
      this.heads = config.n_heads;
      this.layers = config.n_layers;
      this.hidden = config.mlp_ratio * config.d_model;
    }
    // y = W x + b for one row; W is (out, in) row-major
    linear(W, b, x, xo, out, oo, nIn, nOut) {
      for (let o = 0; o < nOut; o++) {
        let s = b ? b[o] : 0;
        const wo = o * nIn;
        for (let i = 0; i < nIn; i++) s += W[wo + i] * x[xo + i];
        out[oo + o] = s;
      }
    }
    layerNorm(x, xo, w, b, out, oo) {
      const d = this.d;
      let mean = 0, v = 0;
      for (let i = 0; i < d; i++) mean += x[xo + i];
      mean /= d;
      for (let i = 0; i < d; i++) v += (x[xo + i] - mean) ** 2;
      const inv = 1 / Math.sqrt(v / d + 1e-5);
      for (let i = 0; i < d; i++) out[oo + i] = (x[xo + i] - mean) * inv * w[i] + b[i];
    }
    /* world -> { logits: [[3],[3]] (dx, dy), value, attention: [layer][query 0|1] -> Float32Array(72) } */
    forward(world) {
      const { p, d } = this, H = this.heads, hd = d / H, N = 3 + 5 + 64, scale = 1 / Math.sqrt(hd);
      const image = RLV.renderImage(world), instr = world.instr;
      const x = new Float32Array(N * d);
      x.set(p["action_queries"], 0);
      x.set(p["value_query"], 2 * d);
      for (let k = 0; k < 5; k++) for (let i = 0; i < d; i++)
        x[(3 + k) * d + i] = p["word_embed.weight"][instr[k] * d + i] + p["word_pos"][k * d + i];
      const cw = p["patch_embed.weight"], cb = p["patch_embed.bias"], pw = p["pos_embed.weight"], pb = p["pos_embed.bias"];
      for (let py = 0; py < 8; py++) for (let px = 0; px < 8; px++) {
        const row = (8 + py * 8 + px) * d, cx = px / 7 * 2 - 1, cy = py / 7 * 2 - 1;
        for (let o = 0; o < d; o++) {
          let s = cb[o] + pw[o * 2] * cx + pw[o * 2 + 1] * cy + pb[o];
          for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
            s += cw[((o * 3 + c) * 4 + i) * 4 + j] * image[c * 1024 + (py * 4 + i) * 32 + px * 4 + j];
          x[row + o] = s;
        }
      }
      const masked = (i, j) => (j === 2 && i !== 2) || (j >= 3 && j < 8 && instr[j - 3] === 0);
      const h = new Float32Array(N * d), qkv = new Float32Array(N * 3 * d), attnOut = new Float32Array(N * d);
      const tmp = new Float32Array(d), hid = new Float32Array(this.hidden), scores = new Float32Array(N);
      const attention = [];
      for (let l = 0; l < this.layers; l++) {
        const pre = `blocks.${l}.`, last = l === this.layers - 1;
        const rows = last ? [0, 1, 2] : [...Array(N).keys()];   // the last layer only needs the 3 query tokens
        for (let t = 0; t < N; t++) this.layerNorm(x, t * d, p[pre + "ln1.weight"], p[pre + "ln1.bias"], h, t * d);
        const Wi = p[pre + "attn.in_proj_weight"], bi = p[pre + "attn.in_proj_bias"];
        for (let t = 0; t < N; t++) {
          // keys and values for every token; queries only where needed
          for (let o = (rows.includes(t) ? 0 : d); o < 3 * d; o++) {
            let s = bi[o];
            for (let i = 0; i < d; i++) s += Wi[o * d + i] * h[t * d + i];
            qkv[t * 3 * d + o] = s;
          }
        }
        const avg = [new Float32Array(N), new Float32Array(N)];
        for (const t of rows) {
          for (let hh = 0; hh < H; hh++) {
            let max = -Infinity;
            for (let j = 0; j < N; j++) {
              if (masked(t, j)) { scores[j] = -Infinity; continue; }
              let s = 0;
              for (let i = 0; i < hd; i++) s += qkv[t * 3 * d + hh * hd + i] * qkv[j * 3 * d + d + hh * hd + i];
              scores[j] = s * scale;
              if (scores[j] > max) max = scores[j];
            }
            let sum = 0;
            for (let j = 0; j < N; j++) { scores[j] = scores[j] === -Infinity ? 0 : Math.exp(scores[j] - max); sum += scores[j]; }
            for (let i = 0; i < hd; i++) attnOut[t * d + hh * hd + i] = 0;
            for (let j = 0; j < N; j++) {
              const w = scores[j] / sum;
              if (t < 2) avg[t][j] += w / H;
              if (!w) continue;
              for (let i = 0; i < hd; i++) attnOut[t * d + hh * hd + i] += w * qkv[j * 3 * d + 2 * d + hh * hd + i];
            }
          }
        }
        attention.push(avg);
        for (const t of rows) {
          this.linear(p[pre + "attn.out_proj.weight"], p[pre + "attn.out_proj.bias"], attnOut, t * d, tmp, 0, d, d);
          for (let i = 0; i < d; i++) x[t * d + i] += tmp[i];
          this.layerNorm(x, t * d, p[pre + "ln2.weight"], p[pre + "ln2.bias"], tmp, 0);
          this.linear(p[pre + "mlp.0.weight"], p[pre + "mlp.0.bias"], tmp, 0, hid, 0, d, this.hidden);
          for (let i = 0; i < this.hidden; i++) hid[i] = gelu(hid[i]);
          this.linear(p[pre + "mlp.2.weight"], p[pre + "mlp.2.bias"], hid, 0, tmp, 0, this.hidden, d);
          for (let i = 0; i < d; i++) x[t * d + i] += tmp[i];
        }
      }
      const out = new Float32Array(d), logits = [];
      for (let t = 0; t < 2; t++) {
        this.layerNorm(x, t * d, p["norm.weight"], p["norm.bias"], out, 0);
        const l3 = new Float32Array(3);
        this.linear(p["action_head.weight"], p["action_head.bias"], out, 0, l3, 0, d, 3);
        logits.push([...l3]);
      }
      this.layerNorm(x, 2 * d, p["norm.weight"], p["norm.bias"], out, 0);
      const v1 = new Float32Array(d), v2 = new Float32Array(1);
      this.linear(p["value_head.0.weight"], p["value_head.0.bias"], out, 0, v1, 0, d, d);
      for (let i = 0; i < d; i++) v1[i] = Math.tanh(v1[i]);
      this.linear(p["value_head.2.weight"], p["value_head.2.bias"], v1, 0, v2, 0, d, 1);
      return { logits, value: v2[0], attention };
    }
  }
  RLV.TinyVLA = TinyVLA;
  RLV.softmax = (logits, T = 1) => {
    const m = Math.max(...logits), e = logits.map(v => Math.exp((v - m) / T)), s = e.reduce((a, b) => a + b, 0);
    return e.map(v => v / s);
  };
  RLV.argmax = xs => xs.indexOf(Math.max(...xs));
  RLV.sample = (probs, random = Math.random) => {
    let u = random(), i = 0;
    for (; i < probs.length - 1; i++) { u -= probs[i]; if (u < 0) break; }
    return i;
  };
  // play one episode; returns the world (with path and outcome)
  RLV.playEpisode = (model, world, { greedy = true, temperature = 1, random = Math.random } = {}) => {
    while (!world.done) {
      const { logits } = model.forward(world);
      const tok = logits.map(l => greedy ? RLV.argmax(l) : RLV.sample(RLV.softmax(l, temperature), random));
      world.step(RLV.BINS[tok[0]], RLV.BINS[tok[1]]);
    }
    return world;
  };
  RLV.outcomeLabel = { success: "Success", wrong_object: "Wrong object", timeout: "Timeout" };
})();
