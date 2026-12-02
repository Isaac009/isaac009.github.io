(() => {
  // Earlier guide and case-study links used these fragments on the model page.
  const lessonAnchors = new Set([
    "frozen-features", "frozen-title", "policy-comparison", "bc-caption", "trace-training",
    "trace-execution", "trace-count", "trace-stage", "trace-step", "trace-play",
    "trace-compare", "trace-lanes", "drive-lane-title", "newton-lane-title", "bc-lab-title",
    "bc-step", "bc-step-value", "bc-weight", "bc-action", "bc-error",
    "newton-connection",
  ]);
  function followMovedLesson() {
    if (lessonAnchors.has(location.hash.slice(1))) {
      location.replace("./behavior-cloning.html" + location.hash);
    }
  }
  followMovedLesson();
  window.addEventListener("hashchange", followMovedLesson);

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
      : "The predicted noise is " + Math.abs(difference).toFixed(2) + (difference > 0 ? " above" : " below") + " the sampled noise. Its squared error is the training signal for this coordinate.";
  }
  slot.addEventListener("input", inspectSlot);
  signal.addEventListener("input", calculateLoss);
  guess.addEventListener("input", calculateLoss);
  inspectSlot();
  calculateLoss();
})();
