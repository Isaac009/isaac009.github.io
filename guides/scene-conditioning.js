(() => {
  const widget = document.getElementById("scene-lab");
  if (!widget) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const STEPS = 10;
  const scenes = {
    high: {
      label: "Block high",
      direction: "up",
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
      direction: "down",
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
  const probeValue = widget.querySelector("#scene-probe-value");
  const probeRing = widget.querySelector(".scene-probe-ring");
  const block = widget.querySelector(".scene-block");
  const fullPath = widget.querySelector(".scene-full-path");
  const executionPath = widget.querySelector(".scene-execution-path");
  const radios = widget.querySelectorAll('input[name="conditioning-block"]');
  const seedLayer = widget.querySelector(".scene-seed");
  const planLayer = widget.querySelector(".scene-plan");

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

  for (const point of noise) {
    const mark = appendMark(seedLayer, "circle", "scene-start-mark", { r: 3.4 });
    moveMark(mark, project(point));
  }
  const planMarks = noise.map((_, slot) => {
    if (slot === 0) {
      return appendMark(planLayer, "path", "scene-past-mark", { d: "M0-4 4 0 0 4-4 0Z" });
    }
    if (slot <= 8) {
      return appendMark(planLayer, "circle", "scene-execute-mark", { r: 3.3 });
    }
    return appendMark(planLayer, "rect", "scene-tail-mark", { x: -2.5, y: -2.5, width: 5, height: 5 });
  });
  // Keep the older-observation diamond visible when paths overlap it.
  planLayer.append(planMarks[0]);

  function render() {
    const scene = scenes[widget.querySelector('input[name="conditioning-block"]:checked').value];
    const step = stepInput.valueAsNumber;
    const signal = Math.sin(Math.PI * step / (2 * STEPS)) ** 2;
    const cleanWeight = Math.sqrt(signal);
    const noiseWeight = Math.sqrt(1 - signal);
    const plan = scene.path.map((pair, slot) => pair.map((clean, axis) =>
      cleanWeight * clean + noiseWeight * noise[slot][axis]
    ));
    const projected = plan.map(project);
    const points = projected.map(pair => pair.map(value => value.toFixed(3)).join(","));

    block.setAttribute("transform", `translate(0 ${scene.blockY})`);
    seedLayer.style.display = step === 0 ? "" : "none";
    planLayer.style.display = step === 0 ? "none" : "";
    // Connect the commands only at the clean endpoint, where they form a route.
    fullPath.setAttribute("points", step === STEPS ? points.join(" ") : "");
    executionPath.setAttribute("points", step === STEPS ? points.slice(1, 9).join(" ") : "");
    planMarks.forEach((mark, slot) => moveMark(mark, projected[slot]));
    moveMark(probeRing, projected[8]);
    probeValue.textContent = "(" + plan[8].map(value => value.toFixed(2)).join(", ") + ")";

    stepValue.textContent = `${step} / ${STEPS}`;
    stepInput.setAttribute("aria-valuetext", `Step ${step} of ${STEPS}, signal fraction ${signal.toFixed(2)}`);
    const outside = plan.filter(pair => pair.some(value => Math.abs(value) > 1)).length;
    const offTable = outside === 0 ? "All positions lie within the table." :
      outside === 1 ? "1 position lies off the table." : `${outside} positions lie off the table.`;
    if (step === 0) {
      reading.textContent = `${scene.label}. The same 16 × 2 starting array appears in both scenes. ${offTable}`;
    } else if (step === STEPS) {
      reading.textContent = `${scene.label}. The clean path bends ${scene.direction} toward the block. Only slots 1–8 would go to the controller.`;
    } else {
      reading.textContent = `${scene.label}. The current array mixes ${cleanWeight.toFixed(2)} × the scene path with ${noiseWeight.toFixed(2)} × the shared noise. ${offTable}`;
    }
  }

  stepInput.addEventListener("input", render);
  for (const radio of radios) radio.addEventListener("change", render);
  render();
  layout.hidden = false;
})();
