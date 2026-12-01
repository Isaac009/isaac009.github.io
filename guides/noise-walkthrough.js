(() => {
  const viewer = document.querySelector(".noise-viewer");
  const frames = JSON.parse(document.getElementById("noise-trace").textContent);
  const slider = viewer.querySelector("input[type=range]");
  const dotPicker = viewer.querySelector("#tracked-dot");
  const play = viewer.querySelector("[data-play]");
  const previous = viewer.querySelector("[data-previous]");
  const next = viewer.querySelector("[data-next]");
  const counter = viewer.querySelector("output");
  const landmarks = [...viewer.querySelectorAll("[data-jump]")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const last = frames.length - 1;
  const stepDuration = 1100;
  const noiseFormat = new Intl.NumberFormat("en-US", {
    signDisplay: "always", minimumFractionDigits: 3, maximumFractionDigits: 3
  });

  function svgElement(tag, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function preparePlot(mode) {
    const figure = viewer.querySelector(`[data-player-panels] .${mode}`);
    const svg = figure.querySelector("svg");
    const sprite = "./media/push-noise-steps.svg";
    const line = svgElement("polyline", {class: "trace-line"});
    const dots = frames[0][mode].map(() => svgElement("circle", {r: 3.7, class: "trace-dot"}));
    const diamond = svgElement("path", {d: "M0 -8 8 0 0 8 -8 0Z", class: "trace-diamond"});
    svg.replaceChildren(svgElement("use", {href: sprite + "#scene"}), line, ...dots,
      svgElement("use", {href: sprite + "#tip"}), diamond);
    return {
      mode, svg, line, dots, diamond,
      heading: figure.querySelector("h3"),
      caption: figure.querySelector("figcaption"),
      name: figure.querySelector(".snapshot-reading span"),
      xValue: figure.querySelector("[data-x]"),
      yValue: figure.querySelector("[data-y]")
    };
  }

  const plots = [preparePlot("training"), preparePlot("planning")];
  let selected = 0;
  let animation = null;
  let startTime = 0;
  let firstStep = 0;

  function markSelection(plot) {
    const point = plot.dots[dotPicker.selectedIndex];
    const x = Number(point.getAttribute("cx"));
    const y = Number(point.getAttribute("cy"));
    plot.diamond.setAttribute("transform", `translate(${x} ${y})`);
    plot.xValue.textContent = x.toFixed(2);
    plot.yValue.textContent = y.toFixed(2);
  }

  function selectDot(index) {
    dotPicker.selectedIndex = index;
    for (const plot of plots) {
      plot.name.textContent = "Dot " + (index + 1);
      markSelection(plot);
    }
    if (selected === last) labelCaptions(last);
  }

  function closestDot(plot, event) {
    // Compare centers so a crowded path remains pickable regardless of SVG paint order.
    const matrix = plot.svg.getScreenCTM();
    const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const radius = 14 / Math.hypot(matrix.a, matrix.b);
    let distance = radius * radius;
    let nearest = -1;
    plot.dots.forEach((dot, i) => {
      const dx = dot.cx.baseVal.value - pointer.x;
      const dy = dot.cy.baseVal.value - pointer.y;
      const squared = dx * dx + dy * dy;
      if (squared < distance) {
        distance = squared;
        nearest = i;
      }
    });
    return nearest;
  }

  function draw(base, amount = 0) {
    for (const plot of plots) {
      const from = frames[base][plot.mode];
      const to = frames[Math.min(base + 1, last)][plot.mode];
      const points = from.map(([x, y], i) => {
        const px = x + (to[i][0] - x) * amount;
        const py = y + (to[i][1] - y) * amount;
        plot.dots[i].setAttribute("cx", px);
        plot.dots[i].setAttribute("cy", py);
        return px + "," + py;
      });
      plot.line.setAttribute("points", points.join(" "));
      markSelection(plot);
    }
  }

  // These are descriptions of the captured coordinates at each slider stop.
  const captions = [
    ["The 16 recorded destinations trace a push up and to the left.", "The policy starts from its own random coordinates and two observations of the fingertip and block."],
    ["A small amount of noise nudges the dots away from the recorded path.", "The first update shifts the whole sequence. Some proposed commands still fall outside the tabletop."],
    ["Neighboring destinations begin to zigzag as their coordinates pick up different amounts of noise.", "The policy revises all 16 destinations together. Individual dots can shift in different directions."],
    ["The recorded arc is still visible beneath the zigzags.", "Three updates have rearranged the destinations. The proposed route still crosses itself."],
    ["Some destinations now extend beyond the cluster that formed the recorded push.", "The policy uses the same fingertip and block observations for each correction."],
    ["The dots spread apart as random offsets get more weight.", "Halfway through the updates, the plan still spans much of the table."],
    ["The connected line repeatedly doubles back across the block.", "The commands begin clustering closer to the block."],
    ["One noisy command has passed the right edge of the tabletop.", "The route takes shape, though several destinations still double back."],
    ["The original arc is hard to see among the scattered destinations.", "The commands gather into a narrower band near the block."],
    ["One destination crosses the lower edge of the tabletop.", "The plan becomes more compact as the destinations line up near the block."],
    ["The push is mostly hidden.", "The 16 commands now trace a push up and to the left. The controller can follow a short stretch before looking again."]
  ];

  function labelCaptions(index) {
    const [training, planning] = captions[index];
    let detail = "";
    if (index === last) {
      const [actual, estimated] = frames[index].xNoise[dotPicker.selectedIndex];
      detail = ` For dot ${dotPicker.value}’s x coordinate, the added noise was ${noiseFormat.format(actual)} and the model estimated ${noiseFormat.format(estimated)}.`;
    }
    plots[0].caption.textContent = training + detail;
    plots[1].caption.textContent = planning;
  }

  function labelStep(index) {
    selected = index;
    slider.value = index;
    const progress = index + " of " + last;
    counter.textContent = progress;
    slider.setAttribute("aria-valuetext", "Step " + progress);
    previous.disabled = index === 0;
    next.disabled = index === last;
    landmarks.forEach(button => {
      if (Number(button.dataset.jump) === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    labelCaptions(index);
    plots.forEach((plot, i) => {
      const heading = i === 0
        ? (index === 0 ? "The recorded push" : "Noise level " + frames[index].level)
        : (index === 0 ? "A fresh noise draw" : index + (index === 1 ? " update" : " updates"));
      plot.heading.textContent = heading;
      plot.svg.setAttribute("aria-label", plot.mode + ", " + heading + ". The diamond marks the tracked dot.");
    });
  }

  function seek(index) {
    cancelAnimationFrame(animation);
    animation = null;
    labelStep(index);
    draw(index);
    play.textContent = index === last ? "Replay" : "Play";
  }

  function tick(now) {
    const progress = Math.min(last, firstStep + Math.max(0, now - startTime) / stepDuration);
    if (progress >= last) {
      seek(last);
      return;
    }
    const base = Math.floor(progress);
    // Hold each measured position before animating the transition to its neighbor.
    const blend = reducedMotion.matches ? 0 : Math.max(0, (progress - base - 0.5) * 2);
    const nearest = base + Math.round(blend);
    if (nearest !== selected) labelStep(nearest);
    draw(base, blend);
    animation = requestAnimationFrame(tick);
  }

  const count = frames[0].training.length;
  for (let i = 1; i <= count; i++) dotPicker.add(new Option(i + " of " + count, String(i)));
  dotPicker.selectedIndex = 8; // The eighth executable command follows the history slot.
  dotPicker.addEventListener("change", () => selectDot(dotPicker.selectedIndex));

  for (const plot of plots) {
    plot.svg.addEventListener("click", event => {
      const index = closestDot(plot, event);
      if (index !== -1) {
        dotPicker.selectedIndex = index;
        dotPicker.dispatchEvent(new Event("change"));
      }
    });
    plot.svg.addEventListener("pointermove", event => {
      plot.svg.classList.toggle("over-dot", closestDot(plot, event) !== -1);
    });
    plot.svg.addEventListener("pointerleave", () => plot.svg.classList.remove("over-dot"));
  }
  play.addEventListener("click", () => {
    if (animation !== null) {
      seek(selected);
      return;
    }
    if (selected === last) seek(0);
    firstStep = selected;
    startTime = performance.now();
    play.textContent = "Pause";
    animation = requestAnimationFrame(tick);
  });
  slider.addEventListener("pointerdown", () => seek(selected));
  slider.addEventListener("input", () => seek(Number(slider.value)));
  previous.addEventListener("click", () => seek(selected - 1));
  next.addEventListener("click", () => seek(selected + 1));
  landmarks.forEach(button => button.addEventListener("click", () => seek(Number(button.dataset.jump))));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && animation !== null) seek(selected);
  });
  seek(0);
  viewer.querySelector(".snapshot-controls").hidden = false;
  viewer.querySelector(".dot-picker").hidden = false;
})();
