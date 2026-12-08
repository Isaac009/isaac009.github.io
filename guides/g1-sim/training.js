/* Lesson 4: the evaluation logs of a full training run. */
(() => {
  const { fmt } = G1;

  const LABELS = {
    tracking_lin_vel: "speed tracking", tracking_ang_vel: "turn tracking", feet_phase: "feet phase",
    feet_air_time: "air time", termination: "termination", orientation: "orientation",
    stand_still: "stand still", dof_pos_limits: "joint limits", feet_slip: "feet slip",
    joint_deviation_hip: "hip deviation", ang_vel_xy: "torso rocking", joint_deviation_knee: "knee deviation",
    pose: "pose", collision: "collision", contact_force: "contact force",
  };
  const TERMINATION_PER_EPISODE = 100 * 0.02;   // scale × ctrl_dt, paid once by an episode that ends early

  const clock = s => {
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return h ? `${h} h ${m} min` : `${m} min`;
  };

  async function curveLab() {
    const lab = document.getElementById("curve-lab");
    if (!lab) return;
    let d;
    try { d = await G1.load("training.json"); } catch (e) { return G1.failed("curve-lab", e); }
    const N = d.steps.length, M = v => v / 1e6;
    const last = N - 1;
    // Bars keep one order, sorted by their value at the end of training.
    const names = Object.keys(d.terms).sort((a, b) => d.terms[b][last] - d.terms[a][last]);
    const seconds = i => d.episode_length[i] * d.ctrl_dt;
    const perSecond = (name, i) => d.terms[name][i] / seconds(i);
    const scaleEpisode = Math.max(...names.flatMap(n => d.terms[n].map(Math.abs)));
    const scaleSecond = Math.max(...names.flatMap(n => d.terms[n].map((_, i) => Math.abs(perSecond(n, i)))));

    const slider = document.getElementById("cv-eval");
    slider.max = last;
    slider.value = last;
    let metric = "reward", per = "episode", at = last;

    const draw = G1.lineChart(document.getElementById("cv-chart"), () => {
      const xs = d.steps.map(M);
      const isReward = metric === "reward";
      const mean = isReward ? d.reward : d.episode_length, std = isReward ? d.reward_std : d.episode_length_std;
      return {
        series: [{ points: xs.map((x, i) => [x, mean[i]]), cls: "s1", marks: true,
          band: xs.map((x, i) => [x, mean[i] - std[i], mean[i] + std[i]]) }],
        points: [[xs[at], mean[at]]],
        vline: xs[at],
        xMin: 0, xMax: 205, xTicks: [0, 50, 100, 150, 200], xFormat: v => `${v}M`, xLabel: "Training steps",
        ...(isReward
          ? { yMin: -10, yMax: 30, yTicks: [-10, 0, 10, 20, 30], yFormat: v => fmt(v, 0), yLabel: "Reward",
              hlines: [{ y: 0 }] }
          : { yMin: 0, yMax: 1100, yTicks: [0, 250, 500, 750, 1000], yFormat: v => `${v}`, yLabel: "Steps",
              hlines: [{ y: 1000, label: "20 s limit" }] }),
        left: 58,
        ariaLabel: isReward ? "Evaluation reward over training" : "Evaluation episode length over training",
      };
    });

    const stage = i => {
      if (d.episode_length[i] < 100) return "Falling within a second or two";
      if (d.episode_length[i] < 500) return "Learning to stay up";
      if (d.reward[i] < 10) return "Walking, roughly";
      return "Refining the walk";
    };

    const show = () => {
      const i = at, ended = -d.terms.termination[i] / TERMINATION_PER_EPISODE;
      document.getElementById("cv-eval-value").textContent = `${i + 1} of ${N} · ${G1.steps(d.steps[i])} steps`;
      document.getElementById("cv-title").textContent = `Evaluation ${i + 1} of ${N}`;
      document.getElementById("cv-heading").textContent = `${G1.steps(d.steps[i])} steps: ${stage(i).toLowerCase()}`;
      document.getElementById("cv-time").textContent = i ? clock(d.walltime[i - 1]) : "0 min";
      document.getElementById("cv-reward").textContent = `${fmt(d.reward[i], 1)} ± ${fmt(d.reward_std[i], 1)}`;
      document.getElementById("cv-length").textContent = `${Math.round(d.episode_length[i])} steps (${fmt(seconds(i), 1)} s)`;
      document.getElementById("cv-falls").textContent = G1.pct(ended);
      const value = n => per === "episode" ? d.terms[n][i] : perSecond(n, i);
      G1.bars(document.getElementById("cv-bars"),
        names.map(n => ({ label: LABELS[n] || n, value: value(n), title: n })),
        per === "episode" ? scaleEpisode : scaleSecond, 2);
      const pos = names.filter(n => value(n) > 0).sort((a, b) => value(b) - value(a));
      const neg = names.filter(n => value(n) < 0).sort((a, b) => value(a) - value(b));
      const unit = per === "episode" ? "per episode" : "per second walked";
      document.getElementById("cv-reading").textContent =
        `Biggest earner: ${LABELS[pos[0]]}, ${fmt(value(pos[0]))} ${unit}. Biggest cost: ${LABELS[neg[0]]}, ${fmt(value(neg[0]))}. ` +
        (per === "episode"
          ? "The terms add up to the episode reward."
          : `Each term is divided by the average episode, ${fmt(seconds(i), 1)} s, so short and long episodes compare fairly.`);
      draw();
    };

    G1.onInput(slider, () => { at = +slider.value; show(); });
    for (const r of lab.querySelectorAll('input[name="cv-metric"]')) r.addEventListener("change", () => { metric = r.value; draw(); });
    for (const r of lab.querySelectorAll('input[name="cv-per"]')) r.addEventListener("change", () => { per = r.value; show(); });
    lab.hidden = false;
    show();
  }

  curveLab();
})();
