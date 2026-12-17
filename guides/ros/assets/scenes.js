/* Small, deterministic teaching diagrams. No ROS connections or animation. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const C = { accent: '#ad4824', ink: '#1e302b', muted: '#526159', paper: '#f7f7f0', line: '#cbd3c8', soft: '#eee5d9', white: '#fffef9' };
  const number = (value, digits = 2) => Number(value).toLocaleString('en-US', {maximumFractionDigits: digits});
  const radians = degrees => degrees * Math.PI / 180;

  function painter(svg) {
    const add = (tag, attributes = {}, content) => {
      const node = document.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      if (content !== undefined) node.textContent = content;
      svg.append(node);
      return node;
    };
    const text = (x, y, content, options = {}) => add('text', {x, y, fill: C.ink, 'font-family': 'Arial, sans-serif', 'font-size': 13, ...options}, content);
    const line = (x1, y1, x2, y2, options = {}) => add('line', {x1, y1, x2, y2, stroke: C.line, 'stroke-width': 1.5, ...options});
    const box = (x, y, width, height, options = {}) => add('rect', {x, y, width, height, rx: 4, fill: C.white, stroke: C.line, ...options});
    const circle = (cx, cy, r, options = {}) => add('circle', {cx, cy, r, fill: C.ink, ...options});
    const arrow = (x1, y1, x2, y2, color = C.ink, options = {}) => {
      line(x1, y1, x2, y2, {stroke: color, 'stroke-width': 2, ...options});
      const a = Math.atan2(y2 - y1, x2 - x1);
      const points = [[x2, y2], [x2 - 7 * Math.cos(a - .45), y2 - 7 * Math.sin(a - .45)], [x2 - 7 * Math.cos(a + .45), y2 - 7 * Math.sin(a + .45)]];
      add('polygon', {points: points.map(point => point.join(',')).join(' '), fill: color});
    };
    const center = (x, y, content, options = {}) => text(x, y, content, {'text-anchor': 'middle', ...options});
    const note = content => center(225, 198, content, {'font-size': 12, fill: C.muted});
    return {add, text, line, box, circle, arrow, center, note};
  }

  const scenes = {
    environment(s, v, r) {
      const node = (x, y, title, domain) => {
        s.box(x, y, 140, 48);
        s.center(x + 70, y + 19, title, {'font-weight': 600});
        s.center(x + 70, y + 38, `Domain ${domain}`, {fill: C.muted});
      };
      const connection = (x, allowed) => {
        if (allowed) s.arrow(225, 92, x, 122, C.accent);
        else s.line(225, 92, x, 122, {stroke: C.muted, 'stroke-dasharray': '4 4'});
      };
      connection(95, r.listenerConnection); connection(355, r.shouterConnection);
      node(155, 44, 'Talker', v.talker);
      node(25, 122, 'Listener', v.listener);
      node(285, 122, 'Shouter', v.shouter);
      s.center(80, 110, r.listenerConnection ? 'Allowed' : 'Isolated', {fill: r.listenerConnection ? C.accent : C.muted});
      s.center(370, 110, r.shouterConnection ? 'Allowed' : 'Isolated', {fill: r.shouterConnection ? C.accent : C.muted});
      s.note(`${r.connections} of 2 subscriptions allowed by domain equality`);
    },
    topics(s, v, r) {
      s.box(18, 72, 105, 54); s.center(70.5, 94, 'Publisher', {'font-weight': 600}); s.center(70.5, 115, `${v.rate} msg/s`);
      s.box(328, 72, 105, 54); s.center(380.5, 94, 'Callback', {'font-weight': 600}); s.center(380.5, 115, `${number(r.capacity, 1)} msg/s`);
      s.arrow(124, 99, 137, 99, C.muted); s.arrow(311, 99, 326, 99, C.muted);
      s.center(224, 58, 'Depth 10 queue', {fill: C.muted});
      for (let i = 0; i < 10; i++) s.box(140 + i * 17, 85, 14, 28, {rx: 2, fill: i < Math.min(r.pending, 10) ? C.accent : C.paper});
      s.center(224, 143, `${Math.min(r.pending, 10)} / 10 slots occupied`);
      s.center(224, 168, `${r.pending} pending · ${r.overflow} beyond capacity`, {fill: r.overflow ? C.accent : C.ink});
      s.note(`Teaching queue after ${v.duration} s · uniform arrivals`);
    },
    parameters(s, v, r) {
      s.box(20, 76, 155, 64, {stroke: r.mismatch ? C.accent : C.line});
      s.center(97.5, 98, 'Requested parameter', {fill: C.muted});
      s.center(97.5, 124, `${number(v.requested)} Hz`, {'font-size': 22, 'font-weight': 600});
      s.arrow(177, 108, 225, 108, r.mismatch ? C.accent : C.ink);
      s.circle(300, 107, 55, {fill: C.paper, stroke: C.line, 'stroke-width': 2});
      for (let i = 0; i <= 10; i++) {
        const a = radians(135 + i * 27);
        s.line(300 + 47 * Math.cos(a), 107 + 47 * Math.sin(a), 300 + 53 * Math.cos(a), 107 + 53 * Math.sin(a), {stroke: C.muted});
      }
      const a = radians(135 + Math.max(0, Math.min(20, r.effective)) / 20 * 270);
      s.line(300 + 36 * Math.cos(a), 107 + 36 * Math.sin(a), 300 + 52 * Math.cos(a), 107 + 52 * Math.sin(a), {stroke: C.accent, 'stroke-width': 4});
      s.center(300, 105, `${number(r.effective)} Hz`, {'font-size': 21, 'font-weight': 600});
      s.center(300, 126, 'Actual timer', {'font-size': 12, fill: C.muted});
      s.center(300, 174, `0–20 Hz dial · ${number(r.period, 1)} ms period`, {'font-size': 12});
      s.note(r.mismatch ? 'Stored request and running timer disagree' : `${r.ticks} ideal ticks in ${v.seconds} seconds`);
    },
    services(s, v, r) {
      const scale = time => 30 + time / v.end * 390;
      const ticks = Math.floor(v.end * v.rate + 1e-9);
      const stride = Math.max(1, Math.ceil(ticks / 55));
      s.line(30, 104, 420, 104, {stroke: C.muted});
      for (let i = 1; i <= ticks; i += stride) {
        const time = i / v.rate;
        s.line(scale(time), 96, scale(time), 112, {stroke: r.resetApplied && time >= v.resetAt ? C.accent : C.muted, 'stroke-width': 2});
      }
      s.text(30, 129, '0 s', {fill: C.muted}); s.text(420, 129, `${v.end} s`, {'text-anchor': 'end', fill: C.muted});
      if (r.resetApplied) {
        const x = scale(v.resetAt);
        s.arrow(x, 66, x, 94, C.accent);
        s.text(x, 52, `Reset at ${number(v.resetAt)} s`, {'text-anchor': x < 120 ? 'start' : x > 330 ? 'end' : 'middle', fill: C.accent});
      } else s.center(225, 61, `Reset at ${number(v.resetAt)} s is outside this window`, {fill: C.muted});
      s.box(25, 144, 190, 32); s.box(235, 144, 190, 32);
      s.center(120, 165, r.resetApplied ? `Returned count: ${r.returnedCount}` : 'No reset response yet');
      s.center(330, 165, `Final stored count: ${r.storedCount}`);
      s.note(stride > 1 ? 'Selected ticks shown · reset precedes a simultaneous tick' : 'Each mark is a tick · reset precedes a simultaneous tick');
    },
    motion(s, v, r) {
      const x = 120, y = 112, goalX = x + 35 * v.distance;
      const a = radians(v.heading);
      s.line(30, y, 420, y, {'stroke-dasharray': '3 4'});
      s.add('path', {d: `M${x},${y} L${x + 48 * Math.cos(.5)},${y - 48 * Math.sin(.5)} A48,48 0 0 1 ${x + 48 * Math.cos(.5)},${y + 48 * Math.sin(.5)} Z`, fill: C.soft, stroke: C.line});
      s.circle(goalX, y, 9, {fill: 'none', stroke: C.accent, 'stroke-width': 2});
      s.line(goalX - 13, y, goalX + 13, y, {stroke: C.accent}); s.line(goalX, y - 13, goalX, y + 13, {stroke: C.accent});
      s.center(Math.max(165, goalX), 68, `Goal · ${number(v.distance)} units away`, {fill: C.accent});
      const body = s.add('g', {transform: `translate(${x} ${y}) rotate(${v.heading})`});
      const part = (tag, attrs) => { const node = document.createElementNS(NS, tag); for (const [k, value] of Object.entries(attrs)) node.setAttribute(k, value); body.append(node); };
      part('ellipse', {cx: 0, cy: 0, rx: 16, ry: 12, fill: C.ink}); part('circle', {cx: 18, cy: 0, r: 5, fill: C.ink});
      for (const footY of [-13, 13]) for (const footX of [-8, 8]) part('circle', {cx: footX, cy: footY, r: 3, fill: C.ink});
      s.arrow(x + 24 * Math.cos(a), y + 24 * Math.sin(a), x + (45 + 17 * r.linearSpeed) * Math.cos(a), y + (45 + 17 * r.linearSpeed) * Math.sin(a), r.linearSpeed ? C.accent : C.muted);
      s.text(25, 171, r.linearSpeed ? 'Forward gate open' : v.distance < .1 ? 'Within tolerance: stop' : 'Turn before driving', {'font-weight': 600});
      s.text(425, 171, `ω ${number(r.angularSpeed)} rad/s`, {'text-anchor': 'end'});
      s.note(`Snapshot · heading error ${number(v.heading)}° · v ${number(r.linearSpeed)} units/s`);
    },
    bags(s, v, r) {
      const duration = 147.552764154;
      const largest = Math.max(duration, r.duration);
      s.text(20, 60, 'Recorded time', {'font-weight': 600}); s.text(20, 80, `${number(duration, 2)} s`, {fill: C.muted});
      s.box(160, 48, 265 * duration / largest, 25, {fill: C.line, stroke: 'none'});
      s.text(20, 112, `${number(v.rate)}× replay`, {'font-weight': 600}); s.text(20, 132, `${number(r.duration, 2)} s`, {fill: C.muted});
      s.box(160, 100, 265 * r.duration / largest, 25, {fill: C.accent, stroke: 'none'});
      s.text(20, 165, 'Reader queue', {'font-weight': 600});
      s.box(160, 150, 265, 18, {fill: C.paper});
      s.box(160, 150, 265 * Math.min(1, r.arrivals / v.depth), 18, {fill: C.ink, stroke: 'none'});
      s.center(292.5, 185, `${r.arrivals} arrivals / ${v.depth} slots`, {'font-size': 12});
      s.note(`Uniform-arrival queue · ${r.overflow} messages beyond capacity`);
    },
    transforms(s, v, r) {
      s.center(112, 45, 'World frame', {'font-weight': 600}); s.center(337, 45, 'Follower frame', {'font-weight': 600});
      s.line(225, 48, 225, 174);
      for (const cx of [112, 337]) {
        s.line(cx - 75, 123, cx + 75, 123, {'stroke-dasharray': '3 3'}); s.line(cx, 56, cx, 172, {'stroke-dasharray': '3 3'});
        s.arrow(cx, 123, cx + 66, 123, C.muted); s.arrow(cx, 123, cx, 65, C.muted);
        s.text(cx + 71, 127, '+x', {'font-size': 11, fill: C.muted}); s.text(cx + 5, 69, '+y', {'font-size': 11, fill: C.muted});
        s.circle(cx, 123, 5);
      }
      const tx = 112 + v.worldDx * 16, ty = 123 - (1 + v.offset) * 16;
      s.line(tx, 107, tx, ty, {stroke: C.accent, 'stroke-width': 2});
      s.circle(tx, 107, 5, {fill: C.paper, stroke: C.muted, 'stroke-width': 2});
      s.circle(tx, ty, 5, {fill: C.accent});
      const a = radians(v.heading);
      s.arrow(112, 123, 112 + 29 * Math.cos(a), 123 - 29 * Math.sin(a));
      s.circle(337 + r.localX * 16, 123 - r.localY * 16, 5, {fill: C.accent});
      s.text(25, 184, '● target   ○ turtle1', {'font-size': 12, fill: C.muted});
      s.text(425, 184, `x ${number(r.localX)} · y ${number(r.localY)}`, {'text-anchor': 'end', 'font-size': 12});
      s.note('Same target point · two coordinate descriptions');
    },
    description(s, v, r) {
      s.box(179, 55, 92, 98, {fill: C.soft, stroke: C.ink});
      s.line(165, 108, 285, 108, {stroke: C.ink, 'stroke-width': 3});
      const height = v.radius * 400;
      for (const [x, rate] of [[155, r.left], [275, r.right]]) {
        s.box(x, 108 - height / 2, 20, height, {fill: C.ink, stroke: C.ink});
        if (Math.abs(rate) > 1e-8) s.arrow(x + 10, 108, x + 10, 108 - Math.sign(rate) * (22 + Math.min(24, Math.abs(rate) * 2)), C.accent);
      }
      s.arrow(225, 125, 225, 73, C.ink);
      s.center(225, 145, 'base_link', {'font-size': 12});
      s.center(78, 80, 'Left wheel', {fill: C.muted}); s.center(78, 105, `${number(r.left)}`, {'font-size': 21, 'font-weight': 600}); s.center(78, 124, 'rad/s', {fill: C.muted});
      s.center(373, 80, 'Right wheel', {fill: C.muted}); s.center(373, 105, `${number(r.right)}`, {'font-size': 21, 'font-weight': 600}); s.center(373, 124, 'rad/s', {fill: C.muted});
      s.line(165, 168, 285, 168); s.line(165, 162, 165, 174); s.line(285, 162, 285, 174);
      s.center(225, 187, `0.34 m separation · radius ${number(v.radius)} m`, {'font-size': 12});
      s.note('Ideal top view · arrows show wheel direction');
    },
    actions(s, v, r) {
      s.center(225, 48, 'One worker is occupied by the execute loop', {fill: C.muted});
      for (let i = 0; i < 4; i++) {
        const x = 18 + i * 108, active = i < v.workers;
        s.box(x, 65, 90, 72, {fill: active ? (i === 0 ? C.soft : C.white) : C.paper, stroke: active ? C.ink : C.line, 'stroke-dasharray': active ? '' : '4 3'});
        s.center(x + 45, 85, `Worker ${i + 1}`, {'font-size': 12, fill: active ? C.ink : C.muted});
        s.center(x + 45, 106, active ? (i === 0 ? 'Execute' : 'Callbacks') : 'Not added', {'font-size': 13, 'font-weight': active ? 600 : 400});
        if (active) s.center(x + 45, 125, i === 0 ? `${v.sleepMs} ms sleep` : '1,000 ms/s', {'font-size': 11, fill: C.muted});
      }
      s.text(20, 165, `Pose work: ${60 * v.callbackMs} ms/s`, {'font-size': 12});
      s.text(430, 165, `Spare: ${number(r.spare, 0)} ms/s`, {'text-anchor': 'end', 'font-size': 12, fill: r.spare < 0 ? C.accent : C.ink});
      s.note('Capacity budget only · no real callbacks are running');
    },
    odometry(s, v, r, levelIndex) {
      if (levelIndex < 2) {
        s.line(235, 40, 235, 181);
        s.center(45, 58, 'Left wheel', {fill: C.muted, 'font-size': 12});
        s.center(181, 58, 'Right wheel', {fill: C.muted, 'font-size': 12});
        s.center(45, 83, number(r.left), {'font-size': 19, 'font-weight': 600});
        s.center(181, 83, number(r.right), {'font-size': 19, 'font-weight': 600});
        s.center(45, 101, 'rad/s', {'font-size': 12, fill: C.muted});
        s.center(181, 101, 'rad/s', {'font-size': 12, fill: C.muted});
        s.box(101, 94, 24, 38, {fill: C.soft});
        s.add('polygon', {points: '105,94 121,94 113,84', fill: C.ink});
        for (const [x, rate] of [[85, r.left], [129, r.right]]) {
          s.box(x, 94, 12, 38, {fill: C.ink, stroke: C.ink});
          if (Math.abs(rate) > 1e-8) {
            s.arrow(x + 6, 113, x + 6, 113 - Math.sign(rate) * (12 + Math.min(24, Math.abs(rate) * 2)), C.accent);
          }
        }
        s.center(113, 155, `Right − left: ${number(r.gap)} rad/s`, {'font-size': 12});
        s.center(113, 177, 'Arrows show wheel direction', {'font-size': 11, fill: C.muted});

        s.center(335, 47, 'Ideal path over 1 second', {'font-size': 12, 'font-weight': 600});
        const origin = {x: 335, y: 119};
        const scale = 46; // pixels per metre; fixed across all control settings
        const path = Array.from({length: 41}, (_, index) => {
          const time = index / 40;
          const forward = Math.abs(v.yaw) < 1e-8 ? v.speed * time : v.speed * Math.sin(v.yaw * time) / v.yaw;
          const left = Math.abs(v.yaw) < 1e-8 ? 0 : v.speed * (1 - Math.cos(v.yaw * time)) / v.yaw;
          return [origin.x - left * scale, origin.y - forward * scale];
        });
        s.line(origin.x, 69, origin.x, 169, {'stroke-dasharray': '3 3'});
        s.add('polyline', {points: path.map(point => point.join(',')).join(' '), fill: 'none', stroke: C.accent, 'stroke-width': 3});
        s.circle(origin.x, origin.y, 4, {fill: C.ink});
        const end = path[path.length - 1];
        s.arrow(end[0], end[1], end[0] - Math.sin(v.yaw) * 18, end[1] - Math.cos(v.yaw) * 18, C.accent);
        s.center(335, 180, 'Dot: start · arrow: final heading', {'font-size': 11, fill: C.muted});
        s.note('0.08 m wheels · 0.34 m separation · ideal constant command');
        return;
      }
      s.text(20, 58, 'Fixed step', {'font-weight': 600}); s.text(20, 79, '33.33 ms', {fill: C.muted});
      s.box(160, 48, 260 / 3, 25, {fill: C.line, stroke: 'none'});
      s.text(20, 111, 'Elapsed step', {'font-weight': 600}); s.text(20, 132, `${v.interval} ms`, {fill: C.muted});
      s.box(160, 101, 260 * v.interval / 100, 25, {fill: C.accent, stroke: 'none'});
      s.center(225, 164, `${number(r.stepError)} mm`, {'font-size': 24, 'font-weight': 600});
      s.center(225, 183, 'Difference in one path-length increment', {'font-size': 12});
      s.note(`Same speed ${number(v.speed)} m/s · interval assumption only`);
    },
    simulation(s, v, r) {
      s.center(225, 47, `Achieved real-time factor ${number(v.factor)}×`, {fill: C.muted});
      s.box(18, 70, 125, 63); s.box(170, 79, 110, 45, {fill: C.soft}); s.box(307, 70, 125, 63);
      s.center(80.5, 91, 'Gazebo', {'font-weight': 600}); s.center(80.5, 115, `${v.rate} / sim second`, {'font-size': 12});
      s.center(225, 106, 'ROS bridge', {'font-weight': 600});
      s.center(369.5, 91, 'ROS /odom', {'font-weight': 600}); s.center(369.5, 115, `${number(r.wallRate)} / wall second`, {'font-size': 12});
      s.arrow(144, 102, 168, 102, C.accent); s.arrow(282, 102, 305, 102, C.accent);
      s.center(225, 157, `1 simulated second takes ${number(1 / v.factor)} wall seconds`);
      s.center(225, 180, `Payload budget: ${number(r.bandwidth)} KiB/s`, {'font-weight': 600});
      s.note('Timing and payload model · no live simulator connection');
    },
    integration(s, v, r) {
      s.center(225, 48, v.runs > 20 ? `First 20 of ${v.runs} planned runs` : `${v.runs} planned independent runs`, {fill: C.muted});
      for (let i = 0; i < 20; i++) s.box(25 + i % 10 * 40, 61 + Math.floor(i / 10) * 27, 32, 20, {rx: 2, fill: i < v.runs ? C.ink : C.paper});
      s.text(25, 133, `Chance to observe ≥1 failure: ${number(r.detection)}%`, {'font-weight': 600});
      s.box(25, 143, 400, 18, {fill: C.paper}); s.box(25, 143, 400 * r.detection / 100, 18, {fill: C.accent, stroke: 'none'});
      s.center(225, 183, `${v.runs} runs × ${v.seconds} s = ${r.runtime} s of testing`);
      s.note(`Assumed independent failures · ${v.failure}% chance per run`);
    }
  };

  globalThis.ROSGuideScene = {
    render(svg, lesson, values, results, levelIndex = 2) {
      svg.replaceChildren();
      svg.setAttribute('viewBox', '0 0 450 210');
      svg.setAttribute('role', 'img');
      const description = lesson.experiment.metrics.map(item => `${item.label}: ${number(results[item.key], item.digits ?? 2)} ${item.unit || ''}`.trim()).join('. ');
      svg.setAttribute('aria-label', `${lesson.title}. Teaching model. ${description}.`);
      const s = painter(svg);
      s.add('title', {}, `${lesson.title}: teaching model`);
      s.add('desc', {}, `${description}. This illustration uses the browser experiment, not a running ROS system.`);
      s.box(0, 0, 450, 210, {rx: 0, fill: C.paper, stroke: 'none'});
      s.text(16, 23, 'TEACHING MODEL', {'font-size': 11, 'font-weight': 600, fill: C.muted});
      const draw = scenes[lesson.id];
      if (draw) draw(s, values, results, levelIndex);
      else s.center(225, 110, 'Adjust the controls to explore the model.');
    }
  };
})();
