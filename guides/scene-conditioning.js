(() => {
  const widget = document.getElementById("scene-lab");
  if (!widget) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const STEPS = 10;
  const scenes = {
    high: {
      label: "Block high",
      blockY: 10,
      workspacePath: [
        [76, 53], [80, 51], [85, 47], [88, 41],
        [89, 35], [88, 29], [84, 24], [79, 20],
        [74, 17], [68, 15], [63, 14], [58, 13],
        [53, 13], [48, 13], [43.5, 13], [39, 13]
      ]
    },
    low: {
      label: "Block low",
      blockY: 76,
      workspacePath: [
        [76, 53], [80, 51], [86, 53], [89, 58],
        [90, 64], [88, 70], [84, 75], [79, 78],
        [74, 80], [68, 81], [63, 81], [58, 81],
        [53, 80], [48, 80], [43.5, 79], [39, 79]
      ]
    }
  };
  for (const scene of Object.values(scenes)) {
    scene.path = scene.workspacePath.map(pair => pair.map(value => value / 50 - 1));
  }

  // Mulberry32 provides a repeatable uniform stream for the Box–Muller transform.
  let seed = 40;
  function uniform() {
    seed = (seed + 0x6d2b79f5) | 0;
    let word = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    word = (word + Math.imul(word ^ (word >>> 7), 61 | word)) ^ word;
    return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
  }
  function standardNormal() {
    return Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
  }
  const noise = Array.from({ length: 16 }, () => [standardNormal(), standardNormal()]);

  const layout = widget.querySelector(".scene-layout");
  const stepInput = widget.querySelector("#scene-step");
  const stepValue = widget.querySelector("#scene-step-value");
  const reading = widget.querySelector("#scene-reading");
  const gap = widget.querySelector("#scene-probe-value");
  const mix = widget.querySelector("#scene-mix");
  const template = widget.querySelector("#scene-plot-template");
  const LAST_COMMAND = 8;

  function appendMark(layer, type, className, attributes) {
    const mark = document.createElementNS(SVG_NS, type);
    mark.setAttribute("class", className);
    for (const [name, value] of Object.entries(attributes)) mark.setAttribute(name, value);
    layer.append(mark);
    return mark;
  }

  // These two transforms agree with the tabletop rect at (106, 62) with side 142.
  // Keep the linear map outside ±1 so off-table noise retains its coordinates.
  const project = ([x, y]) => [177 + 71 * x, 133 + 71 * y];
  function moveMark(mark, [x, y]) {
    mark.setAttribute("transform", `translate(${x.toFixed(3)} ${y.toFixed(3)})`);
  }

  function createPanel(figure) {
    const scene = scenes[figure.dataset.scene];
    const plot = template.content.querySelector("svg").cloneNode(true);
    const probe = figure.querySelector(".scene-probe strong");
    plot.setAttribute("aria-label", scene.label + " with all 16 draft action slots");
    plot.setAttribute("aria-describedby", probe.id + " scene-reading");
    plot.querySelector(".scene-block").setAttribute("transform", `translate(0 ${scene.blockY})`);
    figure.querySelector("figcaption").after(plot);

    const seedLayer = plot.querySelector(".scene-seed");
    const planLayer = plot.querySelector(".scene-plan");
    for (const point of noise) {
      const mark = appendMark(seedLayer, "circle", "scene-start-mark", { r: 3.4 });
      moveMark(mark, project(point));
    }
    const marks = scene.path.map((_, slot) => {
      if (slot === 0) return appendMark(planLayer, "path", "scene-past-mark", { d: "M0-4 4 0 0 4-4 0Z" });
      if (slot <= LAST_COMMAND) return appendMark(planLayer, "circle", "scene-execute-mark", { r: 3.3 });
      return appendMark(planLayer, "rect", "scene-tail-mark", { x: -2.5, y: -2.5, width: 5, height: 5 });
    });
    planLayer.append(marks[0]);
    const ring = plot.querySelector(".scene-probe-ring");
    const fullPath = plot.querySelector(".scene-full-path");
    const executionPath = plot.querySelector(".scene-execution-path");

    return function draw(step, cleanWeight, noiseWeight) {
      const plan = scene.path.map((pair, slot) => pair.map((clean, axis) =>
        cleanWeight * clean + noiseWeight * noise[slot][axis]
      ));
      const projected = plan.map(project);
      const points = projected.map(pair => pair.map(value => value.toFixed(3)).join(","));
      seedLayer.style.display = step === 0 ? "" : "none";
      planLayer.style.display = step === 0 ? "none" : "";
      for (let slot = 0; slot < marks.length; slot++) moveMark(marks[slot], projected[slot]);

      // Show the ordering as the draft resolves; leave the shared noise unconnected.
      fullPath.setAttribute("points", step === 0 ? "" : points.join(" "));
      fullPath.style.opacity = String(0.45 * cleanWeight);
      executionPath.setAttribute("points", step === 0 ? "" : points.slice(1, LAST_COMMAND + 1).join(" "));
      executionPath.style.opacity = String(cleanWeight);
      moveMark(ring, projected[LAST_COMMAND]);
      probe.textContent = "(" + plan[LAST_COMMAND].map(value => value.toFixed(2).replace("-", "−")).join(", ") + ")";
      return plan;
    };
  }

  const drawHigh = createPanel(widget.querySelector('[data-scene="high"]'));
  const drawLow = createPanel(widget.querySelector('[data-scene="low"]'));

  function render() {
    const step = stepInput.valueAsNumber;
    const signal = Math.sin(Math.PI * step / (2 * STEPS)) ** 2;
    const cleanWeight = Math.sqrt(signal);
    const noiseWeight = Math.sqrt(1 - signal);
    const high = drawHigh(step, cleanWeight, noiseWeight);
    const low = drawLow(step, cleanWeight, noiseWeight);
    const different = high.map(([x, y], slot) => x !== low[slot][0] || y !== low[slot][1]);
    const first = different.indexOf(true);
    const verticalGap = Math.abs(low[LAST_COMMAND][1] - high[LAST_COMMAND][1]);
    const offTable = plan => plan.filter(pair => pair.some(value => Math.abs(value) > 1)).length;
    mix.textContent = `At step ${step}, each draft is ${cleanWeight.toFixed(2)} × its clean path plus ${noiseWeight.toFixed(2)} × the shared noise. Off-table slots: ${offTable(high)} in the high scene and ${offTable(low)} in the low scene.`;
    gap.textContent = verticalGap.toFixed(2);
    stepValue.textContent = `${step} / ${STEPS}`;
    stepInput.setAttribute("aria-valuetext", `Step ${step} of ${STEPS}. Slot 8 vertical gap ${gap.textContent}.`);
    if (first === -1) {
      reading.textContent = "All 16 slots match. Advance one step to see whether moving the block changes the plan.";
    } else {
      const differingCommands = different.slice(1, LAST_COMMAND + 1).filter(Boolean).length;
      const timing = step === 1 ? "The plans first diverge here." : "The plans began to diverge at step 1.";
      reading.textContent = `${timing} Slot ${first} is the earliest action that differs. ${differingCommands} of the ${LAST_COMMAND} commands in the execution slice differ.`;
    }
  }

  stepInput.addEventListener("input", render);
  widget.querySelector("#scene-first").addEventListener("click", () => {
    stepInput.value = "1";
    render();
  });
  render();
  mix.hidden = false;
  layout.hidden = false;
})();
