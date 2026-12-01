(() => {
  const lab = document.getElementById("cost-lab");
  const pose = document.getElementById("cost-pose");
  const price = document.getElementById("cost-price");
  const tbody = document.getElementById("cost-rows");

  function metricCell(row, value, maximum, label, kind) {
    const cell = row.insertCell();
    cell.append(label);
    const rail = document.createElement("span");
    rail.className = "cost-rail " + kind;
    rail.setAttribute("aria-hidden", "true");
    const bar = document.createElement("i");
    bar.style.width = (100 * value / maximum) + "%";
    rail.append(bar);
    cell.append(rail);
  }

  async function load() {
    const response = await fetch("./flow/planning-cost.json");
    if (!response.ok) throw new Error("Trial results unavailable");
    const trials = await response.json();
    const policies = [...new Set(trials.map(run => run.policy))];
    const seeds = [...new Set(trials.map(run => run.seed))];
    for (const seed of seeds) pose.add(new Option(String(seed), String(seed)));
    let rows = [];

    function rescore() {
      const rate = Number(price.value);
      const unit = rate === 1 ? " point" : " points";
      const rateLabel = rate + unit + " per plan";
      document.getElementById("cost-price-value").textContent = rate + unit + "/plan";
      price.setAttribute("aria-valuetext", rateLabel);
      const scores = rows.map(({gain, plans, cell}) => {
        const score = gain - rate * plans;
        cell.textContent = Number(score.toFixed(2)).toFixed(2).replace("-", "−");
        return score;
      });
      const best = Math.max(...scores);
      const leaders = rows.filter((row, i) => Math.abs(scores[i] - best) < 1e-7);
      const names = new Intl.ListFormat("en", {type: "conjunction"}).format(leaders.map(row => row.policy));
      const result = leaders.length === 1 ? " leads" : " tie for the lead";
      document.getElementById("cost-verdict").textContent =
        "At " + rateLabel + ", " + names + result + " with " + best.toFixed(2).replace("-", "−") + " net points.";
    }

    function showPose() {
      const all = pose.value === "all";
      const selected = all ? trials : trials.filter(run => run.seed === Number(pose.value));
      const average = (runs, key) => runs.reduce((sum, run) => sum + run[key], 0) / runs.length;
      const start = average(selected, "start");
      const stats = policies.map(policy => {
        const runs = selected.filter(run => run.policy === policy);
        return {policy, final: average(runs, "final"), plans: average(runs, "plans")};
      });
      const limit = Math.max(10, 10 * Math.ceil(Math.max(...stats.map(row => row.final)) / 10));
      document.getElementById("cost-overlap-scale").textContent = "0–" + limit + "%";
      document.getElementById("cost-caption").textContent =
        (all ? "Mean across " + seeds.length + " poses" : "Pose " + pose.value) +
        " · starting overlap " + start.toFixed(2) + "%";
      tbody.replaceChildren();
      rows = stats.map(({policy, final, plans}) => {
        const tr = tbody.insertRow();
        const heading = document.createElement("th");
        heading.scope = "row";
        heading.textContent = policy;
        tr.append(heading);
        metricCell(tr, final, limit, final.toFixed(2) + "%", "cost-iou");
        metricCell(tr, plans, 24, all ? plans.toFixed(2) : String(plans), "cost-plans");
        return {policy, gain: final - start, plans, cell: tr.insertCell()};
      });
      rescore();
    }

    pose.addEventListener("change", showPose);
    price.addEventListener("input", rescore);
    showPose();
    lab.hidden = false;
  }

  load().catch(() => { document.getElementById("cost-error").hidden = false; });
})();
