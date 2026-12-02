(() => {
  const updates = document.getElementById("bc-step");
  function showCloningUpdate() {
    const feature = 0.5;
    const expert = 0.3;
    let weight = 0.2;
    for (let i = 0; i < updates.valueAsNumber; i++) {
      const gradient = 2 * feature * (feature * weight - expert);
      weight -= gradient;
    }
    const action = feature * weight;
    document.getElementById("bc-step-value").value = updates.value + " of " + updates.max;
    document.getElementById("bc-weight").textContent = weight.toFixed(4);
    document.getElementById("bc-action").textContent = "+" + action.toFixed(4);
    document.getElementById("bc-error").textContent = ((action - expert) ** 2).toFixed(6);
    updates.setAttribute("aria-valuetext", updates.value + " updates, predicted steering " + action.toFixed(4));
  }
  updates.addEventListener("input", showCloningUpdate);
  showCloningUpdate();

  const diagram = document.getElementById("policy-comparison");
  const slider = diagram.querySelector("#trace-step");
  const training = diagram.querySelector("#trace-training");
  const play = diagram.querySelector("#trace-play");
  const compare = diagram.querySelector("#trace-compare");
  const nodes = diagram.querySelectorAll("[data-stage]");
  const controls = diagram.querySelector(".trace-controls");
  const count = diagram.querySelector("#trace-count");
  const title = diagram.querySelector("#trace-stage");
  const paths = {
    training: ["observe", "encode", "predict", "compare", "update"],
    rollout: ["observe", "encode", "generate", "execute"]
  };
  const stageNames = {
    observe: "Observe the scene",
    encode: "Encode the observation",
    predict: "Make a prediction",
    compare: "Compare prediction and target",
    update: "Update the weights",
    generate: "Generate commands",
    execute: "Act and observe again"
  };
  let timer = null;
  let path;

  function stopPlayback() {
    window.clearInterval(timer);
    timer = null;
  }

  function renderStep() {
    const step = slider.valueAsNumber;
    const stage = path[step - 1];
    for (const node of nodes) node.hidden = node.dataset.stage !== stage;
    const position = "Step " + step + " of " + path.length;
    count.textContent = position;
    title.textContent = stageNames[stage];
    slider.setAttribute("aria-valuetext", position + ", " + stageNames[stage]);
    if (timer !== null) play.textContent = "Pause";
    else if (step === path.length) play.textContent = "Replay steps";
    else if (step === 1) play.textContent = "Play steps";
    else play.textContent = "Continue";
  }

  function selectPath() {
    stopPlayback();
    path = training.checked ? paths.training : paths.rollout;
    slider.max = String(path.length);
    slider.value = "1";
    compare.hidden = !training.checked;
    renderStep();
  }

  function pauseAtSelection() {
    stopPlayback();
    renderStep();
  }

  slider.addEventListener("pointerdown", pauseAtSelection);
  slider.addEventListener("input", pauseAtSelection);
  diagram.querySelectorAll(".trace-switch").forEach(radio => radio.addEventListener("change", selectPath));
  compare.addEventListener("click", () => {
    slider.value = String(path.indexOf("compare") + 1);
    pauseAtSelection();
  });
  play.addEventListener("click", () => {
    if (timer !== null) {
      pauseAtSelection();
      return;
    }
    if (slider.valueAsNumber === path.length) slider.value = "1";
    timer = window.setInterval(() => {
      slider.stepUp();
      if (path[slider.valueAsNumber - 1] === "compare" || slider.valueAsNumber === path.length) stopPlayback();
      renderStep();
    }, 3500);
    renderStep();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer !== null) pauseAtSelection();
  });
  selectPath();
  controls.hidden = false;
})();
