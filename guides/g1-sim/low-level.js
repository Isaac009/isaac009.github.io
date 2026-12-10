/* Lesson 2: a PD controller on the G1's right elbow, stepped like the simulator steps it.
   Physics: semi-implicit Euler at 5 ms with implicit joint damping (MuJoCo's Euler integrator),
   torque from the PD law evaluated once per step and clipped to the motor limit,
   gravity torque interpolated from a table computed with the MuJoCo model.
   The arm view replays each run on two pictures rendered from the same model
   (scripts/export_guide_data.py, part "arm"): the robot without its right forearm, and the
   forearm alone at angle 0. Both are seen along the elbow axis with an orthographic camera,
   so turning the forearm picture about the elbow pixel is exactly the joint's rotation;
   a positive angle turns it clockwise on screen, as canvas rotate() does. */
(() => {
  const { fmt } = G1;
  const T_END = 1.5, Q0 = 0.3;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // the chart colours of g1.css: angle (s1), torque (s2), gravity (s3), target (s4)
  const C = { angle: "#ffab78", swept: "rgba(255, 171, 120, .55)", target: "#c3cbbf", spring: "#ffc49f",
              torque: "#99dfd0", gravity: "#d2b8ff", ring: "#43564a", halo: "rgba(30, 40, 34, .85)" };

  const loadImage = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(src));
    img.src = `./${src}`;
  });

  async function pdLab() {
    const box = document.getElementById("pd-lab-box");
    if (!box) return;
    let P;
    try { P = await G1.load("pd.json"); } catch (e) { return G1.failed("pd-lab-box", e); }
    // The arm view is an extra: without its pictures the lab still runs with the plot alone.
    const arm = await G1.load("arm.json")
      .then(A => Promise.all([A, loadImage(A.body.src), loadImage(A.forearm.src)]))
      .catch(() => null);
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
    const timeIn = $("pd-time"), armFig = $("pd-arm"), canvas = armFig.querySelector("canvas");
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

    // ---------------------------------------------------------------- the run at the playhead
    let result, t = T_END;
    const stepAt = s => Math.max(0, Math.floor(s / dt + 1e-6));   // 1.005 / 0.005 is 200.99999... in floating point
    const angleAt = s => {   // the angle is stored after every step: interpolate between steps
      const a = result.angle, f = s / dt, i = stepAt(s);
      if (i >= a.length - 1) return a[a.length - 1][1];
      return a[i][1] + (f - i) * (a[i + 1][1] - a[i][1]);
    };
    const torqueAt = s => result.torque[Math.min(stepAt(s), result.torque.length - 1)][1];   // held for the step
    const sweptUpTo = s => {   // the smallest and largest angle reached so far
      const a = result.angle, n = Math.min(stepAt(s), a.length - 1), q = angleAt(s);
      let lo = Math.min(Q0, q), hi = Math.max(Q0, q);
      for (let i = 0; i <= n; i++) { lo = Math.min(lo, a[i][1]); hi = Math.max(hi, a[i][1]); }
      return [lo, hi];
    };

    // ---------------------------------------------------------------- plot, with the playhead
    const chart = $("pd-chart"), chartFig = chart.closest("figure");
    const chartHeight = () => {   // side by side with the arm: as tall as the arm's column
      if (!arm || armFig.hidden || armFig.offsetTop !== chartFig.offsetTop) return undefined;
      const armContent = [...armFig.children].reduce((h, n) => h + n.offsetHeight, 0);
      const chrome = chartFig.querySelector(".g1-tools").offsetHeight + $("pd-key").offsetHeight + 10;
      return Math.max(210, Math.round(armContent - chrome));
    };
    const draw = G1.lineChart(chart, () => {
      if (!result) return null;
      const deg = v => v * 180 / Math.PI;
      const xs = { xMin: 0, xMax: T_END, xTicks: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], xFormat: v => `${v} s`, vline: t, height: chartHeight() };
      if (view === "angle") {
        const pts = result.angle.map(([s, q]) => [s, deg(q)]);
        const ys = pts.map(p => p[1]).concat([deg(result.target), deg(Q0)]);
        const lo = Math.max(-120, Math.floor((Math.min(...ys) - 8) / 20) * 20);
        const hi = Math.min(180, Math.ceil((Math.max(...ys) + 8) / 20) * 20);
        const ticks = [];
        for (let v = lo; v <= hi; v += (hi - lo) > 120 ? 40 : 20) ticks.push(v);
        return {
          ...xs,
          series: [{ points: pts.map(([s, y]) => [s, G1.clamp(y, lo, hi)]), cls: "s1" }],
          points: [[t, G1.clamp(deg(angleAt(t)), lo, hi)]],
          hlines: [{ y: deg(result.target), label: `target ${fmt(deg(result.target), 0)}°` }],
          yMin: lo, yMax: hi, yTicks: ticks, yFormat: v => `${fmt(v, 0)}°`, xLabel: "Time after the new target",
          ariaLabel: "Elbow angle over time",
        };
      }
      return {
        ...xs,
        series: [{ points: result.torque, cls: "s2" }],
        points: [[t, G1.clamp(torqueAt(t), -30, 30)]],
        hlines: [{ y: limit, label: `motor limit ${limit} N·m` }, { y: -limit, label: "" }],
        yMin: -30, yMax: 30, yTicks: [-30, -20, -10, 0, 10, 20, 30], yFormat: v => `${fmt(v, 0)}`,
        xLabel: "Time after the new target (torque in N·m)", ariaLabel: "Motor torque over time",
      };
    });

    // ---------------------------------------------------------------- the arm
    function drawArm() {
      if (!arm || armFig.hidden) return;
      const [A, bodyImg, foreImg] = arm;
      const cssW = canvas.clientWidth;
      if (!cssW) return;
      const k = cssW / A.body.width, cssH = Math.round(A.body.height * k);   // CSS px per picture px
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        canvas.style.height = `${cssH}px`;
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);   // draw in picture pixels from here on
      const px = v => v / k;                            // a length in CSS px, in picture px
      const [ex, ey] = A.pivot, s = A.px_per_m, reach = A.reach * s;
      const at = (a, rad) => [ex + rad * Math.cos(a), ey + rad * Math.sin(a)];
      const q = angleAt(t), tau = torqueAt(t), target = result.target;
      ctx.lineCap = ctx.lineJoin = "round";
      const stroke = (path, color, width, dash = []) => {   // a dark halo under each line keeps it readable on the robot
        ctx.setLineDash(dash);
        for (const [c, lw] of [[C.halo, width + px(3)], [color, width]]) {
          ctx.beginPath();
          path();
          ctx.strokeStyle = c;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        ctx.setLineDash([]);
      };
      const forearm = a => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(a);
        ctx.drawImage(foreImg, -A.forearm.pivot[0], -A.forearm.pivot[1]);
        ctx.restore();
      };

      ctx.globalAlpha = 0.55;   // the body dimmed, so the forearm stands out
      ctx.drawImage(bodyImg, 0, 0);
      ctx.globalAlpha = 1;

      // the joint's range, the part of it covered so far, the start and the target
      const R = reach + 24;
      stroke(() => ctx.arc(ex, ey, R, P.range[0], P.range[1]), C.ring, px(5));
      const [lo, hi] = sweptUpTo(t);
      if (hi - lo > 1e-3) stroke(() => ctx.arc(ex, ey, R, lo, hi), C.swept, px(5));
      stroke(() => { ctx.moveTo(...at(Q0, R - px(8))); ctx.lineTo(...at(Q0, R + px(8))); }, C.target, px(2));
      stroke(() => { ctx.moveTo(ex, ey); ctx.lineTo(...at(target, R + px(10))); }, C.target, px(1.6), [px(6), px(5)]);
      ctx.globalAlpha = 0.28;   // the forearm at its target
      forearm(target);
      ctx.globalAlpha = 1;
      forearm(q);

      // the spring: a zig-zag between the forearm and its target, thicker for a larger kp
      if (result.kp > 0) {
        const rs = 0.62 * reach, n = 12, amp = px(5);
        stroke(() => {
          for (let j = 0; j <= n; j++) {
            const off = j === 0 || j === n ? 0 : j % 2 ? amp : -amp;
            const p = at(q + (target - q) * j / n, rs + off);
            j ? ctx.lineTo(...p) : ctx.moveTo(...p);
          }
        }, C.spring, px(1.2 + 2.3 * Math.min(result.kp, 200) / 200));
      }

      // gravity on the forearm's centre of mass
      const [cx, cy] = A.com, gx = ex + s * (cx * Math.cos(q) - cy * Math.sin(q)), gy = ey + s * (cx * Math.sin(q) + cy * Math.cos(q));
      const gl = 0.075 * s, head = px(7);
      stroke(() => { ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gl); ctx.moveTo(gx - head * 0.7, gy + gl - head); ctx.lineTo(gx, gy + gl); ctx.lineTo(gx + head * 0.7, gy + gl - head); }, C.gravity, px(2.4));

      // the motor torque: an arc about the elbow, centred on the forearm, longer for more torque
      if (Math.abs(tau) > 0.05) {
        const rt = 0.3 * reach, span = Math.min(1, Math.abs(tau) / limit) * 150 * Math.PI / 180, dir = Math.sign(tau);
        const a0 = q - dir * span / 2, a1 = q + dir * span / 2;
        const [hx, hy] = at(a1, rt), tx = -Math.sin(a1) * dir, ty = Math.cos(a1) * dir;   // tangent, in the torque's direction
        const hl = px(9), hw = px(6);
        stroke(() => {
          ctx.arc(ex, ey, rt, Math.min(a0, a1), Math.max(a0, a1));
          ctx.moveTo(hx - tx * hl + ty * hw, hy - ty * hl - tx * hw);
          ctx.lineTo(hx, hy);
          ctx.lineTo(hx - tx * hl - ty * hw, hy - ty * hl + tx * hw);
        }, C.torque, px(3));
      }

      // where the forearm is on the ring
      const [nx, ny] = at(q, R);
      ctx.beginPath();
      ctx.arc(nx, ny, px(6), 0, 2 * Math.PI);
      ctx.fillStyle = "#fffdf1";
      ctx.fill();
      ctx.lineWidth = px(3);
      ctx.strokeStyle = "#ff965e";
      ctx.stroke();
    }

    // ---------------------------------------------------------------- playback
    let raf = 0, last = 0, timer = 0, scrubbing = false, seen = false;
    const speed = () => +box.querySelector('input[name="pd-speed"]:checked').value;
    const playing = () => raf !== 0;

    function render() {
      drawArm();
      draw();
      timeIn.value = t;
      $("pd-time-value").textContent = `${t.toFixed(3)} s`;
      const q = angleAt(t), deg = q * 180 / Math.PI;
      const outside = q < P.range[0] || q > P.range[1];
      $("pd-arm-caption").textContent = `${t.toFixed(3)} s · elbow ${fmt(deg, 1)}° · motor ${G1.signed(torqueAt(t), 1)} N·m`
        + (outside ? " · past the joint’s limit, which this lab doesn’t stop" : "");
      if (!playing()) canvas.setAttribute("aria-label", `The G1’s right arm seen from its right side, ${t.toFixed(2)} s after the new target: `
        + `elbow at ${fmt(deg, 0)}°, target ${fmt(result.target * 180 / Math.PI, 0)}°.`);
    }
    function frame(now) {
      // a frame's timestamp can be slightly earlier than the performance.now() taken in play()
      t = G1.clamp(t + (now - last) / 1000 * speed(), 0, T_END);
      last = now;
      raf = t < T_END ? requestAnimationFrame(frame) : 0;
      render();
    }
    function stop() {
      clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function play() {
      stop();
      t = 0;
      last = performance.now();
      raf = requestAnimationFrame(frame);
      render();
    }
    function seek(v) {
      stop();
      t = G1.clamp(v, 0, T_END);
      render();
    }

    // drag across the plot to scrub; the plot's margins are lineChart's (54 px left, 22 px right)
    const timeFromPointer = ev => {
      const svg = chart.querySelector("svg"), rect = svg.getBoundingClientRect(), W = +svg.getAttribute("width");
      const x = (ev.clientX - rect.left) * W / rect.width;
      return (x - 54) / (W - 54 - 22) * T_END;
    };
    chart.addEventListener("pointerdown", ev => {
      if (ev.button !== 0) return;
      scrubbing = true;
      chart.setPointerCapture(ev.pointerId);
      seek(timeFromPointer(ev));
    });
    chart.addEventListener("pointermove", ev => { if (scrubbing) seek(timeFromPointer(ev)); });
    for (const type of ["pointerup", "pointercancel"]) chart.addEventListener(type, () => { scrubbing = false; });
    G1.onInput(timeIn, () => seek(+timeIn.value));
    $("pd-play").addEventListener("click", play);

    // ---------------------------------------------------------------- the lab's numbers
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
    }

    // A new setting shows where the run ends at once; once the controls are left alone for a
    // moment, the run replays from the start (unless the reader prefers reduced motion).
    function rerun() {
      update();
      seek(T_END);
      if (seen && !reducedMotion.matches) timer = setTimeout(play, 400);
    }

    preset.addEventListener("change", () => {
      if (preset.value === "custom") return;
      const [kp, kd] = preset.value.split(",").map(Number);
      kpIn.value = kp;
      kdIn.value = kd;
      rerun();
    });
    for (const input of [kpIn, kdIn]) G1.onInput(input, () => { preset.value = "custom"; rerun(); });
    G1.onInput(targetIn, rerun);
    for (const r of box.querySelectorAll('input[name="pd-ff"]')) r.addEventListener("change", rerun);
    for (const r of box.querySelectorAll('input[name="pd-view"]')) r.addEventListener("change", () => {
      view = r.value;
      update();
      render();
    });

    box.hidden = false;
    armFig.hidden = !arm;
    $("pd-play-row").hidden = false;
    update();
    render();
    let lastWidth = 0;
    new ResizeObserver(() => {   // the arm's width sets its height, and the plot's
      if (canvas.clientWidth === lastWidth) return;
      lastWidth = canvas.clientWidth;
      render();
    }).observe(armFig);
    // play the first run when the lab first comes into view
    new IntersectionObserver((entries, io) => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      seen = true;
      if (!reducedMotion.matches) play();
    }, { threshold: 0.35 }).observe(box);
  }

  pdLab();
})();
