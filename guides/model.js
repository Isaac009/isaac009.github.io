(() => {
  const slot = document.getElementById("slot");
  const strip = document.getElementById("slots");
  const slots = Array.from({length: 16}, (_, index) => {
    const cell = document.createElement("span");
    cell.textContent = String(index);
    cell.className = index === 0 ? "past" : index < 9 ? "execute" : "tail";
    strip.append(cell);
    return cell;
  });
  function inspectSlot() {
    const i = Number(slot.value);
    slots.forEach((cell,j) => cell.classList.toggle("selected", i === j));
    document.getElementById("slot-value").textContent = String(i);
    const alignment = "Slot " + i + " aligns with time " + (39+i) + ". ";
    let description;
    if (i === 0) description = "This slot lines up with the older observation. Execution begins at the next slot.";
    else if (i <= 8) description = "The controller sends this as move " + i + " of 8 in the current chunk.";
    else description = "This predicted command belongs to the unused tail. At time 48 a fresh observation conditions a new plan.";
    document.getElementById("slot-reading").textContent = alignment + description;
  }
  const signal = document.getElementById("signal");
  const guess = document.getElementById("guess");
  const clean = 0.60;
  const noise = -1.20;
  function signed(number) {
    const rounded = Math.round(number * 100) / 100;
    return (rounded < 0 ? "−" : rounded > 0 ? "+" : "") + Math.abs(rounded).toFixed(2);
  }
  function calculateLoss() {
    const fraction = Number(signal.value)/100;
    const predicted = Number(guess.value)/100;
    const signalScale = Math.sqrt(fraction);
    const noiseScale = Math.sqrt(1-fraction);
    const noisy = signalScale * clean + noiseScale * noise;
    const recovered = (noisy - noiseScale * predicted) / signalScale;
    const difference = predicted - noise;
    signal.setAttribute("aria-valuetext", fraction.toFixed(2));
    guess.setAttribute("aria-valuetext", signed(predicted));
    document.getElementById("signal-value").textContent = fraction.toFixed(2);
    document.getElementById("guess-value").textContent = signed(predicted);
    document.getElementById("noisy-value").textContent = signed(noisy);
    // A 0.05 error squares to 0.0025. Keep that small error visible.
    document.getElementById("error-value").textContent = String(Number((difference**2).toFixed(4)));
    document.getElementById("clean-value").textContent = signed(recovered);
    document.getElementById("loss-reading").textContent = difference === 0
      ? "The noise estimate matches the training target. This coordinate contributes zero error, and the clean estimate recovers +0.60."
      : "The estimate is " + Math.abs(difference).toFixed(2) + (difference > 0 ? " above" : " below") + " the sampled noise. Its squared error is the training signal for this coordinate.";
  }
  slot.addEventListener("input", inspectSlot);
  signal.addEventListener("input", calculateLoss);
  guess.addEventListener("input", calculateLoss);
  inspectSlot();
  calculateLoss();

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
