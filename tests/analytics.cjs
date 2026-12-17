// Offline analytics integration test. All site assets are served from this checkout.
// Set UMAMI_TRACKER_PATH to a local copy of Umami Cloud's tracker to test the real SDK.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {pages, load} = require('../guides/exercises/build.cjs');
const root = path.resolve(__dirname, '..');
const origin = 'https://isaac009.github.io';
const fakeID = '11111111-1111-4111-8111-111111111111';
const sdk = process.env.UMAMI_TRACKER_PATH ? fs.readFileSync(process.env.UMAMI_TRACKER_PATH, 'utf8') :
  "const config = document.currentScript.dataset;" +
  "window.umami = {track(name, data) {" +
  "const payload = umamiConfig.beforeSend('event', {website:config.websiteId,tag:config.tag,name,data});" +
  "if(payload) return fetch('https://gateway.umami.is/api/send',{body:JSON.stringify({type:'event',payload})}); }};";
const script = fs.readFileSync(path.join(root, 'assets/analytics.js'), 'utf8');
const configured = script.replace(/const websiteId = '[^']*';/, "const websiteId = '" + fakeID + "';");
assert.ok(configured.includes(fakeID));

const catalog = new Map();
const checks = [
  {file:'index', guide:'portfolio'}, {file:'cv', guide:'portfolio'},
  {file:'guides/ros/index', guide:'ros'}
];
for (const course of ['diffusion', 'flow', 'rl', 'g1']) {
  const items = load(course);
  const solutions = require('../guides/exercises/tests/' + course + '.json');
  for (const [id, item] of items) catalog.set(id, item.levels.map((level, i) =>
    ({answer:level.answer, values:solutions[id][i]})));
}
for (const page of pages) checks.push({file:'guides/' + page.file, guide:page.course, ids:page.ids});
for (const group of ['beginner','intermediate','advanced']) {
  require('../guides/ros/lessons/' + group + '.js');
  const solutions = require('../guides/ros/tests/' + group + '-fixtures.json');
  for (const [id, values] of Object.entries(solutions)) {
    const {experiment} = globalThis.ROS_GUIDE_LESSONS.find(item => item.id === id);
    catalog.set(id, experiment.levels.map((level,i) => ({answer:level.answer, values:values[i]})));
    checks.push({file:'guides/ros/' + id, guide:'ros', ids:[id]});
  }
}

async function run() {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH});
  try {
    const errors = [];
    let trackerLoads = 0, block = false, configuredSite = true;
    const ctx = await browser.newContext({serviceWorkers:'block'});
    await ctx.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.href === 'https://cloud.umami.is/script.js') {
        trackerLoads++;
        return block ? route.abort() : route.fulfill({contentType:'text/javascript', body:sdk});
      }
      if (![origin,'http://localhost'].includes(url.origin)) return route.abort();
      if (url.pathname === '/assets/analytics.js') return route.fulfill({
        contentType:'text/javascript', body:configuredSite ? configured : configured.replace(fakeID,'')
      });
      const file = path.resolve(root, '.' + url.pathname);
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({path:file});
    });
    await ctx.addInitScript(() => {
      window.sent = [];
      const request = window.fetch;
      window.fetch = (url, options) => {
        if (url === 'https://gateway.umami.is/api/send') {
          window.sent.push(JSON.parse(options.body));
          return Promise.resolve(new Response('{}'));
        }
        return request(url, options);
      };
      // Prevent test clicks from opening the mail client, downloading files or printing.
      document.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); });
      window.print = () => {};
      Object.defineProperty(navigator, 'clipboard', {value:{writeText:async () => {}}});
    });
    const page = await ctx.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(8000);
    let count = 0;
    for (const {file, guide, ids = []} of checks) {
      const url = origin + '/' + file + '.html';
      await page.goto(url + '?private=never-send#secret-fragment', {referer:'https://other.example/private?q=never-send'});
      await page.waitForFunction(() => window.sent.length > 0);
      const payloads = await page.evaluate(async ({file, guide, exercises}) => {
        const click = selector => document.querySelector(selector).click();
        if (file === 'index') {
          for (const selector of ['[data-filter="rl"]','button[data-lens="adapt"]','#copy-email',
            'a[href^="mailto:"]','a[href="cv.html"]','.paper-link','a[href="guides/ros/"]']) click(selector);
        }
        if (file === 'cv') click('#print-cv');
        if (file === 'guides/ros/index') {
          click('[data-copy]');
          click('a[download]');
          const slider = document.getElementById('pose-time');
          for (let i = 0; i < 20; i++) slider.dispatchEvent(new Event('input', {bubbles:true}));
        }
        const ros = guide === 'ros';
        for (const [id, levels] of exercises) {
          const box = document.querySelector(ros ? '[data-lesson-practice]' : '[data-exercise="' + id + '"]');
          const select = s => box.querySelector(s);
          if (!ros) box.open = true;
          for (const [n, level] of levels.entries()) {
            box.querySelectorAll(ros ? '[name="practice-level"]' : '.fx-level')[n].click();
            const submit = select(ros ? 'button[type=submit]' : '.fx-check');
            const answers = box.querySelectorAll(ros ? '[name="practice-answer"]' : '.fx-option input');
            submit.click();
            for (const input of box.querySelectorAll('input[type=range]:enabled')) {
              const key = ros ? input.dataset.practiceControl : input.id.split('-').pop();
              input.value = level.values[key];
              for (let i = 0; i < 3; i++) input.dispatchEvent(new Event('input',{bubbles:true}));
            }
            const exact = select('input[type=number]:enabled');
            exact.dispatchEvent(new Event(ros ? 'input' : 'change', {bubbles:true}));
            answers[(level.answer+1)%3].click();
            submit.click();
            answers[level.answer].click();
            submit.click();
            submit.click();
            const hint = select(ros ? '.practice-stage > details' : '.fx-hint');
            const opened = new Promise(resolve => hint.addEventListener('toggle',resolve,{once:true}));
            hint.open = true;
            await opened;
            select(ros ? '.actions button[type=button]' : '.fx-reset').click();
          }
        }
        history.replaceState(null,'','#another-fragment');
        return window.sent;
      }, {file, guide, exercises:ids.map(id => [id, catalog.get(id)])});
      const events = payloads.map(({type,payload}) => {
        assert.equal(type,'event');
        assert.equal(payload.website, fakeID);
        assert.equal(payload.tag, guide);
        assert.equal(payload.url, new URL(url).pathname.replace(/\/index\.html$/, '/'));
        assert.equal(payload.referrer,'https://other.example');
        assert.ok(!payload.id);
        assert.doesNotMatch(JSON.stringify(payload),/never-send|secret-fragment|@gmail|ros_env|another-fragment/);
        return payload;
      });
      const names = events.map(event => event.name);
      assert.equal(names.filter(name => !name).length,1,file + ': duplicate pageviews');
      if (file === 'index') for (const name of ['publication-filter','research-theme','contact-click','cv-open','publication-click','guide-open']) assert.ok(names.includes(name),name);
      if (file === 'cv') assert.ok(names.includes('cv-print'));
      if (file === 'guides/ros/index') {
        assert.ok(names.includes('download-click') && names.includes('code-copy-click'));
        assert.equal(names.filter(n => n === 'demo-interaction').length,1);
      }
      for (const id of ids) for (const level of ['beginner','intermediate','advanced']) {
        const actual = events.filter(e => e.data?.exercise === id && e.data.level === level);
        const find = name => actual.filter(e => e.name === name);
        for (const event of actual) {
          assert.ok(Object.keys(event.data).every(k => ['guide','page','exercise','level','result','control'].includes(k)));
        }
        for (const name of ['challenge-start','challenge-complete','hint-open','challenge-reset']) {
          assert.equal(find(name).length, 1, id + ' ' + level + ' ' + name);
        }
        assert.deepEqual(find('challenge-control').map(e => e.data.control),['slider','number']);
        assert.deepEqual(find('challenge-attempt').map(e => e.data.result),
          [guide === 'ros' ? 'incomplete' : 'targets','retry','passed','passed']);
        count++;
      }
    }
    assert.equal(trackerLoads,35);
    assert.equal(count,186);
    console.log('PASS 35 pages, all 186 challenge funnels, duplicate handling, demo and portfolio events');
    await page.evaluate(async () => {
      let time = performance.now();
      let hidden = false;
      Object.defineProperty(document, 'hidden', {get:() => hidden});
      performance.now = () => time;
      const hide = () => {
        hidden = true;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pagehide'));
      };
      time += 3000;
      hide();
      time += 60000;
      hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
      time += 4000;
      hide();
    });
    const sessions = await page.evaluate(() => window.sent.filter(e => e.payload.name === 'page-engagement'));
    assert.equal(sessions.length, 2);
    assert.equal(sessions[1].payload.data.seconds, 4);
    console.log('PASS hidden time excluded, no double-count at pagehide');
    const url = origin + '/guides/ros/environment.html';
    await page.setViewportSize({width:320,height:844});
    await page.goto(url);
    await page.locator('.site-privacy summary').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('.site-privacy button').click();
    await page.waitForFunction(() => document.querySelector('.site-privacy button')?.textContent === 'Enable analytics');
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    await page.locator('.site-privacy summary').click();
    await page.locator('.site-privacy button').click();
    await page.waitForFunction(() => window.sent.length === 1);
    const before = trackerLoads;
    await page.goto('http://localhost/index.html');
    configuredSite = false;
    await page.goto(url);
    configuredSite = true;
    for (const signal of ['globalPrivacyControl','doNotTrack']) {
      const tab = await ctx.newPage();
      await tab.addInitScript(key => Object.defineProperty(navigator,key,{value:key === 'doNotTrack' ? '1' : true}),signal);
      await tab.goto(url);
      await tab.close();
    }
    assert.equal(trackerLoads,before);
    block = true;
    await page.goto(url);
    await page.locator('[data-practice-value="listener"]').fill('42');
    await page.locator('input[name=practice-answer]').first().check();
    await page.locator('[type=submit]').click();
    assert.equal(await page.locator('.feedback').getAttribute('data-success'),'true');
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    assert.deepEqual(errors,[]);
    console.log('PASS opt-out and re-enable, localhost, missing ID, DNT, GPC and blocked tracker');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode=1; });
