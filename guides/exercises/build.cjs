// Rebuild only the marked exercise blocks in otherwise hand-authored HTML.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const levels = ['Beginner', 'Intermediate', 'Advanced'];
const pages = [
  ['diffusion', 'index', 'idea training demo acting findings'],
  ['diffusion', 'foundations', 'coordinates policy behavior-cloning training acting noise-walkthrough execution-overlay horizons'],
  ['diffusion', 'behavior-cloning', 'frozen-features encoder newton-connection'],
  ['diffusion', 'model', 'window loss network sampling notebook'],
  ['diffusion', 'activities', 'predict draw score horizons'],
  ['flow', 'flow-matching', 'basics learning training-progress flow-lab solver-steps flow-execution comparison notebook rl-with-both-policies reinforcement-learning planning-cost'],
  ...'index rl-basics policy-gradients ppo tiny-vla rl-finetune real-world'.split(' ').map(name => ['rl', 'rl-vla/' + name]),
  ...'index simulator low-level walking-policy training testing following'.split(' ').map(name => ['g1', 'g1-sim/' + name])
].map(([course, file, anchors]) => {
  const prefix = course === 'diffusion' ? 'dp-' + file : course;
  const ids = anchors ? anchors.split(' ').map(anchor => prefix + '-' + anchor) : [course + '-' + path.basename(file)];
  return { course, file, ids, anchors: anchors?.split(' ') };
});

function load(course) {
  const data = new Map();
  globalThis.FieldExercises = { add(item) {
    if (data.has(item.id)) throw Error('Duplicate exercise ' + item.id);
    data.set(item.id, item);
  }};
  const filename = require.resolve('./' + course + '.js');
  delete require.cache[filename];
  require(filename);
  delete globalThis.FieldExercises;
  return data;
}

const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const marker = content => '<!-- field-exercises -->\n' + content + '\n<!-- /field-exercises -->\n';
function insert(html, pos, content) {
  if (pos < 0) throw Error('Missing insertion point');
  return html.slice(0, pos) + marker(content) + html.slice(pos);
}

// Locate the end of an existing section, including nested labs of the same tag.
function endOf(html, anchor, file) {
  // The replay is nested inside a switchable figure. Put its practice immediately
  // after that figure so both the histogram and velocity views can reach it.
  if (anchor === 'learning') return html.indexOf('<figure id="training-distribution"');
  if (anchor === 'training-progress') anchor = 'learning';
  const attr = anchor === 'encoder' ? 'aria-labelledby="encoder-title"' : 'id="' + anchor + '"';
  let start = html.indexOf(attr);
  if (start < 0) throw Error('Missing ' + attr + ' in ' + file);
  start = html.lastIndexOf('<', start);
  if (file === 'activities' && ['horizons', 'draw'].includes(anchor)) start = html.indexOf('<div class="wrap practice-chapter">', start);
  const tag = html.slice(start).match(/^<(section|div)\b/)?.[1];
  if (!tag) throw Error('Unexpected element for ' + anchor);
  const tags = new RegExp('</?' + tag + '\\b', 'g');
  tags.lastIndex = start;
  let depth = 0, match;
  while ((match = tags.exec(html))) {
    depth += match[0][1] === '/' ? -1 : 1;
    if (!depth) return match.index;
  }
  throw Error('Unclosed ' + anchor);
}

function exercise(item, open, next) {
  const tasks = item.levels.map((level, i) => {
    const settings = item.controls.map(([label,,,, unit], k) =>
      esc(label) + ' ' + level.start[k] + esc(unit ? ' ' + unit : '') + (level.active.includes(k) ? '' : ' (fixed)'));
    return '      <li><strong>' + levels[i] + '</strong> · ' + esc(level.task) + ' Start with ' +
      settings.join(', ') + '. ' + esc(level.question) + '</li>';
  }).join('\n');
  return `<details class="fx" data-exercise="${item.id}"${open ? ' open' : ''}>
  <summary id="practice-${item.id}"><span class="fx-name"><span class="fx-kicker">Interactive exercise</span><span>${esc(item.title)}</span></span><span class="fx-count">3 levels</span></summary>
  <div class="fx-body">
    <p class="fx-intro">${esc(item.intro)}</p>
    <div class="fx-stage">
      <p>Enable JavaScript for live controls and feedback, or work through these tasks on paper.</p>
      <ol>
${tasks}
      </ol>
    </div>
    <details class="fx-method"><summary>How the model works</summary><p>${esc(item.model)}</p></details>
    <a class="fx-next" href="${next.href}">${esc(next.label)} →</a>
  </div>
</details>`;
}

function generate(page, data) {
  const { file, course, ids, anchors } = page;
  const target = path.resolve(__dirname, '..', file + '.html');
  const base = file.includes('/') ? '../exercises/' : './exercises/';
  let html = fs.readFileSync(target, 'utf8').replace(/<!-- field-exercises -->[\s\S]*?<!-- \/field-exercises -->\n/g, '');
  html = insert(html, html.indexOf('</head>'), `  <link rel="stylesheet" href="${base}exercises.css">
  <script defer src="${file.includes('/') ? '../../' : '../'}assets/analytics.js" data-guide="${course}"></script>
  <script defer src="${base}engine.js"></script>
  <script defer src="${base}${course}.js"></script>`);
  const units = pages.filter(p => p.course === course).flatMap(p => p.ids.map(id => {
    const item = data.get(id);
    if (!item) throw Error('Missing exercise ' + id);
    const link = (file === p.file ? '' : './' + path.basename(p.file) + '.html') + '#practice-' + id;
    return { id, title: item.title, link };
  }));
  const list = units.map(({id, title, link}, i) =>
    `        <li><a href="${link}" data-jump="${id}"><span>${String(i + 1).padStart(2, '0')}</span>${esc(title)}<span data-score></span></a></li>`).join('\n');
  const index = `<nav class="fx-index" aria-label="Interactive exercises">
  <div class="wrap">
    <details class="fx-list">
      <summary id="practice">All exercises <span>(${units.length})</span></summary>
      <ol>
${list}
      </ol>
    </details>
    <span class="fx-total">Beginner · Intermediate · Advanced</span>
    <a class="fx-start" href="#practice-${ids[0]}">Practice this ${anchors ? 'chapter' : 'lesson'} →</a>
  </div>
</nav>`;
  const before = file === 'index' ? '<section class="chapter wrap idea"' :
    file === 'activities' ? '<section class="wrap practice-chapter"' : '<div class="wrap technical-layout">';
  html = insert(html, html.indexOf(before), index);
  for (const [i, id] of ids.entries()) {
    const next = units[units.findIndex(u => u.id === id) + 1];
    const link = next ? {href:next.link, label:'Next exercise · ' + next.title} : {href:'#practice',label:'Review all exercises'};
    const pos = anchors ? endOf(html, anchors[i], file) :
      html.indexOf('<section id="' + (file.endsWith('/index') ? 'course' : file.endsWith('/real-world') ? 'questions' : 'exercises') + '"');
    html = insert(html, pos, exercise(data.get(id), !anchors, link));
  }
  return { target, html };
}

if (require.main === module) {
  const courses = process.argv.slice(2);
  for (const course of courses.length ? courses : ['diffusion','flow','rl','g1']) {
    const data = load(course);
    for (const page of pages.filter(p => p.course === course)) {
      const {target, html} = generate(page, data);
      fs.writeFileSync(target, html);
    }
    console.log(course, data.size, 'exercises');
  }
}
module.exports = { pages, load, generate };
