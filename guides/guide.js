const slider = document.getElementById("step");
const output = document.getElementById("step-output");
const line = document.getElementById("plan-line");
const points = document.getElementById("waypoints");
const phaseTitle = document.getElementById("phase");
const phaseCopy = document.getElementById("phase-copy");
const playLabel = document.getElementById("play-label");
const playIcon = document.getElementById("play-icon");
const status = document.getElementById("demo-status");
const lastStep = Number(slider.max);
const waypointCount = PathSampler.pointCount;
const phases = [
  ["Random actions", "Each dot is a proposed fingertip position. At the start, their order would send the robot back and forth across the table."],
  ["A route emerges", "The same positions shift together. The scene stays fixed while the sequence begins to describe an approach to the block."],
  ["The approach settles", "Nearby positions now follow each other in order. The remaining updates make smaller corrections along this route."],
  ["Ready to move", "The dots now form one approach to the block. The robot can take the first few movements, then look again before planning its next push."]
];
const svgNamespace = "http://www.w3.org/2000/svg";
const dots = Array.from({length: waypointCount}, () => {
  const dot = document.createElementNS(svgNamespace, "circle");
  dot.setAttribute("r", "3.5");
  points.append(dot);
  return dot;
});

let noise = PathSampler.noiseVector();
let timer = null;
const prior = document.getElementById("prior");
let frames = PathSampler.sample(noise, lastStep, Number(prior.value)/100);

function renderStep() {
  const step = Number(slider.value);
  const frame = frames[step];
  const positions = dots.map((dot, i) => {
    const x = frame.coords[2*i].toFixed(2);
    const y = frame.coords[2*i+1].toFixed(2);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    return x + "," + y;
  });
  const percent = Math.round(100 * frame.upper);
  document.getElementById("route-weight").textContent = percent + "% upper · " + (100-percent) + "% lower";
  document.getElementById("upper-bar").style.width = percent + "%";
  line.setAttribute("points", positions.join(" "));
  const phase = step === lastStep ? 3 : step < 3 ? 0 : step < 8 ? 1 : 2;
  const [title, copy] = phases[phase];
  phaseTitle.textContent = title;
  phaseCopy.textContent = copy;
  output.textContent = "Step " + step + " / " + lastStep;
  slider.setAttribute("aria-valuetext", "Step " + step + " of " + lastStep + ". " + title);
  document.getElementById("plot-description").textContent = title + ". " + copy;
  playLabel.textContent = timer !== null ? "Pause" : step === lastStep ? "Replay steps" : step === 0 ? "Play steps" : "Continue";
}

function stopPlayback() {
  window.clearInterval(timer);
  timer = null;
  playIcon.setAttribute("href", "#play");
}

document.getElementById("play-button").addEventListener("click", () => {
  if (timer !== null) {
    stopPlayback();
  } else {
    if (Number(slider.value) === lastStep) slider.value = "0";
    playIcon.setAttribute("href", "#pause");
    timer = window.setInterval(() => {
      slider.value = String(Number(slider.value) + 1);
      if (Number(slider.value) === lastStep) {
        stopPlayback();
        status.textContent = "Denoising complete. The proposed path is ready.";
      }
      renderStep();
    }, 460);
  }
  renderStep();
});

slider.addEventListener("input", () => {
  stopPlayback();
  renderStep();
});

document.getElementById("new-button").addEventListener("click", () => {
  stopPlayback();
  noise = PathSampler.noiseVector();
  frames = PathSampler.sample(noise, lastStep, Number(prior.value)/100);
  slider.value = "0";
  renderStep();
  status.textContent = "Fresh starting noise. Play or scrub to see which route emerges.";
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && timer !== null) {
    stopPlayback();
    renderStep();
  }
});

const answers = [...document.querySelectorAll("[data-answer]")];
for (const answer of answers) {
  answer.addEventListener("click", () => {
    for (const choice of answers) choice.setAttribute("aria-pressed", String(choice === answer));
    document.getElementById("feedback").textContent = answer.dataset.answer === "observation"
      ? "Exactly. The new observation shows where the block ended up, so the next sequence can approach it from a different angle."
      : "Try again. Training has already finished. Think about when the robot first gets to see the block’s new position.";
  });
}

prior.addEventListener("input", () => {
  stopPlayback();
  const percent = Number(prior.value);
  document.getElementById("prior-value").textContent = percent + "% upper";
  frames = PathSampler.sample(noise, lastStep, percent/100);
  renderStep();
});
renderStep();
