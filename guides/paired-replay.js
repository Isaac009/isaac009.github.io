function initPairedReplay({startTip, startBlock, runs}, firstDot = 2) {
  const replay = document.querySelector(".pair-replay");
  const slider = document.getElementById("pair-step");
  const play = document.getElementById("pair-play");
  const jump = document.getElementById("pair-jump");
  const overlay = document.getElementById("pair-other");
  const length = Math.min(runs[4].length, runs[8].length);
  const separation = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const firstDifference = runs[4].findIndex((row, i) => separation(row.command, runs[8][i].command) > 0) + 1;
  const point = ([x, y]) => '(' + x.toFixed(2) + ', ' + y.toFixed(2) + ')';
  const points = path => path.map(p => p.join(",")).join(" ");
  let move = firstDifference;
  let timer = null;

  function mark(group, type, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    group.append(el);
    return el;
  }

  function createLane(horizon) {
    const el = document.getElementById("pair-lane").content.firstElementChild.cloneNode(true);
    const rows = runs[horizon];
    const map = el.querySelector("svg");
    el.querySelector("h3").textContent = horizon + " moves per plan";
    const targets = el.querySelector(".past-targets");
    const tips = el.querySelector(".past-tips");
    const markers = rows.map(row => {
      const [cx, cy] = row.command;
      const [x, y] = row.tip.at(-1);
      return [mark(targets, "circle", {cx, cy, r: 1.1}),
        mark(tips, "rect", {x: x - .9, y: y - .9, width: 1.8, height: 1.8})];
    });
    replay.querySelector(".pair-lanes").append(el);
    return {horizon, rows, el, map, markers};
  }

  function renderLane({horizon, rows, el, map, markers}, otherTrail) {
    const history = rows.slice(0, move);
    const current = history.at(-1);
    const tip = current ? current.tip.at(-1) : startTip;
    const pose = current ? current.block : startBlock;
    const plan = Math.floor((move - 1) / horizon) + 1;
    const dot = (move - 1) % horizon + firstDot;
    const source = current ? 'Plan ' + plan + ' · dot ' + dot : 'Plan 1 · ready at dot ' + firstDot;
    el.querySelector(".pair-source").textContent = source;
    el.querySelector(".pair-target").textContent = current ? point(current.command) : 'Awaiting move 1';
    el.querySelector(".pair-tip").textContent = point(tip);
    map.setAttribute("aria-label", horizon + ' moves per plan, ' + move + ' completed. ' + source + '. Fingertip at ' + point(tip) + '.');
    map.querySelector(".execution-block").setAttribute("transform",
      'translate(' + pose[0] + ' ' + pose[1] + ') rotate(' + pose[2] * 180 / Math.PI + ')');
    map.querySelector(".command-path").setAttribute("points", points(history.map(row => row.command)));
    map.querySelector(".measured-path").setAttribute("points", points([startTip, ...history.flatMap(row => row.tip)]));
    map.querySelector(".peer-trail").setAttribute("points", overlay.checked ? points(otherTrail) : "");
    const command = map.querySelector(".latest-command");
    command.setAttribute("visibility", current ? "visible" : "hidden");
    if (current) {
      command.setAttribute("cx", current.command[0]);
      command.setAttribute("cy", current.command[1]);
    }
    const fingertip = map.querySelector(".latest-tip");
    fingertip.setAttribute("x", tip[0] - 1.9);
    fingertip.setAttribute("y", tip[1] - 1.9);
    markers.forEach((pair, index) => {
      for (const marker of pair) marker.setAttribute("visibility", index < move - 1 ? "visible" : "hidden");
    });
  }

  const lanes = [createLane(4), createLane(8)];
  function explanation() {
    if (move === 0) return "Both robots have the same first plan. Their fingertips start at the same position.";
    if (move < firstDifference) return move === 4
      ? "Both fingertips followed the same path through move 4. The four-move robot now looks again before sending move 5."
      : "Both controllers are sending dots from the same first plan. The two fingertip paths coincide.";
    if (move === firstDifference) return "The four-move robot just sent dot " + firstDot + " of its new plan. The eight-move robot continued to dot " + (firstDot + 4) + " of the original plan.";
    if (move === 9) return "Both robots just sent a new plan’s first command. They planned from different fingertip and block positions.";
    if (move === 13) return "The four-move robot just started its fourth plan. The eight-move robot is still following its second.";
    if (move === length) return "After 1.6 seconds, both robots have sent 16 commands. The four-move robot used four plans and the eight-move robot used two.";
    if (move % 8 === 0) return "Both robots have finished a group of commands. Each will use its own latest observations to plan the next move.";
    if (move % 4 === 0) return "The four-move robot will look again before its next command. The eight-move robot will continue its current plan.";
    return move < 9 ? "The four-move robot is following its revised plan while the eight-move robot finishes the original push."
      : "Each controller is following a plan based on its own recent view of the push.";
  }

  function render() {
    for (const lane of lanes) {
      const peer = runs[lane.horizon === 4 ? 8 : 4];
      renderLane(lane, [startTip, ...peer.slice(0, move).flatMap(row => row.tip)]);
    }
    const a = runs[4][move - 1], b = runs[8][move - 1];
    const targetGap = move ? separation(a.command, b.command).toFixed(2) + ' units' : 'No command yet';
    const tipGap = move ? separation(a.tip.at(-1), b.tip.at(-1)).toFixed(2) : '0.00';
    document.getElementById("pair-command-gap").textContent = targetGap;
    document.getElementById("pair-tip-gap").textContent = tipGap + ' units';
    document.getElementById("pair-explanation").textContent = explanation();
    document.getElementById("pair-count").textContent = move + ' of ' + length;
    slider.value = move;
    slider.setAttribute("aria-valuetext", move + ' of ' + length + ' moves completed. Fingertips ' + tipGap + ' units apart.');
    play.textContent = timer !== null ? "Pause" : move === length ? "Replay" : "Play";
  }

  function stop() {
    window.clearInterval(timer);
    timer = null;
  }

  slider.max = length;
  jump.textContent = 'First difference · move ' + firstDifference;
  jump.addEventListener("click", () => { stop(); move = firstDifference; render(); });
  slider.addEventListener("pointerdown", () => { stop(); render(); });
  slider.addEventListener("input", () => { stop(); move = Number(slider.value); render(); });
  overlay.addEventListener("change", render);
  play.addEventListener("click", () => {
    if (timer !== null) {
      stop();
    } else {
      if (move === length) move = 0;
      timer = window.setInterval(() => {
        move++;
        if (move === length) stop();
        render();
      }, 700);
    }
    render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer !== null) { stop(); render(); }
  });
  render();
  replay.hidden = false;
}

const diffusionExecution = document.getElementById("execution-samples");
if (diffusionExecution) initPairedReplay(JSON.parse(diffusionExecution.textContent));
