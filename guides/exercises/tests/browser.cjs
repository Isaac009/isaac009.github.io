// UI regression checks for the four field-guide exercise collections.
// node guides/exercises/tests/browser.cjs [diffusion flow rl g1]
// Also accepts --course=g1 or EXERCISE_COURSES=g1,rl.
// EXERCISE_UI_ONLY=1 skips the exhaustive challenge submissions when debugging other UI checks.
// Install Playwright and its Chromium, or set PLAYWRIGHT_PATH and CHROME_PATH.
// HTML is generated in memory and served on a temporary loopback port. No files are rebuilt.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {pages, load, generate} = require('../build.cjs');
const siteRoot = path.resolve(__dirname, '../../..');
const allCourses = ['diffusion', 'flow', 'rl', 'g1'];
const names = ['Beginner', 'Intermediate', 'Advanced'];
const storageKey = id => 'field-exercises-v1:' + id;

function selectedCourses() {
  const args = process.argv.slice(2);
  const requested = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--course') requested.push(args[++i] || '');
    else requested.push(args[i].replace(/^--course=/, ''));
  }
  const selected = [...new Set((requested.length ? requested.join(',') : process.env.EXERCISE_COURSES || allCourses.join(',')).split(',').filter(Boolean))];
  assert.ok(selected.length, 'Choose at least one course.');
  for (const course of selected) assert.ok(allCourses.includes(course), `Unknown course ${course}. Choose ${allCourses.join(', ')}.`);
  return selected;
}

const courses = selectedCourses();
const catalogs = new Map(courses.map(course => [course, load(course)]));
const selectedPages = pages.filter(page => courses.includes(page.course));
const fixtures = Object.assign({}, ...courses.map(course => JSON.parse(fs.readFileSync(path.join(__dirname, course + '.json'), 'utf8'))));
const generated = new Map(selectedPages.map(page => ['/guides/' + page.file + '.html', generate(page, catalogs.get(page.course)).html]));
for (const page of selectedPages) for (const id of page.ids) assert.equal(fixtures[id]?.length, 3, `${id}: three fixture solutions required`);
let chromium;
try { ({chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright')); }
catch (error) { throw new Error('Install Playwright and Chromium, or set PLAYWRIGHT_PATH and CHROME_PATH to existing installations.', {cause: error}); }

async function serve() {
  const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.woff2':'font/woff2', '.wasm':'application/wasm', '.mp4':'video/mp4'};
  const server = http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400).end(); return; }
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = path.resolve(siteRoot, '.' + pathname);
    if (!file.startsWith(siteRoot + path.sep)) { res.writeHead(403).end(); return; }
    if (generated.has(pathname)) {
      res.writeHead(200, {'Content-Type': types['.html'], 'Cache-Control':'no-store'}).end(generated.get(pathname));
      return;
    }
    try {
      if (!fs.statSync(file).isFile()) throw new Error('Not a file');
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store'});
      const stream = fs.createReadStream(file);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } catch { res.writeHead(404).end('Not found'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return {server, origin:`http://127.0.0.1:${server.address().port}`};
}

const labFor = (page, id) => page.locator(`[data-exercise="${id}"]`);
async function openLab(lab) {
  await lab.locator('.fx-level').first().waitFor({state:'attached'});
  if (!(await lab.evaluate(node => node.open))) await lab.locator(':scope > summary').click();
  await lab.locator('.fx-task').waitFor({state:'visible'});
}
async function setValues(lab, item, levelIndex, values) {
  for (const index of item.levels[levelIndex].active) {
    await lab.locator(`input[type="range"][id="${item.id}-input-${index}"]`).evaluate((node, value) => {
      node.value = String(value);
      node.dispatchEvent(new Event('input', {bubbles:true}));
    }, values[index]);
  }
}
async function choose(lab, item, answer) {
  await lab.locator(`input[name="answer-${item.id}"][value="${answer}"]`).check();
}
async function solve(lab, item, index) {
  await setValues(lab, item, index, fixtures[item.id][index]);
  await choose(lab, item, item.levels[index].answer);
  await lab.locator('.fx-check').click();
  assert.match(await lab.locator('.fx-feedback').textContent(), new RegExp(`^${names[index]} complete\\.`), `${item.id}: level ${index + 1} did not complete`);
}
async function layout(page, scope = 'body') {
  return page.evaluate(selector => {
    const width = document.documentElement.clientWidth;
    const descendants=[...document.querySelectorAll(selector)].flatMap(root=>[...root.querySelectorAll('*')]);
    const offenders = descendants.filter(node => {
      if (node.closest('svg, pre')) return false;
      const box = node.getBoundingClientRect();
      return box.width > 0 && (box.left < -1 || box.right > width + 1);
    }).slice(0, 8).map(node => `${node.tagName}.${node.className}`);
    return {width, scrollWidth:document.documentElement.scrollWidth, offenders};
  }, scope);
}
async function assertFits(page, label, scope = '.fx-index, .fx') {
  const info = await layout(page, scope);
  assert.ok(info.scrollWidth <= info.width + 1, `${label}: document overflows ${JSON.stringify(info)}`);
  assert.deepEqual(info.offenders, [], `${label}: exercise content escapes viewport ${JSON.stringify(info)}`);
}

(async () => {
  let server, browser;
  const errors = [], failedAssets = [];
  const running = new Set();
  try {
    const hosted = await serve(); server = hosted.server;
    const {origin} = hosted;
    const urlFor = descriptor => `${origin}/guides/${descriptor.file}.html`;
    browser = await chromium.launch({headless:true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {}), args:['--disable-dev-shm-usage']});
    async function context(options = {}) {
      const ctx = await browser.newContext({viewport:{width:1440,height:1000}, ...options});
      ctx.setDefaultTimeout(15000);
      running.add(ctx);
      ctx.on('page', tab => {
        tab.on('pageerror', error => errors.push(`${tab.url()}: ${error.message}`));
        tab.on('console', message => { if (message.type() === 'error') errors.push(`${tab.url()}: ${message.text()}`); });
        tab.on('response', response => { if (response.url().startsWith(origin) && response.status() >= 400) failedAssets.push(`${response.status()} ${response.url()}`); });
      });
      return ctx;
    }
    async function closeContext(ctx) { running.delete(ctx); await ctx.close(); }
    const ctx = await context();
    const tab = await ctx.newPage();
    let completed = 0;
    const expected = [...catalogs.values()].reduce((sum, items) => sum + items.size*3,0);

    if (!process.env.EXERCISE_UI_ONLY) {
    for (const descriptor of selectedPages) {
      await tab.goto(urlFor(descriptor), {waitUntil:'load'});
      assert.equal(await tab.locator('[data-exercise]').count(), descriptor.ids.length, `${descriptor.file}: wrong exercise count`);
      assert.equal(await tab.locator('.fx-list [data-jump]').count(), catalogs.get(descriptor.course).size);
      for (const id of descriptor.ids) {
        const item = catalogs.get(descriptor.course).get(id), lab = labFor(tab,id);
        await openLab(lab);
        assert.equal(await lab.locator('.fx-level').count(), 3);
        assert.match(await lab.locator('.fx-name').textContent(), new RegExp(item.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        for (const [index, level] of item.levels.entries()) {
          await lab.locator('.fx-level').nth(index).click();
          assert.equal(await lab.locator('.fx-level[aria-pressed="true"]').count(), 1);
          assert.equal(await lab.locator('.fx-instruction').textContent(), level.task);
          assert.equal(await lab.locator('.fx-plot svg[role="img"] title').count(), 1);
          const controls = lab.locator('.fx-control');
          for (let k = 0; k < item.controls.length; k++) {
            const numeric = controls.nth(k).locator('input[type="number"]');
            assert.equal(await numeric.isEnabled(), level.active.includes(k));
            assert.equal(Number(await numeric.inputValue()), level.start[k]);
            assert.ok(await numeric.getAttribute('aria-label'));
            assert.equal(await controls.nth(k).locator('input[type="range"]').count(), level.active.includes(k) ? 1 : 0);
          }
          const feedback = lab.locator('.fx-feedback');
          await lab.locator('.fx-check').click();
          assert.match(await feedback.textContent(), /Use the hint if you get stuck/, `${id}: unsolved target accepted`);
          await choose(lab,item,level.answer);
          await lab.locator('.fx-check').click();
          assert.match(await feedback.textContent(), /Use the hint if you get stuck/, `${id}: correct quiz bypassed the experiment`);
          await lab.locator('.fx-reset').click();
          // A fixture may change only a non-plotted metric. Probe the plotted x input directly.
          const plotIndex=level.active[0], [,plotMin,,plotStep]=item.controls[plotIndex];
          const probe=level.start.slice();
          probe[plotIndex]=Math.abs(probe[plotIndex]-plotMin)>1e-8 ? plotMin : plotMin+plotStep;
          const chartBefore = await lab.locator('.fx-plot svg').innerHTML();
          await setValues(lab,item,index,probe);
          assert.notEqual(await lab.locator('.fx-plot svg').innerHTML(),chartBefore,`${id}: plot did not react to its x input`);
          await lab.locator('.fx-reset').click();
          const before = await lab.locator('.fx-value').allTextContents();
          await setValues(lab,item,index,fixtures[id][index]);
          assert.notDeepEqual(await lab.locator('.fx-value').allTextContents(), before, `${id}: metrics did not react`);
          assert.equal(await lab.locator('.fx-reading.fx-met').count(), level.goals.length);
          await lab.locator('.fx-check').click();
          assert.match(await feedback.textContent(), /Choose an explanation/, `${id}: missing answer accepted`);
          await choose(lab,item,(level.answer+1)%level.choices.length);
          await lab.locator('.fx-check').click();
          assert.match(await feedback.textContent(), /Reconsider your answer/, `${id}: wrong explanation accepted`);
          await choose(lab,item,level.answer);
          await lab.locator('.fx-check').click();
          assert.match(await feedback.textContent(), new RegExp(`^${names[index]} complete\\.`));
          const saved = await tab.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey(id));
          assert.ok(saved.done.includes(index));
          assert.equal(saved.level,index);
          assert.match(await lab.locator('.fx-count').textContent(), new RegExp(`^${index+1} / 3 complete$`));
          completed++;

          // Changed answers must clear the current feedback without erasing prior achievement.
          await choose(lab,item,(level.answer+1)%level.choices.length);
          assert.equal(await feedback.textContent(),'');
          assert.ok(await lab.locator('.fx-advance').isHidden());
          await solve(lab,item,index);
          if (index < 2) {
            await lab.locator('.fx-advance').click();
            assert.equal(await lab.locator('.fx-level').nth(index+1).getAttribute('aria-pressed'),'true');
            assert.ok(await lab.locator('.fx-level').nth(index+1).evaluate(node => node === document.activeElement));
            await lab.locator('.fx-level').nth(index).click();
          } else {
            assert.ok(await lab.locator('.fx-advance').isHidden());
            assert.ok((await lab.locator('.fx-next').getAttribute('class')).includes('fx-ready'));
          }
          await lab.locator('.fx-reset').click();
          assert.equal(await lab.locator('.fx-question input:checked').count(),0);
          for (let k=0;k<item.controls.length;k++) assert.equal(Number(await lab.locator('.fx-control').nth(k).locator('input[type="number"]').inputValue()),level.start[k]);
          assert.equal(await feedback.textContent(),'');
          assert.ok(await lab.locator('input[type="range"]').first().evaluate(node => node === document.activeElement));
          assert.match(await lab.locator('.fx-count').textContent(),new RegExp(`^${index+1} / 3 complete$`));
        }
      }
      await tab.reload({waitUntil:'load'});
      for(const id of descriptor.ids) {
        const lab=labFor(tab,id);
        await openLab(lab);
        assert.equal(await lab.locator('.fx-level').nth(2).getAttribute('aria-pressed'),'true');
        assert.equal(await lab.locator('.fx-count').textContent(),'3 / 3 complete');
      }
      await assertFits(tab,descriptor.file+' desktop');
      console.log(`PASS ${descriptor.file}: ${descriptor.ids.length*3} challenges, feedback, next, reset and persistence`);
    }
    assert.equal(completed,expected);
    for(const course of courses) {
      const first=selectedPages.find(page => page.course===course);
      await tab.goto(urlFor(first));
      const total=catalogs.get(course).size*3;
      assert.equal(await tab.locator('.fx-total').textContent(),`${total} / ${total} challenges complete`);
      assert.equal(await tab.locator('.fx-list [data-score]').filter({hasText:'✓ 3/3'}).count(),catalogs.get(course).size);
    }
    console.log(`PASS all ${expected} challenge completions and course-wide menu scores`);
    } else console.log('UI-only mode: exhaustive challenge submissions skipped');

    // Native keyboard controls and exact-number input must use the same calculation path.
    const firstPage=selectedPages[0], firstItem=catalogs.get(firstPage.course).get(firstPage.ids[0]);
    await tab.goto(urlFor(firstPage));
    let lab=labFor(tab,firstItem.id);
    await openLab(lab); await lab.locator('.fx-level').first().click(); await lab.locator('.fx-reset').click();
    const activeIndex=firstItem.levels[0].active[0], [,min,max,step]=firstItem.controls[activeIndex];
    const slider=lab.locator(`input[type="range"][id="${firstItem.id}-input-${activeIndex}"]`);
    await slider.focus(); await tab.keyboard.press('Home'); await tab.keyboard.press('ArrowRight');
    assert.ok(Math.abs(Number(await slider.inputValue())-(min+step))<1e-8);
    const numeric=lab.locator('.fx-control').nth(activeIndex).locator('input[type="number"]');
    await numeric.fill(String(max+step)); await numeric.press('Tab');
    assert.equal(Number(await slider.inputValue()),max,'exact input did not clamp to slider range');
    await numeric.fill(''); await numeric.press('Tab');
    assert.equal(Number(await slider.inputValue()),max,'blank input did not retain the current value');
    await lab.locator('.fx-reset').click();
    console.log('PASS native range keyboard input, exact-value clamping and empty input recovery');

    // Exercise-index navigation must reveal the target, including repeated same-hash links.
    for(const course of courses) {
      const coursePages=selectedPages.filter(page => page.course===course), source=coursePages[0];
      await tab.goto(urlFor(source));
      const id=source.ids.at(-1), target=labFor(tab,id);
      if(await target.evaluate(node=>node.open))await target.locator(':scope > summary').click();
      const menu=tab.locator('.fx-list');
      await menu.locator(':scope > summary').focus(); await tab.keyboard.press('Enter');
      assert.ok(await menu.evaluate(node=>node.open));
      await tab.keyboard.press('Escape'); assert.ok(!(await menu.evaluate(node=>node.open)));
      assert.ok(await menu.locator(':scope > summary').evaluate(node=>node===document.activeElement));
      for(let repeat=0;repeat<2;repeat++) {
        await menu.locator(':scope > summary').click();
        await menu.locator(`[data-jump="${id}"]`).click();
        await tab.waitForFunction(expected=>location.hash===expected,'#practice-'+id);
        assert.ok(await target.evaluate(node=>node.open));
        assert.ok(!(await menu.evaluate(node=>node.open)));
        assert.ok(await target.locator(':scope > summary').evaluate(node=>node===document.activeElement),`${id}: same-page jump ${repeat+1} lost target-summary focus`);
        await target.locator(':scope > summary').click();
      }
      const other=coursePages.find(page=>page.file!==source.file);
      if(other) {
        const otherId=other.ids[0];
        await menu.locator(':scope > summary').click();
        await menu.locator(`[data-jump="${otherId}"]`).click();
        await tab.waitForURL(urlFor(other)+'#practice-'+otherId);
        assert.ok(await labFor(tab,otherId).evaluate(node=>node.open));
        assert.ok(await labFor(tab,otherId).locator(':scope > summary').evaluate(node=>node===document.activeElement),`${otherId}: cross-page jump lost target-summary focus`);
      }
      console.log(`PASS ${course} exercise menu: keyboard dismissal, same-page${other?', cross-page':''} jumps and target focus`);
    }

    for(const width of [320,390]) {
      await tab.setViewportSize({width,height:844});
      for(const descriptor of selectedPages) {
        await tab.goto(urlFor(descriptor),{waitUntil:'load'});
        for(const id of descriptor.ids) {
          const box=labFor(tab,id);
          await openLab(box);
          for(let i=0;i<3;i++) {
            await box.locator('.fx-level').nth(i).click();
            await box.locator('.fx-hint').evaluate(node=>node.open=true);
            await box.locator('.fx-method').evaluate(node=>node.open=true);
            await assertFits(tab,`${descriptor.file} ${id} level ${i+1} at ${width}px`);
          }
        }
        const menu=tab.locator('.fx-list');
        await menu.locator(':scope > summary').click();
        const bounds=await menu.locator('ol').boundingBox();
        assert.ok(bounds && bounds.x>=-1 && bounds.x+bounds.width<=width+1,`${descriptor.file}: exercise menu clips at ${width}px`);
        await menu.locator(':scope > summary').focus(); await tab.keyboard.press('Escape');
        assert.ok(!(await menu.evaluate(node=>node.open)));
      }
      console.log(`PASS ${selectedPages.length} pages at ${width}px with all exercise levels, hints, methods and menus opened`);
    }

    // Existing guide navigation remains keyboard-operable alongside the new exercise menu.
    for(const descriptor of courses.map(course=>selectedPages.find(page=>page.course===course))) {
      await tab.goto(urlFor(descriptor));
      const nav=tab.locator('.guide-menu');
      for(let index=0;index<await nav.locator('details').count();index++) {
        const detail=nav.locator('details').nth(index), summary=detail.locator(':scope > summary');
        await summary.focus(); await tab.keyboard.press('Enter');
        assert.ok(await detail.evaluate(node=>node.open));
        const bounds=await detail.locator('.guide-panel').boundingBox();
        assert.ok(bounds && bounds.x>=-1 && bounds.x+bounds.width<=391,`${descriptor.file}: existing guide dropdown clips`);
        await tab.keyboard.press('Escape'); assert.ok(!(await detail.evaluate(node=>node.open)));
        assert.ok(await summary.evaluate(node=>node===document.activeElement));
      }
      const links=await nav.locator('a').evaluateAll(nodes=>nodes.map((node,index)=>({index,href:node.href})));
      const same=links.find(link=>new URL(link.href).pathname===new URL(urlFor(descriptor)).pathname && new URL(link.href).hash && new URL(link.href).hash!=='#top');
      const cross=links.find(link=>link.href.startsWith(origin+'/guides/') && generated.has(new URL(link.href).pathname) && new URL(link.href).pathname!==new URL(urlFor(descriptor)).pathname);
      for(const chosen of [same,cross].filter(Boolean)) {
        await tab.goto(urlFor(descriptor));
        const link=tab.locator('.guide-menu a').nth(chosen.index);
        await link.locator('xpath=ancestor::details').locator(':scope > summary').click();
        await link.click(); await tab.waitForURL(chosen.href);
        assert.ok(!(await tab.locator('.guide-menu details[open]').count()));
      }
    }
    console.log('PASS existing guide menus, keyboard dismissal and local guide navigation');

    // Browser storage may be unavailable or contain data from an invalid older state.
    for(const failure of ['read','write']) {
      const blocked=await context();
      await blocked.addInitScript(mode=>{
        if(mode==='read')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked for test','SecurityError');}});
        else Storage.prototype.setItem=function(){throw new DOMException('Full for test','QuotaExceededError');};
      },failure);
      const page=await blocked.newPage(); await page.goto(urlFor(firstPage));
      const box=labFor(page,firstItem.id); await openLab(box); await box.locator('.fx-level').first().click();
      await solve(box,firstItem,0);
      assert.equal(await box.locator('.fx-count').textContent(),'1 / 3 complete');
      assert.match(await box.locator('.fx-note').textContent(),/Storage unavailable/);
      await page.reload(); await openLab(box);
      assert.equal(await box.locator('.fx-count').textContent(),'0 / 3 complete');
      await closeContext(blocked);
    }
    const corrupt=await context(), repair=await corrupt.newPage();
    await repair.goto(urlFor(firstPage));
    await repair.evaluate(key=>localStorage.setItem(key,'{broken json'),storageKey(firstItem.id));
    await repair.reload(); lab=labFor(repair,firstItem.id); await openLab(lab);
    assert.equal(await lab.locator('.fx-count').textContent(),'0 / 3 complete');
    assert.equal(await lab.locator('.fx-level').first().getAttribute('aria-pressed'),'true');
    assert.match(await lab.locator('.fx-note').textContent(),/saved in this browser/);
    await solve(lab,firstItem,0);
    assert.deepEqual(await repair.evaluate(key=>JSON.parse(localStorage.getItem(key)).done,storageKey(firstItem.id)),[0]);
    await repair.evaluate(key=>localStorage.setItem(key,JSON.stringify({level:99,done:[0,0,2,-1,99,'1']})),storageKey(firstItem.id));
    await repair.reload(); await openLab(lab);
    assert.equal(await lab.locator('.fx-count').textContent(),'2 / 3 complete');
    assert.equal(await lab.locator('.fx-level').first().getAttribute('aria-pressed'),'true');
    await closeContext(corrupt);
    console.log('PASS denied reads, failed writes, malformed JSON and invalid saved levels');

    await tab.goto(urlFor(firstPage));
    const watcher=await ctx.newPage(); await watcher.goto(urlFor(firstPage));
    await tab.evaluate(key=>localStorage.setItem(key,JSON.stringify({level:0,done:[0]})),storageKey(firstItem.id));
    await watcher.waitForFunction(id=>document.querySelector(`[data-exercise="${id}"] .fx-count`).textContent==='1 / 3 complete',firstItem.id);
    await watcher.evaluate(key=>{
      localStorage.setItem(key,JSON.stringify({level:1,done:[0,1]}));
      dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    },storageKey(firstItem.id));
    assert.equal(await labFor(watcher,firstItem.id).locator('.fx-count').textContent(),'2 / 3 complete');
    await watcher.close();
    console.log('PASS cross-tab storage and restored-page progress refresh');

    const noJS=await context({javaScriptEnabled:false,viewport:{width:390,height:844}}), readable=await noJS.newPage();
    for(const descriptor of selectedPages) {
      await readable.goto(urlFor(descriptor),{waitUntil:'load'});
      for(const id of descriptor.ids) {
        const box=labFor(readable,id);
        if(!(await box.evaluate(node=>node.open)))await box.locator(':scope > summary').click();
        assert.match(await box.locator('.fx-stage').textContent(),/Enable JavaScript/);
        assert.equal(await box.locator('.fx-stage ol > li').count(),3);
        assert.equal(await box.locator('.fx-level').count(),0);
        await box.locator('.fx-method > summary').click();
        assert.ok(await box.locator('.fx-method p').isVisible());
      }
      await assertFits(readable,descriptor.file+' without JavaScript');
    }
    await closeContext(noJS);
    console.log('PASS all static exercise tasks and model explanations without JavaScript');

    assert.deepEqual(failedAssets,[],'Local assets returned errors');
    assert.deepEqual(errors,[],'Browser JavaScript or console errors');
    console.log(`PASS field-guide browser suite: ${courses.join(', ')}, ${selectedPages.length} pages, ${process.env.EXERCISE_UI_ONLY ? 'UI-only checks' : expected+' challenges'}`);
  } finally {
    for(const ctx of running)await ctx.close().catch(()=>{});
    if(browser)await browser.close();
    if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.();});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
