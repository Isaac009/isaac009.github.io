(() => {
  'use strict';
  const mount = document.querySelector('[data-lesson-practice]');
  if (!mount) return;
  const lesson = (globalThis.ROS_GUIDE_LESSONS || []).find(item => item.id === mount.dataset.lessonPractice);
  if (!lesson) return;
  const experiment = lesson.experiment;
  const progress = globalThis.ROSGuideProgress;
  const names = ['Beginner', 'Intermediate', 'Advanced'];
  const fmt = (number, digits = 2) => (Math.abs(number) < 1e-12 ? 0 : Number(number)).toLocaleString('en-US', { maximumFractionDigits: digits });
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const svgEl = (tag, attrs, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  let levelIndex = progress.last(lesson.id);
  const track = (action, detail) => globalThis.trackChallenge?.(lesson.id, levelIndex, action, detail);
  let values = {};
  let refs;

  mount.replaceChildren();
  mount.append(el('p', { class: 'eyebrow' }, 'Interactive lab · learn by changing one thing'));
  mount.append(el('h2', { id: 'practice-title' }, experiment.title));
  mount.append(el('p', { class: 'practice-intro' }, experiment.intro));
  if (lesson.order === 1) {
    mount.append(el('p', { class: 'first-steps' }, 'Move a slider or type a number until every target says “Reached”. Choose an explanation, then select “Check answer”. You can try again as often as you like.'));
  }
  const progressRow = el('div', { class: 'practice-progress' });
  const progressText = el('span');
  const progressBar = el('progress', { max: '3', value: '0', 'aria-label': 'Completed challenges in this lesson' });
  progressRow.append(progressText, progressBar);
  const levelsField = el('fieldset', { class: 'practice-levels' });
  levelsField.append(el('legend', {}, 'Choose a challenge. All levels are available.'));
  const levels = el('div', { class: 'levels' });
  names.forEach((name, index) => {
    const label = el('label', { class: 'level-option' });
    const radio = el('input', { type: 'radio', name: 'practice-level', value: index });
    radio.checked = index === levelIndex;
    const copy = el('span', {}, `${index + 1} · ${name}`);
    copy.append(document.createTextNode(' '), el('small', { 'data-level-status': index }, 'Not completed'));
    label.append(radio, copy);
    levels.append(label);
    radio.addEventListener('change', () => { levelIndex = index; track('level'); remember(); render(); });
  });
  levelsField.append(levels);
  const stage = el('div', { class: 'practice-stage' });
  const footer = el('p', { class: 'practice-footer' });
  mount.append(progressRow, levelsField, stage, footer);

  // Reading a lesson should leave the learner's last exercise in place.
  function remember() {
    const wasAvailable = progress.available();
    progress.visit(lesson.id, levelIndex);
    if (wasAvailable !== progress.available()) showProgress();
  }
  window.addEventListener('ros-progress-restored', showProgress);

  function showProgress() {
    const done = progress.completed(lesson.id);
    progressText.textContent = `${done.length} / 3 challenges complete`;
    progressBar.value = done.length;
    mount.querySelectorAll('[data-level-status]').forEach(node => {
      node.textContent = done.includes(Number(node.dataset.levelStatus)) ? '✓ Completed' : 'Not completed';
    });
    footer.textContent = progress.available()
      ? 'Progress is saved in this browser. These experiments run locally and do not send commands to ROS.'
      : 'Browser storage is unavailable. Progress lasts for this page visit. These experiments do not send commands to ROS.';
  }

  function plot(results) {
    const { x: xKey, y: yKey, discrete } = experiment.plots?.[levelIndex] || experiment.plot;
    const control = experiment.controls.find(item => item.key === xKey);
    const metric = experiment.metrics.find(item => item.key === yKey);
    const points = [];
    const steps = Math.round((control.max - control.min) / control.step);
    const samples = Math.min(100, steps);
    for (let i = 0; i <= samples; i++) {
      const x = control.min + Math.round(i / samples * steps) * control.step;
      points.push([x, experiment.compute({ ...values, [xKey]: x })[yKey]]);
    }
    const current = [values[xKey], results[yKey]];
    const ys = points.map(point => point[1]).concat(current[1]);
    let low = Math.min(...ys), high = Math.max(...ys);
    const pad = Math.max((high - low) * .1, .1);
    low -= pad; high += pad;
    const xScale = x => 62 + (x - control.min) / (control.max - control.min) * 362;
    const yScale = y => 195 - (y - low) / (high - low) * 140;
    const svg = refs.svg;
    svg.replaceChildren(svgEl('title', {}, `${metric.label} as ${control.label} changes`));
    svg.append(svgEl('desc', {}, `Other settings are held fixed. Current ${control.label}: ${fmt(current[0], 4)} ${control.unit || ''}. Current ${metric.label}: ${fmt(current[1], metric.digits)} ${metric.unit || ''}.`));
    svg.append(svgEl('text', { x: 18, y: 25, fill: '#526159', 'font-size': 12 }, `${metric.label}${metric.unit ? ` (${metric.unit})` : ''}`));
    const ticks = discrete ? [...new Set(ys)].sort((a, b) => a - b) : [0, 1, 2, 3].map(i => low + (high - low) * i / 3);
    for (const y of ticks) {
      svg.append(svgEl('line', { x1: 62, x2: 424, y1: yScale(y), y2: yScale(y), stroke: '#d4dad0' }));
      svg.append(svgEl('text', { x: 54, y: yScale(y) + 4, 'text-anchor': 'end', fill: '#526159', 'font-size': 11 }, fmt(y, 2)));
    }
    if (discrete) {
      for (const [x, y] of points) {
        svg.append(svgEl('circle', { cx: xScale(x), cy: yScale(y), r: y ? 4 : 1.3, fill: '#ad4824' }));
      }
    } else {
      svg.append(svgEl('polyline', { points: points.map(point => `${xScale(point[0])},${yScale(point[1])}`).join(' '), fill: 'none', stroke: '#ad4824', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    }
    svg.append(svgEl('line', { x1: xScale(current[0]), x2: xScale(current[0]), y1: 50, y2: 195, stroke: '#526159', 'stroke-dasharray': '3 4' }));
    svg.append(svgEl('circle', { cx: xScale(current[0]), cy: yScale(current[1]), r: 5, fill: '#1e302b', stroke: '#fffef9', 'stroke-width': 2 }));
    svg.append(svgEl('text', { x: 62, y: 216, fill: '#526159', 'font-size': 11 }, fmt(control.min, 3)));
    svg.append(svgEl('text', { x: 424, y: 216, 'text-anchor': 'end', fill: '#526159', 'font-size': 11 }, fmt(control.max, 3)));
    svg.append(svgEl('text', { x: 243, y: 241, 'text-anchor': 'middle', fill: '#526159', 'font-size': 12 }, `${control.label}${control.unit ? ` (${control.unit})` : ''}`));
    refs.caption.textContent = discrete
      ? 'Each orange dot represents a whole domain ID. Only the ID matching the talker gives a connection of 1. The dark dot marks your listener.'
      : `The dot is your setting. The line shows how ${metric.label.toLowerCase()} changes with ${control.label.toLowerCase()} while the other settings stay fixed.`;
  }

  function evaluate() {
    const results = experiment.compute(values);
    const all = { ...values, ...results };
    const goals = experiment.levels[levelIndex].requirements.map(rule => ({
      ...rule,
      met: Number.isFinite(all[rule.key]) && (rule.min === undefined || all[rule.key] >= rule.min - 1e-9) && (rule.max === undefined || all[rule.key] <= rule.max + 1e-9)
    }));
    return { results, goals };
  }

  function update() {
    const { results, goals } = evaluate();
    experiment.controls.forEach(control => {
      const { input, output } = refs.controls[control.key];
      const valueText = `${fmt(values[control.key], 4)} ${control.unit || ''}`.trim();
      if (output) output.textContent = valueText;
      input.setAttribute('aria-valuetext', valueText);
    });
    experiment.metrics.forEach(metric => {
      refs.metrics[metric.key].textContent = `${fmt(results[metric.key], metric.digits ?? 2)} ${metric.unit || ''}`.trim();
    });
    goals.forEach((goal, index) => {
      refs.goals[index].dataset.met = String(goal.met);
      refs.goals[index].firstChild.textContent = goal.met ? '✓ Reached' : '○ Target';
    });
    if (refs.scene) globalThis.ROSGuideScene.render(refs.scene, lesson, values, results, levelIndex);
    plot(results);
  }

  function clearFeedback() {
    refs.feedback.textContent = '';
    refs.feedback.dataset.success = 'false';
    refs.next.hidden = true;
  }

  function diagram(figure, svg, caption, name) {
    const area = el('div', { class: 'diagram-viewport' });
    const button = el('button', { type: 'button', class: 'diagram-zoom', 'aria-pressed': 'false' }, `Enlarge ${name}`);
    const note = el('span', { hidden: '', class: 'diagram-help' }, 'Scroll sideways to explore.');
    area.append(svg);
    const tools = el('div', { class: 'diagram-tools' });
    tools.append(button, note);
    figure.append(area, tools, caption);
    button.addEventListener('click', () => {
      const enlarged = area.classList.toggle('enlarged');
      button.setAttribute('aria-pressed', String(enlarged));
      button.textContent = enlarged ? `Fit ${name}` : `Enlarge ${name}`;
      note.hidden = !enlarged;
      if (enlarged) {
        area.tabIndex = 0;
        area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2;
      } else area.removeAttribute('tabindex');
    });
  }

  function render(focus = false) {
    const level = experiment.levels[levelIndex];
    values = Object.fromEntries(experiment.controls.map(control => [control.key, control.value]));
    Object.assign(values, level.initial);
    refs = { controls: {}, metrics: {}, goals: [] };
    stage.replaceChildren();
    const heading = el('h3', { tabindex: '-1' }, level.title);
    stage.append(heading, el('p', { class: 'practice-task' }, level.task));
    const grid = el('div', { class: 'experiment-grid' });
    const controls = el('div');
    experiment.controls.forEach(control => {
      const id = `practice-${control.key}`;
      const row = el('div', { class: 'knob' });
      const head = el('div', { class: 'knob-head' });
      head.append(el('label', { for: id }, control.label));
      const bounds = { min: control.min, max: control.max, step: control.step, value: values[control.key] };
      const input = el('input', { id, type: 'range', ...bounds, 'data-practice-control': control.key });
      input.disabled = !level.active.includes(control.key);
      row.append(head, input);
      if (input.disabled) {
        const output = el('output', { for: id });
        head.append(output);
        row.append(el('span', { class: 'fixed-note' }, 'Held fixed for this challenge'));
        refs.controls[control.key] = { input, output };
      } else {
        const exact = el('input', {
          type: 'number', ...bounds, required: '', 'data-practice-value': control.key,
          'aria-label': `${control.label}, exact value ${control.unit || ''}`.trim(), 'aria-describedby': id + '-note'
        });
        const value = el('span', { class: 'knob-value' });
        value.append(exact, document.createTextNode(control.unit || ''));
        head.append(value);
        const rangeHint = `${control.min} to ${control.max} in steps of ${control.step}`;
        const note = el('span', { class: 'knob-note', id: id + '-note' }, rangeHint);
        row.append(note);
        refs.controls[control.key] = { input, exact };
        function applyValue() {
          remember();
          clearFeedback();
          const valid = exact.validity.valid;
          exact.setAttribute('aria-invalid', String(!valid));
          note.textContent = valid ? rangeHint : `Enter a value from ${rangeHint}. The diagram still shows the last valid setting.`;
          if (valid) {
            input.value = exact.value;
            values[control.key] = input.valueAsNumber;
            update();
          }
        }
        input.addEventListener('input', () => { exact.value = input.value; applyValue(); track('control', 'slider'); });
        exact.addEventListener('input', () => { applyValue(); track('control', 'number'); });
      }
      controls.append(row);
    });
    const figure = el('figure', { class: 'practice-plot' });
    refs.svg = svgEl('svg', { viewBox: '0 0 450 255', role: 'img', 'aria-label': 'Experiment parameter sweep' });
    refs.caption = el('figcaption');
    diagram(figure, refs.svg, refs.caption, 'plot');
    if (globalThis.ROSGuideScene) {
      const visuals = el('div', { class: 'practice-visuals' });
      const scene = el('figure', { class: 'practice-scene' });
      refs.scene = svgEl('svg', { viewBox: '0 0 450 210', role: 'img' });
      diagram(scene, refs.scene, el('figcaption', {}, 'Change a control to see the effect on this model. Exact values are shown below.'), 'diagram');
      const sweep = el('details', { class: 'practice-sweep' });
      sweep.append(el('summary', {}, 'Explore the parameter curve'), figure);
      visuals.append(scene, sweep);
      grid.append(controls, visuals);
    } else grid.append(controls, figure);
    const metrics = el('dl', { class: 'metrics' });
    experiment.metrics.forEach(metric => {
      const item = el('div', { class: 'metric' });
      const value = el('output', { for: experiment.controls.map(control => `practice-${control.key}`).join(' '), 'data-practice-metric': metric.key });
      const dd = el('dd'); dd.append(value);
      item.append(el('dt', {}, metric.label), dd);
      metrics.append(item);
      refs.metrics[metric.key] = value;
    });
    const goals = el('ul', { class: 'requirements', 'aria-label': 'Experiment targets' });
    level.requirements.forEach(rule => {
      const item = el('li');
      item.append(el('span', { class: 'requirement-state' }, '○ Target'), el('span', {}, rule.label));
      goals.append(item); refs.goals.push(item);
    });
    const form = el('form', { 'aria-label': 'Check your understanding' });
    const answers = el('fieldset');
    answers.append(el('legend', { class: 'question' }, level.question));
    level.options.forEach((option, index) => {
      const label = el('label', { class: 'answer' });
      label.append(el('input', { type: 'radio', name: 'practice-answer', value: index }), el('span', {}, option.text));
      answers.append(label);
    });
    const actions = el('div', { class: 'actions' });
    const submit = el('button', { type: 'submit', class: 'action' }, 'Check answer');
    const reset = el('button', { type: 'button', class: 'action secondary' }, 'Reset experiment');
    refs.next = el('button', { type: 'button', class: 'action secondary', hidden: '' }, 'Next challenge →');
    reset.addEventListener('click', () => { track('reset'); remember(); render(true); });
    refs.next.addEventListener('click', () => {
      if (levelIndex < 2) {
        levelIndex++;
        track('level');
        remember();
        mount.querySelector(`input[name="practice-level"][value="${levelIndex}"]`).checked = true;
        render(true);
      }
    });
    actions.append(submit, reset, refs.next);
    refs.feedback = el('p', { class: 'feedback', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    answers.addEventListener('change', () => { track('answer'); remember(); clearFeedback(); });
    form.append(answers, actions, refs.feedback);
    form.addEventListener('submit', event => {
      event.preventDefault();
      remember();
      clearFeedback();
      const invalid = controls.querySelector('input:invalid');
      if (invalid) {
        track('attempt', 'invalid');
        refs.feedback.textContent = 'Check the highlighted value. Use the range and step shown below its slider.';
        invalid.focus();
        return;
      }
      const selected = form.querySelector('input[name="practice-answer"]:checked');
      const { goals: currentGoals } = evaluate();
      if (!selected) {
        track('attempt', 'incomplete');
        refs.feedback.textContent = 'Choose an explanation, then check your answer. The experiment targets above also need to be reached.';
        return;
      }
      const choice = Number(selected.value);
      if (choice !== level.answer) {
        track('attempt', 'retry');
        refs.feedback.textContent = `Try again. ${level.options[choice].explanation}`;
        return;
      }
      const missed = currentGoals.filter(goal => !goal.met);
      if (missed.length) {
        track('attempt', 'targets');
        const targets = missed.map(goal => goal.label.replace(/\.$/, '')).join('. ');
        refs.feedback.textContent = `Your explanation is correct. Adjust the experiment to meet the remaining targets. ${targets}. ${level.options[choice].explanation}`;
        return;
      }
      progress.complete(lesson.id, levelIndex);
      track('attempt', 'passed');
      refs.feedback.dataset.success = 'true';
      refs.feedback.textContent = `Challenge complete. ${level.options[choice].explanation}${levelIndex === 2 ? ' Continue with the workspace commands below to apply what you learned.' : ''}`;
      refs.next.hidden = levelIndex === 2;
      showProgress();
    });
    const hint = el('details');
    hint.ontoggle = () => { if (hint.open) track('hint'); };
    hint.append(el('summary', {}, 'Need a hint?'), el('p', {}, level.hint));
    const method = el('details');
    method.ontoggle = () => { if (method.open) track('model'); };
    method.append(el('summary', {}, 'How this experiment works'), el('p', { class: 'formula' }, experiment.formula), el('p', { class: 'model-note' }, experiment.modelNote));
    const review = el('p');
    review.append(el('a', { href: experiment.lessonHref }, experiment.lessonLabel));
    stage.append(grid, metrics, goals, form, hint, method, review);
    update(); showProgress();
    if (focus) heading.focus();
  }
  render();
})();
