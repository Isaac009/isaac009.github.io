// Automated UI checks. Run with node guides/ros/tests/browser.cjs.
// Install Playwright and its Chromium first, or set PLAYWRIGHT_PATH and CHROME_PATH.
// Optional GUIDE_BASE_URL points to an existing server's /guides/ros/ directory.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');

const guides = path.resolve(__dirname, '..');
const siteRoot = path.resolve(guides, '../..');
const groups = ['beginner', 'intermediate', 'advanced'];
const data = vm.createContext({});
for (const group of groups) vm.runInContext(fs.readFileSync(path.join(guides, 'lessons', `${group}.js`), 'utf8'), data);
const lessons = Array.from(data.ROS_GUIDE_LESSONS).sort((a, b) => a.order - b.order);
const fixtures = Object.assign({}, ...groups.map(group => JSON.parse(fs.readFileSync(path.join(__dirname, `${group}-fixtures.json`), 'utf8'))));
const key = 'ros-workspace-guide-v1';
let chromium;
try { ({chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright')); }
catch (error) {
  throw new Error('Install Playwright (npm install --no-save playwright), then run npx playwright install chromium; or set PLAYWRIGHT_PATH to an existing package.', {cause: error});
}

function initial(entry, level) {
  return {...Object.fromEntries(entry.controls.map(control => [control.key, control.value])), ...level.initial};
}

async function startServer() {
  const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json'};
  const server = http.createServer((req, res) => {
    let requested;
    try { requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400); res.end(); return; }
    let filename = path.resolve(siteRoot, `.${requested}`);
    if (filename !== siteRoot && !filename.startsWith(siteRoot + path.sep)) { res.writeHead(403); res.end(); return; }
    try {
      if (fs.statSync(filename).isDirectory()) filename = path.join(filename, 'index.html');
      res.writeHead(200, {'Content-Type': mime[path.extname(filename)] || 'text/plain'});
      fs.createReadStream(filename).pipe(res);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {server, base: `http://127.0.0.1:${server.address().port}/guides/ros/`};
}

async function setControls(page, values, active) {
  for (const key of active) {
    const input = page.locator(`[data-practice-control="${key}"]`);
    await input.evaluate((node, value) => {
      node.value = String(value);
      node.dispatchEvent(new Event('input', {bubbles: true}));
    }, values[key]);
  }
}

async function overflow(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const root = document.documentElement.scrollWidth;
    const offenders = [...document.querySelectorAll('main *')].filter(node => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && (box.right > width + 1 || box.left < -1) &&
        !node.closest('pre') && !node.closest('svg');
    }).slice(0, 6).map(node => `${node.tagName}.${node.className}`);
    return {width, root, offenders};
  });
}

(async () => {
  let server;
  let browser;
  const errors = [];
  const failedResponses = [];
  try {
    let base = process.env.GUIDE_BASE_URL;
    if (!base) ({server, base} = await startServer());
    if (!base.endsWith('/')) base += '/';
    browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {}), args: ['--disable-dev-shm-usage']});
    // Keep automated course traffic out of production reports when GUIDE_BASE_URL is live.
    async function testContext(options) {
      const context = await browser.newContext(options);
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'doNotTrack', {value: '1', configurable: true});
      });
      return context;
    }
    function observeContext(context) { context.on('page', page => {
      page.on('pageerror', error => errors.push(`${page.url()}: ${error.message}`));
      page.on('console', message => { if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`); });
      page.on('response', response => {
        if (response.url().startsWith(base) && response.status() >= 400) failedResponses.push(`${response.status()} ${response.url()}`);
      });
    }); }
    const context = await testContext({viewport: {width: 1440, height: 1000}});
    observeContext(context);
    const page = await context.newPage();
    let completed = 0;
    for (const lesson of lessons) {
      await page.goto(new URL(`${lesson.id}.html`, base).href, {waitUntil: 'load'});
      const lab = page.locator('#lesson-practice');
      await lab.locator('.practice-stage').waitFor();
      assert.equal(await page.locator('h1').textContent(), lesson.title);
      assert.equal(await lab.locator('input[name="practice-level"]').count(), 3);
      assert.equal(await lab.locator('.practice-plot svg[role="img"]').count(), 1);
      assert.equal(await lab.locator('.practice-scene svg[role="img"]').count(), 1);
      assert.ok(await lab.locator('.practice-scene svg').getAttribute('aria-label'));
      for (const [index, level] of lesson.experiment.levels.entries()) {
        await lab.locator(`input[name="practice-level"][value="${index}"]`).check();
        assert.equal(await lab.locator('.practice-stage h3').textContent(), level.title);
        for (const control of lesson.experiment.controls) {
          const input = lab.locator(`[data-practice-control="${control.key}"]`);
          assert.equal(await input.isEnabled(), level.active.includes(control.key));
          assert.equal(await lab.locator(`label[for="practice-${control.key}"]`).count(), 1);
          const exact = lab.locator(`[data-practice-value="${control.key}"]`);
          assert.equal(await exact.count(), level.active.includes(control.key) ? 1 : 0);
          if (level.active.includes(control.key)) {
            assert.equal(await exact.inputValue(), await input.inputValue());
            assert.ok((await exact.getAttribute('aria-label')).includes(control.label));
          }
        }
        const feedback = lab.locator('.feedback');
        await lab.getByRole('button', {name: 'Check answer', exact: true}).click();
        assert.match(await feedback.textContent(), /Choose an explanation/);
        assert.notEqual(await feedback.getAttribute('data-success'), 'true');
        await lab.locator(`input[name="practice-answer"][value="${level.answer}"]`).check();
        await lab.getByRole('button', {name: 'Check answer', exact: true}).click();
        assert.match(await feedback.textContent(), /Adjust the experiment/);
        assert.notEqual(await feedback.getAttribute('data-success'), 'true');
        const before = await lab.locator('[data-practice-metric]').allTextContents();
        const sceneBefore = await lab.locator('.practice-scene svg').innerHTML();
        const solution = fixtures[lesson.id][index];
        // Use the exact fields for the hardest settings, and test synchronization both ways.
        if (index === 2) {
          for (const control of level.active) {
            await lab.locator(`[data-practice-value="${control}"]`).fill(String(solution[control]));
          }
        } else await setControls(page, solution, level.active);
        for (const control of level.active) {
          for (const attr of ['control', 'value']) {
            assert.equal(Number(await lab.locator(`[data-practice-${attr}="${control}"]`).inputValue()), solution[control]);
          }
        }
        const after = await lab.locator('[data-practice-metric]').allTextContents();
        assert.notDeepEqual(after, before, `${lesson.id} level ${index}: controls did not update metrics`);
        assert.notEqual(await lab.locator('.practice-scene svg').innerHTML(), sceneBefore, `${lesson.id}: teaching diagram did not update`);
        assert.equal(await lab.locator('.requirements [data-met="false"]').count(), 0);
        for (const [value, option] of level.options.entries()) {
          if (value === level.answer) continue;
          await lab.locator(`input[name="practice-answer"][value="${value}"]`).check();
          await lab.getByRole('button', {name: 'Check answer', exact: true}).click();
          assert.ok((await feedback.textContent()).includes(option.explanation));
          assert.notEqual(await feedback.getAttribute('data-success'), 'true');
        }
        await lab.locator(`input[name="practice-answer"][value="${level.answer}"]`).check();
        await lab.getByRole('button', {name: 'Check answer', exact: true}).click();
        assert.equal(await feedback.getAttribute('data-success'), 'true', `${lesson.id} level ${index + 1}`);
        assert.match(await feedback.textContent(), /Challenge complete/);
        const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
        assert.ok(saved.completed[lesson.id].includes(index));
        assert.equal(await lab.locator('progress').getAttribute('value'), String(index + 1));
        completed++;

        // A previously successful result must not label a changed answer as correct.
        await lab.locator(`input[name="practice-answer"][value="${(level.answer + 1) % 3}"]`).check();
        assert.notEqual(await feedback.getAttribute('data-success'), 'true', 'answer change left stale success state');
        assert.ok(await lab.getByRole('button', {name: 'Next challenge →', exact: true}).isHidden());
        await lab.getByRole('button', {name: 'Reset experiment', exact: true}).click();
        assert.equal(await lab.locator('input[name="practice-answer"]:checked').count(), 0);
        for (const [key, value] of Object.entries(initial(lesson.experiment, level))) {
          assert.equal(Number(await lab.locator(`[data-practice-control="${key}"]`).inputValue()), value);
        }
        assert.equal(await lab.locator('progress').getAttribute('value'), String(index + 1), 'reset should preserve earned progress');
      }
      await page.reload({waitUntil: 'load'});
      assert.ok(await lab.locator('input[name="practice-level"][value="2"]').isChecked());
      assert.equal(await lab.locator('progress').getAttribute('value'), '3');
      const desktop = await overflow(page);
      assert.ok(desktop.root <= desktop.width + 1, `${lesson.id}: desktop overflow ${JSON.stringify(desktop)}`);
      console.log(`PASS ${lesson.id}: three successful challenges, feedback, reset and persistence`);
    }
    assert.equal(completed, 36);
    await page.goto(new URL('topics.html', base).href);
    await page.goto(new URL('index.html', base).href);
    assert.match(await page.locator('[data-course-progress]').textContent(), /36 \/ 36/);
    assert.equal(await page.locator('[data-lesson-progress]').count(), 12);
    assert.match(await page.locator('[data-resume]').getAttribute('href'), /integration\.html#lesson-practice$/);
    console.log('PASS course overview: 36 completions, reading another lesson preserves resume');

    const recordingSlider = page.locator('#pose-time');
    await recordingSlider.waitFor({state: 'visible'});
    await recordingSlider.evaluate(node => { node.value = node.min; node.dispatchEvent(new Event('input', {bubbles: true})); });
    assert.equal(await page.locator('#pose-clock').textContent(), '10.0 s');
    assert.equal(await page.locator('#pose-x').textContent(), '5.54');
    assert.equal(await page.locator('#pose-y').textContent(), '5.54');
    const startPose = await page.locator('#turtle').getAttribute('transform');
    await recordingSlider.evaluate(node => { node.value = node.max; node.dispatchEvent(new Event('input', {bubbles: true})); });
    assert.equal(await page.locator('#pose-clock').textContent(), '34.0 s');
    assert.equal(await page.locator('#pose-x').textContent(), '2.00');
    assert.equal(await page.locator('#pose-y').textContent(), '2.10');
    assert.notEqual(await page.locator('#turtle').getAttribute('transform'), startPose);
    assert.equal((await page.locator('#travel').getAttribute('points')).split(' ').length, 241);
    await recordingSlider.focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('#pose-clock').textContent(), '33.9 s');
    assert.match(await recordingSlider.getAttribute('aria-valuetext'), /33\.9 seconds/);
    console.log('PASS homepage recorded-path scrubber endpoints, SVG updates and keyboard operation');

    // Exercise actual native keyboard input and the next-challenge button.
    await page.goto(new URL('environment.html', base).href);
    await page.locator('input[name="practice-level"][value="0"]').check();
    const keyboardRange = page.locator('[data-practice-control="listener"]');
    assert.equal(await page.locator('.practice-plot polyline').count(), 0);
    assert.equal(await page.locator('.practice-plot circle').count(), 102);
    await keyboardRange.focus();
    const oldValue = Number(await keyboardRange.inputValue());
    await page.keyboard.press('ArrowRight');
    assert.equal(Number(await keyboardRange.inputValue()), oldValue + 1);
    assert.equal((await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)).last.id, 'environment');
    assert.match(await keyboardRange.getAttribute('aria-valuetext'), /^1/);
    await setControls(page, fixtures.environment[0], ['listener']);
    await page.locator('input[name="practice-answer"][value="0"]').check();
    await page.getByRole('button', {name: 'Check answer', exact: true}).click();
    await page.getByRole('button', {name: 'Next challenge →', exact: true}).click();
    assert.ok(await page.locator('input[name="practice-level"][value="1"]').isChecked());
    assert.equal(await page.locator('.practice-stage h3').evaluate(node => node === document.activeElement), true);
    console.log('PASS keyboard range operation and next-challenge focus');

    await page.goto(new URL('odometry.html', base).href);
    await page.locator('input[name="practice-level"][value="1"]').check();
    await page.locator('.practice-sweep summary').click();
    const speed = page.locator('[data-practice-value="speed"]');
    const yaw = page.locator('[data-practice-value="yaw"]');
    await speed.fill('0.4');
    const arc = page.locator('.practice-scene polyline');
    const marker = page.locator('.practice-plot circle');
    const straight = await arc.getAttribute('points');
    const zero = await marker.getAttribute('cy');
    await yaw.fill('0.8');
    assert.notEqual(await arc.getAttribute('points'), straight);
    assert.notEqual(await marker.getAttribute('cy'), zero);
    assert.match(await page.locator('[data-practice-metric="left"]').innerText(), /3\.3/);
    assert.match(await page.locator('[data-practice-metric="right"]').innerText(), /6\.7/);
    await page.locator('input[name="practice-answer"][value="1"]').check();
    for (const wrong of ['0.85', '4', '']) {
      await yaw.fill(wrong);
      await page.getByRole('button', {name: 'Check answer', exact: true}).click();
      assert.match(await page.locator('.feedback').innerText(), /highlighted value/);
      assert.ok(await yaw.evaluate(node => document.activeElement === node && !node.validity.valid));
    }
    await setControls(page, {yaw: 0.8}, ['yaw']);
    assert.equal(await yaw.inputValue(), '0.8');
    await page.getByRole('button', {name: 'Check answer', exact: true}).click();
    assert.equal(await page.locator('.feedback').getAttribute('data-success'), 'true');
    await page.setViewportSize({width: 320, height: 844});
    for (const name of ['diagram', 'plot']) {
      await page.getByRole('button', {name: 'Enlarge ' + name}).click();
      const viewport = page.locator('.diagram-viewport.enlarged');
      assert.ok(await viewport.evaluate(node => node.scrollWidth > node.clientWidth && node.tabIndex === 0));
      const mobile = await overflow(page);
      assert.ok(mobile.root <= mobile.width + 1);
      await page.getByRole('button', {name: 'Fit ' + name}).click();
      assert.equal(await viewport.count(), 0);
    }
    console.log('PASS wheel and arc geometry, invalid number handling, mobile diagram and plot zoom');

    const overviewPages = ['../index.html', '../flow-matching.html', '../rl-vla/index.html', '../g1-sim/index.html', 'index.html'];
    for (const width of [320, 768, 1024]) {
      await page.setViewportSize({width, height: 844});
      for (const relative of overviewPages) {
        await page.goto(new URL(relative, base).href, {waitUntil: 'load'});
        const menu = page.locator('.guide-menu');
        assert.equal(await menu.locator('details').count(), 5, `${relative}: shared guide groups missing`);
        const headerBounds = await page.locator('.head-inner').evaluate(node => {
          const width = document.documentElement.clientWidth;
          const children = [...node.children].map(child => ({name: child.className, left: child.getBoundingClientRect().left, right: child.getBoundingClientRect().right}));
          return {width, children};
        });
        assert.ok(headerBounds.children.every(child => child.left >= -1 && child.right <= headerBounds.width + 1), `${relative}: header overflow at ${width}px: ${JSON.stringify(headerBounds)}`);
        for (let index = 0; index < 5; index++) {
          const detail = menu.locator('details').nth(index);
          const summary = detail.locator('summary');
          await summary.focus();
          await page.keyboard.press('Enter');
          assert.equal(await detail.getAttribute('open'), '', `${relative}: menu cannot open with keyboard`);
          const panel = detail.locator('.guide-panel');
          const bounds = await panel.boundingBox();
          assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1, `${relative}: dropdown clips at ${width}px`);
          await page.keyboard.press('Escape');
          assert.equal(await detail.getAttribute('open'), null, `${relative}: Escape did not close dropdown`);
          assert.ok(await summary.evaluate(node => node === document.activeElement));
        }
      }
      console.log(`PASS five guide menus at ${width}px: header fit, dropdown bounds and keyboard dismissal`);
    }

    // Follow public navigation in both directions, not only the underlying hrefs.
    await page.goto(new URL('../index.html', base).href);
    await page.locator('.guide-menu summary').filter({hasText: /ROS/}).click();
    const rosLink = await page.locator('.guide-menu a').evaluateAll((links, base) => links.findIndex(link => link.href === base || link.href === new URL('index.html', base).href), base);
    assert.ok(rosLink >= 0, 'existing guide has no ROS home link');
    await page.locator('.guide-menu a').nth(rosLink).click();
    assert.ok(page.url() === base || page.url() === new URL('index.html', base).href);
    await page.locator('.portfolio-link').click();
    const portfolioURL = new URL('../../', base);
    assert.ok(page.url() === portfolioURL.href || page.url() === new URL('index.html', portfolioURL).href);
    const portfolioLink = await page.locator('a').evaluateAll((links, base) => links.findIndex(link => link.href === base || link.href === new URL('index.html', base).href), base);
    assert.ok(portfolioLink >= 0, 'portfolio has no ROS home link');
    await page.locator('a').nth(portfolioLink).click();
    assert.ok(page.url() === base || page.url() === new URL('index.html', base).href);
    await page.locator('.guide-menu summary').filter({hasText: /^Flow Matching$/}).click();
    const flowURL = new URL('../flow-matching.html', base).href;
    const flowLink = await page.locator('.guide-menu a').evaluateAll((links, target) => links.findIndex(link => link.href === target), flowURL);
    assert.ok(flowLink >= 0, 'ROS menu cannot return to Flow Matching');
    await page.locator('.guide-menu a').nth(flowLink).click();
    assert.equal(page.url(), flowURL);
    await page.goBack({waitUntil: 'load'});
    const download = page.locator('a[href="./ros-course.zip"], a[href="ros-course.zip"]');
    assert.ok(await download.count() >= 1, 'public course download missing');
    const zipResponse = await context.request.get(new URL('ros-course.zip', base).href);
    assert.equal(zipResponse.status(), 200);
    assert.equal((await zipResponse.body()).readUInt32LE(0), 0x04034b50);
    console.log('PASS guide/ROS/portfolio navigation in both directions and course ZIP');

    for (const width of [390, 320]) {
      await page.setViewportSize({width, height: 844});
      for (const filename of ['index', ...lessons.map(lesson => lesson.id)]) {
        await page.goto(new URL(`${filename}.html`, base).href);
        const layout = await overflow(page);
        assert.ok(layout.root <= layout.width + 1, `${filename}: overflow at ${width}px: ${JSON.stringify(layout)}`);
        if (filename !== 'index') {
          assert.ok(await page.locator('#lesson-practice [data-practice-control]').first().isVisible());
          assert.ok(await page.getByRole('button', {name: 'Check answer', exact: true}).isVisible());
        }
      }
      console.log(`PASS all 13 pages at ${width}px without horizontal overflow`);
    }

    const watcher = await context.newPage();
    await watcher.goto(new URL('index.html', base).href);
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify({completed: {environment: [0]}, last: {id: 'environment', level: 0}})), key);
    await watcher.waitForFunction(() => document.querySelector('[data-course-progress]').textContent.startsWith('1 / 36'));
    assert.match(await watcher.locator('[data-resume]').getAttribute('href'), /environment\.html#lesson-practice$/);
    // The same refresh path is used when a page returns from the back-forward cache.
    await watcher.evaluate(key => {
      localStorage.setItem(key, JSON.stringify({completed: {topics: [0, 1]}, last: {id: 'topics', level: 1}}));
      dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));
    }, key);
    assert.match(await watcher.locator('[data-course-progress]').textContent(), /^2 \/ 36/);
    await watcher.close();
    console.log('PASS progress refresh across tabs and restored-page events');

    const noJS = await testContext({javaScriptEnabled: false, viewport: {width: 390, height: 844}});
    observeContext(noJS);
    const readable = await noJS.newPage();
    await readable.goto(new URL('index.html', base).href);
    assert.ok(await readable.locator('#turtle').isVisible());
    assert.ok(await readable.locator('#scrub').isHidden());
    assert.match(await readable.locator('#pose-note').textContent(), /recording/i);
    for (const lesson of lessons) {
      await readable.goto(new URL(`${lesson.id}.html`, base).href);
      assert.equal(await readable.locator('h1').textContent(), lesson.title);
      assert.ok(await readable.locator('#concept').isVisible());
      assert.ok(await readable.locator('#workspace pre').count() >= 2);
      assert.match(await readable.locator('#lesson-practice').textContent(), /Enable JavaScript/);
      assert.equal(await readable.locator('#lesson-practice ol > li').count(), 3);
    }
    await noJS.close();
    console.log('PASS no-JavaScript narrative, commands and challenge fallback');

    const blocked = await testContext();
    observeContext(blocked);
    await blocked.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('Blocked for test', 'SecurityError'); }});
    });
    const offlineProgress = await blocked.newPage();
    await offlineProgress.goto(new URL('environment.html', base).href);
    await setControls(offlineProgress, fixtures.environment[0], ['listener']);
    await offlineProgress.locator('input[name="practice-answer"][value="0"]').check();
    await offlineProgress.getByRole('button', {name: 'Check answer', exact: true}).click();
    assert.equal(await offlineProgress.locator('.feedback').getAttribute('data-success'), 'true');
    assert.match(await offlineProgress.locator('.practice-footer').textContent(), /storage is unavailable/i);
    await offlineProgress.reload();
    assert.equal(await offlineProgress.locator('#lesson-practice progress').getAttribute('value'), '0');
    await blocked.close();
    console.log('PASS blocked storage: interactive works with honest visit-only progress');

    const corrupt = await testContext();
    observeContext(corrupt);
    const repair = await corrupt.newPage();
    await repair.goto(new URL('index.html', base).href);
    await repair.evaluate(key => localStorage.setItem(key, '{not valid json'), key);
    await repair.goto(new URL('environment.html', base).href);
    assert.equal(await repair.locator('#lesson-practice progress').getAttribute('value'), '0');
    assert.match(await repair.locator('.practice-footer').textContent(), /Progress is saved/);
    await repair.locator('[data-practice-value="listener"]').fill('42');
    const repaired = await repair.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    assert.equal(repaired.last.id, 'environment');
    await repair.evaluate(key => localStorage.setItem(key, JSON.stringify({completed: {environment: [0, 0, 2, -1, 9, '1'], unknown: [1]}, last: {id: 'unknown', level: 999}})), key);
    await repair.reload();
    assert.equal(await repair.locator('#lesson-practice progress').getAttribute('value'), '2');
    assert.ok(await repair.locator('input[name="practice-level"][value="0"]').isChecked());
    await corrupt.close();
    console.log('PASS corrupt and malformed saved progress is repaired and constrained');

    assert.deepEqual(failedResponses, [], 'local asset responses failed');
    assert.deepEqual(errors, [], 'browser JavaScript errors');
    await context.close();
    console.log('PASS browser verification: 36 challenges, all lesson pages, responsive layouts and storage fallbacks');
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
