// Run from the repository root: node --test guides/ros/tests/guide.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const guides = path.resolve(__dirname, '..');
const workspace = path.join(guides, 'workspace');
const siteRoot = path.resolve(guides, '../..');
const context = vm.createContext({});
const groups = ['beginner', 'intermediate', 'advanced'];
for (const group of groups) {
  vm.runInContext(fs.readFileSync(path.join(guides, 'lessons', `${group}.js`), 'utf8'), context,
    {filename: `${group}.js`});
}
const lessons = Array.from(context.ROS_GUIDE_LESSONS).sort((a, b) => a.order - b.order);
const byId = Object.fromEntries(lessons.map(lesson => [lesson.id, lesson]));
const fixtures = Object.assign({}, ...groups.map(group =>
  JSON.parse(fs.readFileSync(path.join(__dirname, `${group}-fixtures.json`), 'utf8'))));

const initial = (entry, level) => ({
  ...Object.fromEntries(entry.controls.map(control => [control.key, control.value])), ...level.initial
});
const reaches = (entry, level, values) => {
  const result = {...values, ...entry.compute(values)};
  return level.requirements.every(goal => Number.isFinite(result[goal.key]) &&
    (goal.min === undefined || result[goal.key] >= goal.min - 1e-8) &&
    (goal.max === undefined || result[goal.key] <= goal.max + 1e-8));
};
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8,
  `${message || 'Number differs'}: expected ${expected}, got ${actual}`);

test('the curriculum contains twelve ordered lessons and 36 challenges', () => {
  assert.equal(lessons.length, 12);
  assert.deepEqual(lessons.map(lesson => lesson.order), Array.from({length: 12}, (_, index) => index + 1));
  assert.equal(new Set(lessons.map(lesson => lesson.id)).size, 12);
  assert.deepEqual(Object.keys(fixtures).sort(), lessons.map(lesson => lesson.id).sort());
  for (const level of ['Beginner', 'Intermediate', 'Advanced']) {
    assert.equal(lessons.filter(lesson => lesson.level === level).length, 4);
  }
});

test('generated pages have readable fallbacks and all local links resolve', () => {
  const htmlFiles = ['index.html', ...lessons.map(lesson => `${lesson.id}.html`)];
  for (const filename of htmlFiles) {
    const fullPath = path.join(guides, filename);
    const html = fs.readFileSync(fullPath, 'utf8');
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${filename}: duplicate IDs`);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /name="viewport"/);
    for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const ref = match[1];
      if (/^(?:https?:|mailto:|data:)/.test(ref)) continue;
      const [localPath, fragment] = ref.split('#');
      const target = path.resolve(path.dirname(fullPath), decodeURIComponent(localPath || filename));
      assert.ok(fs.existsSync(target), `${filename}: missing ${ref}`);
      if (fragment && target.endsWith('.html')) {
        assert.ok(fs.readFileSync(target, 'utf8').includes(`id="${fragment}"`), `${filename}: missing anchor ${ref}`);
      }
    }
    if (filename === 'index.html') continue;
    const lesson = byId[filename.slice(0, -5)];
    assert.equal([...html.matchAll(/data-lesson-practice=/g)].length, 1);
    assert.ok(html.includes(`data-lesson-practice="${lesson.id}"`));
    assert.ok(html.includes('Enable JavaScript'));
    assert.ok(html.includes('id="concept"') && html.includes('id="workspace"'));
    assert.match(html, /src="\.\/assets\/practice.js"/);
    for (const level of lesson.experiment.levels) assert.ok(html.includes(level.title), `${filename}: static challenge missing`);
  }
});

function localTargets(html, filename) {
  return [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)]
    .map(match => match[1])
    .filter(ref => !/^(?:https?:|mailto:|data:|#)/.test(ref))
    .map(ref => path.resolve(path.dirname(filename), decodeURIComponent(ref.split('#')[0])));
}

test('every public ROS page uses the shared guide navigation and links back to the portfolio', () => {
  for (const filename of ['index.html', ...lessons.map(lesson => `${lesson.id}.html`)]) {
    const fullPath = path.join(guides, filename);
    const html = fs.readFileSync(fullPath, 'utf8');
    const targets = localTargets(html, fullPath);
    assert.ok(targets.includes(path.join(siteRoot, 'guides/style.css')), `${filename}: shared styles missing`);
    assert.ok(targets.includes(path.join(siteRoot, 'guides/navigation.js')), `${filename}: shared navigation script missing`);
    const menu = html.match(/<nav\b[^>]*class="[^"]*guide-menu[^"]*"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(menu, `${filename}: guide menu missing`);
    assert.equal([...menu.matchAll(/<details\b/g)].length, 5, `${filename}: expected all five guide groups`);
    assert.equal([...menu.matchAll(/aria-current="page"/g)].length, 1, `${filename}: current page must be identified once`);
    for (const title of ['Diffusion Policy', 'Flow Matching', 'RL for VLAs', 'G1 in Simulation']) assert.ok(menu.includes(title), `${filename}: missing ${title}`);
    assert.match(menu, /<summary[^>]*>[^<]*ROS/i);
    const menuTargets = localTargets(menu, fullPath);
    for (const relative of ['guides/index.html', 'guides/flow-matching.html', 'guides/rl-vla', 'guides/g1-sim']) {
      const target = path.join(siteRoot, relative);
      assert.ok(menuTargets.some(candidate => candidate === target || candidate === path.join(target, 'index.html')), `${filename}: cannot reach ${relative}`);
    }
    assert.ok(targets.some(candidate => candidate === siteRoot || candidate === path.join(siteRoot, 'index.html')), `${filename}: portfolio link missing`);
  }
});

test('the portfolio and every existing guide expose the ROS course', () => {
  const portfolio = path.join(siteRoot, 'index.html');
  const target = path.join(siteRoot, 'guides/ros');
  const reachesROS = (html, filename) => localTargets(html, filename).some(candidate => candidate === target || candidate === path.join(target, 'index.html'));
  assert.ok(reachesROS(fs.readFileSync(portfolio, 'utf8'), portfolio), 'portfolio is missing the ROS guide link');
  const walk = directory => fs.readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return filename === guides ? [] : walk(filename);
    return entry.name.endsWith('.html') ? [filename] : [];
  });
  const existing = walk(path.join(siteRoot, 'guides'));
  assert.ok(existing.length >= 20, 'existing guide pages were unexpectedly removed');
  for (const filename of existing) {
    const html = fs.readFileSync(filename, 'utf8');
    const menu = html.match(/<nav\b[^>]*class="[^"]*guide-menu[^"]*"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(menu && reachesROS(menu, filename), `${path.relative(siteRoot, filename)}: ROS course missing from guide menu`);
  }
});

test('the downloadable ZIP contains the lesson source snapshots with safe relative paths', () => {
  const archive = path.join(guides, 'ros-course.zip');
  const bytes = fs.readFileSync(archive);
  assert.ok(bytes.length > 1024, 'course archive is unexpectedly small');
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  assert.ok(end >= 0, 'ZIP end-of-central-directory record missing');
  const count = bytes.readUInt16LE(end + 10);
  let offset = bytes.readUInt32LE(end + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    assert.equal(bytes.readUInt32LE(offset), 0x02014b50, 'invalid ZIP central-directory entry');
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const filename = bytes.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    assert.ok(!filename.startsWith('/') && !filename.split('/').includes('..'), `unsafe ZIP path ${filename}`);
    entries.push(filename);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  for (const source of new Set(lessons.flatMap(lesson => Array.from(lesson.sourceFiles)))) {
    assert.ok(entries.some(entry => entry === source || entry.endsWith(`/${source}`)), `ZIP omits lesson source ${source}`);
  }
  const home = path.join(guides, 'index.html');
  assert.ok(localTargets(fs.readFileSync(home, 'utf8'), home).includes(archive), 'course home does not link to the download');
});

test('setup and terminal examples can be followed one block at a time', () => {
  const home = fs.readFileSync(path.join(guides, 'index.html'), 'utf8');
  assert.match(home, /if \[ ! -f .*20-default\.list \]; then\n  sudo rosdep init\nfi\nrosdep update/);
  for (const lesson of lessons.slice(0, 4)) {
    for (const {code} of [...lesson.sections, ...lesson.commands]) {
      if (!code) continue;
      assert.doesNotMatch(code, /# Terminal \d[\s\S]+# Terminal \d/);
      assert.doesNotMatch(code, /^ros2 (?:run|launch) .+\n[^#\n]/m, lesson.id);
    }
  }
  const steps = byId.integration.commands.map(cmd => cmd.code);
  const launch = steps.findIndex(code => code.includes('ros2 launch my_robot sim.launch.py'));
  const inspect = steps.findIndex(code => code.includes('ros2 topic echo /odom --once'));
  const record = steps.findIndex(code => code.includes('ros2 bag record'));
  const drive = steps.findIndex(code => code.includes('ros2 topic pub'));
  assert.ok(launch >= 0 && launch < inspect && inspect < record && record < drive);
  assert.equal(steps[inspect].split('ros2 topic echo /clock --once').length, 3);
  assert.match(steps[drive], /linear: \{x: 0\.0\}.*angular: \{z: 0\.0\}/);
});

test('the homepage recording has a complete finite sample for every scrubber position', () => {
  const html = fs.readFileSync(path.join(guides, 'index.html'), 'utf8');
  const embedded = JSON.parse(html.match(/<script id="pose-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const exported = JSON.parse(fs.readFileSync(path.join(guides, 'assets/drive2.json'), 'utf8'));
  assert.deepEqual(embedded, exported, 'homepage samples differ from the exported recording');
  const control = html.match(/<input\b[^>]*id="pose-time"[^>]*>/)[0];
  const value = name => Number(control.match(new RegExp(`\\b${name}="([^"]+)"`))[1]);
  assert.equal(embedded.length, Math.round((value('max') - value('min')) / value('step')) + 1);
  for (const sample of embedded) assert.ok(sample.length === 3 && sample.every(Number.isFinite));
  const points = html.match(/<polyline id="route" points="([^"]+)"/)[1].trim().split(/\s+/);
  assert.equal(points.length, embedded.length);
  for (const point of points) assert.ok(point.split(',').length === 2 && point.split(',').map(Number).every(Number.isFinite));
});

for (const lesson of lessons) {
  const entry = lesson.experiment;
  test(`${lesson.id}: narrative, source references and experiment contract`, () => {
    assert.ok(lesson.title && lesson.summary && lesson.objective);
    assert.ok(lesson.sections.length >= 3);
    assert.ok(lesson.commands.length >= 2);
    for (const section of lesson.sections) assert.ok(section.title && section.paragraphs.length > 0);
    for (const command of lesson.commands) assert.ok(command.title && command.code && command.expect);
    for (const source of lesson.sourceFiles) assert.ok(fs.existsSync(path.join(workspace, source)), `${lesson.id}: missing source ${source}`);
    for (const resource of lesson.resources) assert.equal(new URL(resource.url).protocol, 'https:');
    assert.ok(entry.title && entry.intro && entry.formula && entry.modelNote);
    assert.equal(entry.lessonHref, '#concept');
    for (const plot of [entry.plot, ...(entry.plots || [])]) {
      assert.ok(entry.controls.some(control => control.key === plot.x));
      assert.ok(entry.metrics.some(metric => metric.key === plot.y));
    }
    assert.equal(new Set(entry.controls.map(control => control.key)).size, entry.controls.length);
    assert.equal(new Set(entry.metrics.map(metric => metric.key)).size, entry.metrics.length);
    assert.equal(entry.levels.length, 3);
    assert.equal(new Set(entry.levels.map(level => level.title)).size, 3);
    assert.equal(fixtures[lesson.id].length, 3);
  });

  test(`${lesson.id}: all three challenges are reachable using available controls`, () => {
    for (const [index, level] of entry.levels.entries()) {
      assert.ok(level.title && level.task && level.question && level.hint);
      assert.ok(level.requirements.length > 0 && level.active.length > 0);
      assert.equal(level.options.length, 3);
      assert.ok(Number.isInteger(level.answer) && level.answer >= 0 && level.answer < 3);
      for (const option of level.options) assert.ok(option.text && option.explanation);
      for (const key of level.active) assert.ok(entry.controls.some(control => control.key === key));
      const start = initial(entry, level);
      const solution = {...start, ...fixtures[lesson.id][index]};
      for (const control of entry.controls) {
        assert.ok(control.min < control.max && control.step > 0);
        for (const values of [start, solution]) {
          const value = values[control.key];
          assert.ok(Number.isFinite(value) && value >= control.min - 1e-8 && value <= control.max + 1e-8,
            `${lesson.id} level ${index}: ${control.key} out of bounds`);
          near((value - control.min) / control.step, Math.round((value - control.min) / control.step),
            `${lesson.id} level ${index}: ${control.key} is not on the slider step grid`);
        }
        if (!level.active.includes(control.key)) assert.equal(solution[control.key], start[control.key], `${lesson.id}: fixture changes a held control`);
      }
      for (const goal of level.requirements) {
        assert.ok(goal.label && (goal.min !== undefined || goal.max !== undefined));
        assert.ok(goal.min === undefined || Number.isFinite(goal.min));
        assert.ok(goal.max === undefined || Number.isFinite(goal.max));
        if (goal.min !== undefined && goal.max !== undefined) assert.ok(goal.min <= goal.max);
      }
      assert.ok(reaches(entry, level, solution), `${lesson.id} level ${index + 1}: fixture does not meet targets`);
      assert.ok(!reaches(entry, level, start), `${lesson.id} level ${index + 1}: starts solved`);
    }
  });

  test(`${lesson.id}: boundary combinations and plot sweeps stay finite`, () => {
    const defaults = initial(entry, entry.levels[0]);
    const inputs = [defaults, ...fixtures[lesson.id]];
    for (let mask = 0; mask < 2 ** entry.controls.length; mask++) {
      inputs.push(Object.fromEntries(entry.controls.map((control, index) =>
        [control.key, mask & (1 << index) ? control.max : control.min])));
    }
    for (const control of entry.controls) {
      const steps = Math.round((control.max - control.min) / control.step);
      for (let i = 0; i <= steps; i++) inputs.push({...defaults, [control.key]: control.min + i * control.step});
    }
    for (const values of inputs) {
      const result = entry.compute(values);
      for (const metric of entry.metrics) assert.ok(Number.isFinite(result[metric.key]), `${lesson.id}.${metric.key}: nonfinite result`);
      for (const [key, value] of Object.entries(result)) assert.ok(Number.isFinite(value), `${lesson.id}.${key}: invalid result at ${JSON.stringify(values)}`);
    }
  });
}

test('discovery and overload examples match independently calculable cases', () => {
  const discovery = byId.environment.experiment.compute({listener: 42, talker: 42, shouter: 8});
  assert.equal(discovery.connections, 1);
  const queue = byId.topics.experiment.compute({rate: 30, callback: 50, duration: 2});
  assert.equal(queue.capacity, 20);
  assert.equal(queue.pending, 20);
  assert.equal(queue.overflow, 10);
  const rejectedRate = byId.parameters.experiment.compute({requested: 0, previous: 5, seconds: 2});
  assert.equal(rejectedRate.effective, 5);
  assert.equal(rejectedRate.period, 200);
  assert.equal(rejectedRate.ticks, 10);
  assert.equal(rejectedRate.mismatch, 1);
});

test('the service trace handles reset ordering and an unexecuted reset', () => {
  const reset = byId.services.experiment.compute({resetAt: 3.5, rate: 2, end: 6});
  assert.equal(reset.returnedCount, 6);
  assert.equal(reset.storedCount, 6);
  assert.equal(reset.lastGreeting, 5);
  const later = byId.services.experiment.compute({resetAt: 10, rate: 2, end: 2});
  assert.equal(later.resetApplied, 0);
  assert.equal(later.storedCount, 4);
  assert.equal(later.lastGreeting, 3);
});

test('motion gates, rigid transforms and differential-drive geometry preserve their meaning', () => {
  const turnFirst = byId.motion.experiment.compute({heading: 60, distance: 3, gain: 4});
  assert.equal(turnFirst.linearSpeed, 0);
  near(turnFirst.angularSpeed, 4 * Math.PI / 3);
  assert.equal(byId.motion.experiment.compute({heading: 0, distance: 6, gain: 4}).linearSpeed, 2);
  assert.equal(byId.motion.experiment.compute({heading: 60, distance: 0, gain: 4}).angularSpeed, 0);
  const arrived = byId.motion.experiment.compute({heading: 15, distance: 0, gain: 15});
  near(arrived.nextErrorAbs, 15);
  near(arrived.linearSpeed, 0);
  near(arrived.angularSpeed, 0);
  const rotated = byId.transforms.experiment.compute({heading: 90, worldDx: 2, offset: 0});
  near(rotated.localX, 1); near(rotated.localY, -2); near(rotated.distance, Math.sqrt(5));
  const spin = byId.description.experiment.compute({speed: 0, yaw: 1, radius: 0.08});
  near(spin.left, -2.125); near(spin.right, 2.125); near(spin.travelMm, 0);
});

test('recorded duration, executor capacity and timing conversions use consistent units', () => {
  const playback = byId.bags.experiment.compute({rate: 2, stall: 0, depth: 10});
  near(playback.duration, 73.776382077);
  near(playback.arrivals, 0); near(playback.overflow, 0);
  const workers = byId.actions.experiment.compute({workers: 2, sleepMs: 50, callbackMs: 10});
  assert.equal(workers.spare, 400); assert.equal(workers.checks, 20);
  const delayed = byId.odometry.experiment.compute({speed: 0.6, yaw: 0.8, interval: 60});
  near(delayed.left, 5.8); near(delayed.right, 9.2); near(delayed.stepError, 16);
  const slowSim = byId.simulation.experiment.compute({rate: 30, factor: 0.5, payload: 2});
  near(slowSim.period, 100 / 3); assert.equal(slowSim.wallRate, 15); assert.equal(slowSim.bandwidth, 30);
});

test('three independent coin-flip trials have seven chances out of eight to expose a fault', () => {
  const trials = byId.integration.experiment.compute({runs: 3, failure: 50, seconds: 5});
  assert.equal(trials.detection, 87.5); assert.equal(trials.miss, 12.5); assert.equal(trials.runtime, 15);
});
