(() => {
  const lab = document.getElementById("rl-workbench");
  const picker = document.getElementById("rl-pose");
  const slider = document.getElementById("rl-step");
  const chart = document.getElementById("rl-svg");
  const text = (id, value) => { document.getElementById(id).textContent = value; };
  const signed = value => (value > 0 ? "+" : "") + value.toFixed(2).replace("-", "−");
  const names = ["Four", "Eight", "Learned"];

  async function loadExperiment() {
    const response = await fetch("./flow/rl-horizons.json");
    if (!response.ok) throw new Error("Trial data unavailable");
    const {poses, q} = await response.json();
    poses.forEach((pose, i) => picker.add(new Option(String(pose.seed), String(i))));

    function showDecision() {
      const pose = poses[Number(picker.value)];
      const index = Number(slider.value) - 1;
      const {start, end, state, choice} = pose.decisions[index];
      const [contact, overlaps, late] = state;
      const values = q[contact][overlaps][late];
      const before = pose.curves.Learned[start], after = pose.curves.Learned[end];
      const label = (index + 1) + " of " + pose.decisions.length;
      text("rl-count", label);
      slider.setAttribute("aria-valuetext", "Decision " + label + ", moves " + (start + 1) + " to " + end);
      const band = document.getElementById("rl-band");
      band.setAttribute("x", start);
      band.setAttribute("width", end - start);
      text("rl-choice", "Chose " + choice + " moves · executed moves " + (start + 1) + "–" + end);
      const contactText = contact ? "Contact on the last move" : start ? "No contact on the last move" : "No prior move";
      text("rl-state", contactText + " · " + (overlaps ? "block overlaps goal" : "no block overlap") +
        " · " + (96 - start) + " moves left.");
      text("rl-values", "The table predicts " + signed(values[0]) + " points of remaining gain for four moves and " +
        signed(values[1]) + " for eight.");
      text("rl-reward", "During the shaded moves, overlap went from " + before.toFixed(1) + "% to " +
        after.toFixed(1) + "%. The reward was " + signed(after - before) + " points.");
      chart.setAttribute("aria-label", "Overlap over the trial for test pose " + pose.seed +
        ". Shaded moves " + (start + 1) + " through " + end + " earned " + signed(after - before) + " points.");
    }

    function showPose(firstDecision = 0) {
      const pose = poses[Number(picker.value)];
      const peak = Math.max(...names.map(name => Math.max(...pose.curves[name])));
      const top = Math.max(10, Math.ceil(peak / 10) * 10);
      text("rl-top", top + "%");
      text("rl-half", (top / 2) + "%");
      names.forEach(name => {
        const line = chart.querySelector(".rl-" + name.toLowerCase());
        const points = pose.curves[name].map((iou, move) => move + "," + (100 - 100 * iou / top));
        line.setAttribute("points", points.join(" "));
      });
      const final = name => pose.curves[name].at(-1).toFixed(1) + "%";
      text("rl-finals", "Final overlap was " + final("Four") + " for always four, " + final("Eight") +
        " for always eight and " + final("Learned") + " for the learned rule.");
      slider.max = pose.decisions.length;
      slider.value = firstDecision + 1;
      showDecision();
    }
    picker.addEventListener("change", () => showPose());
    slider.addEventListener("input", showDecision);
    const initial = poses.findIndex(pose => pose.seed === 320003);
    picker.value = String(initial);
    const firstSwitch = poses[initial].decisions.findIndex((d, i, all) => i > 0 && d.choice !== all[i - 1].choice);
    showPose(Math.max(0, firstSwitch));
    lab.hidden = false;
  }

  loadExperiment().catch(() => { document.getElementById("rl-unavailable").hidden = false; });
})();
