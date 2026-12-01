(() => {
  const move = document.getElementById("move");
  const chunk = document.getElementById("chunk");
  const nudge = document.getElementById("nudge");
  const button = document.getElementById("replan-play");
  const limit = Number(move.max);
  const shiftAfter = 3;
  let timer = null;
  const plotX = x => 30 + x * 20;
  const plotY = y => 83 - y * 12;

  function pathFor(chunkSize, shift) {
    const route = [0];
    let lastSeen = 0;
    for (let i = 0; i < limit; i++) {
      if (i % chunkSize === 0) lastSeen = i >= shiftAfter ? shift : 0;
      const delta = Math.max(-1, Math.min(1, lastSeen - route[i]));
      route.push(route[i] + delta);
    }
    return route;
  }
  function renderRun(id, chunkSize, step, shift) {
    const path = pathFor(chunkSize, shift);
    const target = step >= shiftAfter ? shift : 0;
    const y = plotY(target);
    const pathPoints = path.slice(0, step+1).map((v,i) => plotX(i) + "," + plotY(v)).join(" ");
    const el = document.getElementById(id + "-plot");
    el.innerHTML = `<rect width="340" height="165" fill="url(#dots)"/>
      <path d="M30 83H270" stroke="#a3aaa0" stroke-width="1" stroke-dasharray="4 4"/>
      <path d="M270 ${y-5} h38 v10 h-14 v16 h-10 v-16 h-14z" fill="#d3dcd0" stroke="#748570" stroke-width="1.4"/>
      <path d="M270 ${y-8} l8 8 -8 8 -8 -8z" fill="#fafaf5" stroke="#344c43" stroke-width="2"/>
      <polyline points="${pathPoints}" stroke="#bf541f" stroke-width="3" fill="none" stroke-linejoin="round"/>
      <circle cx="${plotX(step)}" cy="${plotY(path[step])}" r="5" fill="#de682e" stroke="#763415" stroke-width="1.5"/>`;
    const error = Math.hypot(limit - step, target - path[step]);
    const where = step === limit ? "Final distance" : "Distance";
    document.getElementById(id+"-result").textContent = where + " to contact point: " + Number(error.toFixed(1)) + " cm";
    el.setAttribute("aria-label", "Move " + step + ". Fingertip " + Number(error.toFixed(1)) + " cm from contact.");
  }
  function render() {
    const step = Number(move.value);
    const shift = Number(nudge.value);
    const cadence = Number(chunk.value);
    document.getElementById("nudge-value").textContent = shift === 0 ? "0 cm" : Math.abs(shift) + (shift > 0 ? " cm up" : " cm down");
    document.getElementById("move-value").textContent = step + " / " + limit;
    nudge.setAttribute("aria-valuetext", document.getElementById("nudge-value").textContent);
    move.setAttribute("aria-valuetext", "Move " + step + " of " + limit);
    renderRun("fixed", limit, step, shift);
    renderRun("feedback", cadence, step, shift);
    const reaction = Math.ceil(shiftAfter / cadence) * cadence + 1;
    let reading;
    if (!shift) reading = "With no shift, both fingertips follow the same path. Move the shift slider to separate them.";
    else if (step < shiftAfter) reading = "Both controllers see the same starting scene. The shift will happen immediately after move 3.";
    else if (reaction > limit) reading = "Both controllers use their first observation for all 12 moves. Neither can correct for this shift during the approach.";
    else if (step < reaction) reading = "The block has moved. The feedback controller’s first chance to correct is move " + reaction + ".";
    else reading = "The feedback controller starts correcting on move " + reaction + ". It can close at most 1 cm of sideways error per remaining move.";
    const summary = document.getElementById("experiment-reading");
    if (summary.textContent !== reading) summary.textContent = reading;
    button.textContent = timer !== null ? "Pause approach" : step === limit ? "Replay approach" : "Play approach";
  }
  function stop() {
    clearInterval(timer);
    timer = null;
  }
  for (const input of [move,nudge,chunk]) input.addEventListener("input", () => { stop(); render(); });
  button.addEventListener("click", () => {
    if (timer !== null) stop();
    else {
      if (Number(move.value) === limit) move.value = "0";
      timer = setInterval(() => {
        move.value = String(Number(move.value)+1);
        if (Number(move.value) === limit) stop();
        render();
      }, 420);
    }
    render();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(); render(); } });
  render();
})();
