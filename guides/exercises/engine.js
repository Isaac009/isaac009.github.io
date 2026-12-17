(() => {
  'use strict';
  const catalog = new Map();
  globalThis.FieldExercises = {add: item => catalog.set(item.id, item)};
  const names = ['Beginner', 'Intermediate', 'Advanced'];
  const key = 'field-exercises-v1:';
  const cache = new Map();
  let persistent = true;

  function read(id) {
    if (persistent) {
      try {
        const raw = localStorage.getItem(key + id);
        let data;
        try { data = JSON.parse(raw); } catch { /* Ignore corrupt progress for this exercise. */ }
        const valid = n => Number.isInteger(n) && n >= 0 && n < names.length;
        cache.set(id, {
          level: valid(data?.level) ? data.level : 0,
          done: new Set(Array.isArray(data?.done) ? data.done.filter(valid) : [])
        });
      } catch { persistent = false; }
    }
    if (!cache.has(id)) cache.set(id, {level:0, done:new Set()});
    return cache.get(id);
  }

  function save(id, level, complete) {
    const data = read(id);
    data.level = level;
    if (complete) data.done.add(level);
    if (persistent) {
      try { localStorage.setItem(key + id, JSON.stringify({level, done:[...data.done]})); }
      catch { persistent = false; }
    }
    progress();
  }

  const number = (x, digits = 5) => {
    const rounded = +x.toFixed(digits);
    return x && !rounded ? x.toExponential(2) : String(rounded);
  };
  const withUnit = (n, unit, digits) => number(n, digits) + (unit ? ' ' + unit : '');
  const met = (y, [,low,high]) => Number.isFinite(y) &&
    (low === null || y >= low - 1e-9) && (high === null || y <= high + 1e-9);
  function goalText([,a,b], unit) {
    if (a === null) return '≤ ' + withUnit(b,unit);
    if (b === null) return '≥ ' + withUnit(a,unit);
    return (a === b ? '' : number(a) + ' to ') + withUnit(b,unit);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // Hold the other inputs fixed and show a target affected by the most recent edit.
  function chart(svg, item, level, values, metrics, x) {
    const [label, min, max, step, unit] = item.controls[x];
    const steps = Math.round((max-min)/step);
    const n = Math.min(100, steps);
    const samples = Array.from({length:n+1}, (_,i) => {
      const u = +(min + Math.round(steps*i/n)*step).toFixed(10);
      return [u, item.compute(values.map((v,j) => j === x ? u : v))];
    });
    const [ix,low,high] = level.goals.find(([k]) =>
      samples.some(([,row]) => Math.abs(row[k]-metrics[k]) > 1e-10)) || level.goals[0];
    const [target, suffix, precision] = item.metrics[ix];
    const points = samples.map(([u,row]) => [u,row[ix]]);
    points.push([values[x], metrics[ix]]);
    points.sort(([a],[b]) => a-b);
    const ys = points.map(p => p[1]);
    const floor = Math.min(...ys), peak = Math.max(...ys);
    const ceiling = peak-floor < 1e-10 ? floor : peak;
    const pad = (ceiling - floor || Math.abs(ceiling) || 1) * 0.12;
    const a = floor - pad, b = ceiling + pad;
    const X = v => 66 + (v-min)/(max-min)*284;
    const Y = v => 132 - (v-a)/(b-a)*112;
    const fmt = v => Math.abs(v) >= 10000 ? v.toExponential(1) : number(v, Math.min(4,precision+1));
    function draw(tag, attrs, text) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [attr,val] of Object.entries(attrs)) node.setAttribute(attr, val);
      if (text !== undefined) node.textContent = text;
      svg.append(node);
    }
    svg.replaceChildren();
    draw('title',{}, target + ' vs ' + label + '. Current point ' +
      withUnit(values[x],unit) + ', ' + withUnit(metrics[ix],suffix,precision) + '.');
    const top = Y(Math.min(high ?? b,b)), bottom = Y(Math.max(low ?? a,a));
    if (top <= bottom) {
      draw('rect',{x:66, y:top - 1, width:284, height:Math.max(2,bottom-top+1),fill:'#b8dec8'});
      draw('line',{x1:66,x2:350,y1:low === null ? top : bottom,y2:low === null ? top : bottom,stroke:'#297251','stroke-dasharray':'4 3'});
    }
    for (const v of ceiling === floor ? [floor] : [floor, (a+b)/2, ceiling]) {
      draw('line',{x1:66,x2:350,y1:Y(v),y2:Y(v),stroke:'#354336',opacity:.18});
      draw('text',{x:60,y:Y(v)+4,'text-anchor':'end'},fmt(v));
    }
    draw('polyline',{points:points.map(([u,v])=>X(u)+','+Y(v)).join(' '),fill:'none',stroke:'#af4218','stroke-width':2.5,'stroke-linejoin':'round'});
    const cx = X(values[x]), cy = Y(metrics[ix]);
    draw('line',{x1:cx,x2:cx,y1:cy,y2:132,stroke:'#39483f','stroke-dasharray':'3 3'});
    draw('circle',{cx,cy,r:5.5,fill:'#172822',stroke:'white','stroke-width':2});
    draw('text',{x:66,y:149},number(min));
    draw('text',{x:350,y:149,'text-anchor':'end'},number(max));
    svg.previousElementSibling.textContent = target + (suffix ? ' (' + suffix + ')' : '');
    svg.nextElementSibling.textContent = label + (unit ? ' (' + unit + ')' : '');
  }

  function progress() {
    let count = 0;
    for (const [id] of catalog) {
      const {done} = read(id);
      count += done.size;
      const entry = document.querySelector('[data-jump="' + id + '"] [data-score]');
      if (entry) entry.textContent = done.size === 3 ? '✓ 3/3' : done.size + '/3';
      const box = document.querySelector('[data-exercise="' + id + '"]');
      if (!box) continue;
      box.querySelector('.fx-count').textContent = done.size + ' / 3 complete';
      box.querySelectorAll('.fx-level').forEach((btn,i) => {
        btn.textContent = (done.has(i) ? '✓ ' : '') + names[i];
        btn.setAttribute('aria-label', names[i] + (done.has(i) ? ', completed' : ', incomplete'));
      });
      const note = box.querySelector('.fx-note');
      if (note) note.textContent = persistent ? 'Progress is saved in this browser.' : 'Storage unavailable. Progress lasts for this visit.';
    }
    const total = document.querySelector('.fx-total');
    total.textContent = count + ' / ' + catalog.size*3 + ' challenges complete';
    const ids = Array.from(document.querySelectorAll('[data-exercise]'), node => node.dataset.exercise);
    const first = ids.find(id => read(id).done.size < 3);
    const start = document.querySelector('.fx-start');
    start.href = '#practice-' + (first || ids[0]);
    start.textContent = (!first ? 'Review exercises' : ids.some(id => read(id).done.size) ? 'Continue practice' : ids.length > 1 ? 'Start exercises' : 'Practice this lesson') + ' →';
  }

  function init(box) {
    const item = catalog.get(box.dataset.exercise);
    if (!item) return;
    const stage = box.querySelector('.fx-stage');
    const levels = el('div','fx-levels');
    levels.setAttribute('role','group');
    levels.setAttribute('aria-label','Difficulty');
    const body = el('div','fx-task');
    const note = el('span','fx-note');
    stage.replaceChildren(levels, body, note);
    const sessions = item.levels.map(level => ({values:level.start.slice(), choice:null}));
    let selected = read(item.id).level;
    const track = (action, detail) => globalThis.trackChallenge?.(item.id, selected, action, detail);
    const buttons = names.map((name,i) => {
      const btn = el('button','fx-level',name);
      levels.append(btn);
      btn.onclick = () => select(i);
      return btn;
    });
    function select(i, focus = false) {
      if (i !== selected) globalThis.trackChallenge?.(item.id, i, 'level');
      selected = i;
      render();
      save(item.id,i,false);
      if (focus) {
        buttons[i].focus({preventScroll:true});
        box.scrollIntoView({block:'start'});
      }
    }
    function render() {
      const level = item.levels[selected], session = sessions[selected], values = session.values;
      buttons.forEach((btn,i) => btn.setAttribute('aria-pressed',i === selected));
      const task = el('p','fx-instruction',level.task);
      const work = el('div','fx-work');
      const controls = el('div','fx-controls');
      const plot = el('div','fx-plot');
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('role','img');
      svg.setAttribute('viewBox','0 0 366 160');
      plot.append(el('div','fx-axis'),svg,el('div','fx-axis'),
        el('div','fx-key','● Your setting  ·  Green shows the target range'));
      work.append(controls,plot);
      const readings = el('div','fx-metrics');
      const displays = item.metrics.map(([label,unit],i) => {
        const goal = level.goals.find(([index])=>i === index);
        const strip = el('div','fx-reading'), output = el('span','fx-value');
        const target = el('span','fx-goal');
        strip.append(el('span','fx-label',label),output,target);
        readings.append(strip);
        return result => {
          output.textContent = withUnit(result,unit,item.metrics[i][2]);
          if (goal) {
            const ok = met(result, goal);
            target.textContent = (ok ? '✓ Met' : 'Target') + '  ' + goalText(goal, unit);
            strip.classList.toggle('fx-met',ok);
          }
        };
      });
      const hint = el('details','fx-hint');
      hint.ontoggle = () => { if (hint.open) track('hint'); };
      hint.append(el('summary',null,'Show a hint'),el('p',null,level.hint));
      const form = el('form','fx-form');
      const question = el('fieldset','fx-question');
      question.append(el('legend',null,level.question));
      const feedback = el('div','fx-feedback');
      feedback.setAttribute('role','status');
      const actions = el('div','fx-actions');
      const submit = el('button','fx-check','Check answer');
      const reset = el('button','fx-reset','Reset');
      reset.type = 'button';
      const next = el('button','fx-advance','Next level →');
      next.type = 'button';
      next.hidden = true;
      next.onclick = () => select(selected+1,true);
      const onward = box.querySelector('.fx-next');
      function clear() {
        feedback.replaceChildren();
        feedback.classList.remove('fx-success');
        next.hidden = true;
        onward.classList.remove('fx-ready');
      }
      clear();
      level.choices.forEach((choice,i) => {
        const option = el('label','fx-option');
        const radio = el('input');
        radio.type = 'radio';
        radio.name = 'answer-' + item.id;
        radio.value = i;
        radio.checked = i === session.choice;
        radio.onchange = () => { session.choice = i; clear(); track('answer'); };
        option.append(radio,el('span',null,choice));
        question.append(option);
      });
      actions.append(submit,reset,next);
      form.append(question,actions,feedback);
      function update(x = level.active[0]) {
        const results = item.compute(values);
        displays.forEach((display,i) => display(results[i]));
        chart(svg,item,level,values,results,x);
        clear();
      }
      item.controls.forEach(([label,min,max,step,unit],i) => {
        const group = el('div','fx-control');
        const row = el('div','fx-row');
        const range = el('input'), input = el('input');
        range.type = 'range';
        input.type = 'number';
        const title = el('label',null,label);
        range.id = item.id + '-input-' + i;
        title.htmlFor = range.id;
        const locked = !level.active.includes(i);
        for (const field of [range,input]) {
          Object.assign(field,{min,max,step,disabled:locked,value:values[i]});
          field.setAttribute('aria-label', label + (field === input ? ', exact value' : '') + (unit ? ' in ' + unit : ''));
        }
        const adjust = value => {
          range.value = value;
          input.value = range.value;
          values[i] = +range.value;
          update(i);
        };
        range.oninput = () => { adjust(range.value); track('control', 'slider'); };
        input.onchange = () => {
          adjust(input.value === '' ? values[i] : input.value);
          track('control', 'number');
        };
        input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); range.focus(); } };
        row.append(title,input);
        if (unit) row.append(el('span','fx-unit',unit));
        group.append(row,locked ? el('span','fx-fixed','Fixed for this level') : range);
        controls.append(group);
      });
      form.onsubmit = e => {
        e.preventDefault();
        const result = item.compute(values);
        const misses = level.goals.filter(goal => !met(result[goal[0]],goal));
        if (misses.length) {
          track('attempt', 'targets');
          feedback.textContent = misses.map(goal => {
            const [i,lower] = goal;
            return (lower !== null && result[i] < lower ? 'Raise ' : 'Lower ') + item.metrics[i][0].toLowerCase() + ' to ' + goalText(goal,item.metrics[i][1]) + '.';
          }).join(' ') + ' Use the hint if you get stuck.';
        } else if (session.choice === null) {
          track('attempt', 'incomplete');
          feedback.textContent = 'Target reached. Choose an explanation above to finish.';
        } else if (session.choice !== level.answer) {
          track('attempt', 'retry');
          feedback.textContent = 'Target reached. Reconsider your answer. ' + level.why;
        } else {
          save(item.id,selected,true);
          track('attempt', 'passed');
          feedback.classList.add('fx-success');
          feedback.textContent = names[selected] + ' complete. ' + level.why;
          next.hidden = selected === names.length-1;
          onward.classList.toggle('fx-ready',next.hidden);
        }
      };
      reset.onclick = () => {
        track('reset');
        session.values = level.start.slice();
        session.choice = null;
        render();
        body.querySelector('input[type="range"]').focus();
      };
      body.replaceChildren(task,work,readings,hint,form);
      update();
    }
    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const list = document.querySelector('.fx-list');
    const boxes = Array.from(document.querySelectorAll('[data-exercise]'));
    boxes.forEach(init);
    progress();
    function reveal() {
      const box = boxes.find(node => '#practice-' + node.dataset.exercise === location.hash);
      if (box) {
        list.open = false;
        box.open = true;
        box.querySelector('summary').focus({preventScroll:true});
        box.scrollIntoView({block:'start'});
      } else if (location.hash === '#practice') {
        list.open = true;
        list.querySelector('summary').focus();
      }
    }
    document.addEventListener('click', event => {
      const link = event.target.closest('.fx-index a, .fx-next');
      if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        list.open = false;
        if (link.pathname === location.pathname && link.hash === location.hash) {
          event.preventDefault();
          reveal();
        }
      } else if (!list.contains(event.target)) list.open = false;
    });
    list.addEventListener('keydown', e => {
      if (e.key === 'Escape') { list.open = false; list.querySelector('summary').focus(); }
    });
    window.addEventListener('hashchange',reveal);
    window.addEventListener('pageshow',progress);
    window.addEventListener('storage',progress);
    reveal();
  });
})();
