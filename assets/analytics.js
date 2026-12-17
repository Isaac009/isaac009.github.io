// One Umami Cloud website for the portfolio, CV and five field guides.
(() => {
  'use strict';
  const websiteId = 'd7bb9583-98e3-40cb-9fd3-83af70762ef5';
  const domain = 'isaac009.github.io';
  if (!websiteId || location.origin !== 'https://' + domain || window.trackChallenge) return;
  if (navigator.globalPrivacyControl || ['1', 'yes'].includes(navigator.doNotTrack || window.doNotTrack)) return;

  const guide = document.currentScript.dataset.guide;
  const path = location.pathname.replace(/\/index\.html$/, '/');
  const page = path.split('/').pop().replace(/\.html$/, '') || 'index';
  const context = { guide, page };
  const seen = new Set();
  let disabled = false;
  try { disabled = !!localStorage.getItem('umami.disabled'); } catch { /* Private browsing. */ }

  // Keep the opt-out accessible when the tracker is blocked or already disabled.
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('analytics.css', document.currentScript.src).href;
  document.head.append(style);
  const privacy = document.createElement('details');
  privacy.className = 'site-privacy';
  const summary = document.createElement('summary');
  summary.textContent = 'Site analytics';
  const description = document.createElement('p');
  description.textContent = 'Umami measures visits, time on visible pages and interactions such as exercise attempts and completions. Answers, input values and copied text stay in your browser.';
  const preference = document.createElement('button');
  preference.type = 'button';
  preference.textContent = disabled ? 'Enable analytics' : 'Turn off analytics';
  preference.onclick = () => {
    try {
      if (disabled) localStorage.removeItem('umami.disabled');
      else localStorage.setItem('umami.disabled', '1');
      location.reload();
    } catch {
      disabled = true;
      preference.textContent = 'Off for this page. Browser storage is unavailable.';
      preference.disabled = true;
    }
  };
  privacy.append(summary, description, preference);
  document.body.append(privacy);
  if (disabled) return;

  // Use one canonical pageview per document. Changing an exercise hash isn't a new visit.
  const tracker = document.createElement('script');
  tracker.src = 'https://cloud.umami.is/script.js';
  tracker.async = true;
  tracker.referrerPolicy = 'no-referrer';
  Object.assign(tracker.dataset, {
    websiteId, domains: domain, tag: guide, autoPageview: 'false',
    excludeSearch: 'true', excludeHash: 'true', doNotTrack: 'true'
  });
  window.umamiConfig = {
    beforeSend(type, payload) {
      if (disabled || type !== 'event') return null;
      // External referrers are useful at the site level only.
      let referrer = '';
      if (document.referrer) {
        const from = new URL(document.referrer);
        referrer = from.origin === location.origin ? from.pathname.replace(/\/index\.html$/, '/') : from.origin;
      }
      return { ...payload, url: path, referrer };
    }
  };

  // A slow or blocked analytics request must never hold up navigation or grading.
  let pending = [];
  function send(...args) {
    if (disabled) return;
    if (pending) {
      if (pending.length < 32) pending.push(args);
      return;
    }
    try { window.umami?.track(...args)?.catch?.(() => {}); } catch { /* Optional analytics. */ }
  }
  tracker.onload = () => {
    const queued = pending;
    pending = null;
    send();
    queued.forEach(args => send(...args));
  };
  tracker.onerror = () => { pending = null; };
  document.head.append(tracker);

  function track(name, data = {}, once = false) {
    if (disabled) return;
    if (once) {
      const key = name + JSON.stringify(data);
      if (seen.has(key)) return;
      seen.add(key);
    }
    send(name, { ...context, ...data });
  }

  // Stop the clock when a tab is hidden. pagehide can follow visibilitychange.
  let visibleSince = document.hidden ? null : performance.now();
  function finishInterval() {
    if (visibleSince === null) return;
    const seconds = Math.floor((performance.now() - visibleSince) / 1000);
    visibleSince = null;
    if (seconds > 0) track('page-engagement', { seconds });
  }
  function syncClock() {
    if (document.hidden) finishInterval();
    else visibleSince ??= performance.now();
  }
  document.addEventListener('visibilitychange', syncClock);
  window.addEventListener('pagehide', finishInterval);
  window.addEventListener('pageshow', syncClock);

  // Both exercise engines provide only authored IDs, difficulty and categorical outcomes.
  window.trackChallenge = (exercise, index, action, detail) => {
    const data = { exercise, level: ['beginner', 'intermediate', 'advanced'][index] };
    if (action !== 'level' && action !== 'reset') track('challenge-start', data, true);
    switch (action) {
      case 'attempt':
        track('challenge-attempt', { ...data, result: detail });
        if (detail === 'passed') track('challenge-complete', data, true);
        break;
      case 'control':
        track('challenge-control', { ...data, control: detail }, true);
        break;
      case 'level': track('level-select', data); break;
      case 'reset': track('challenge-reset', data); break;
      case 'hint': track('hint-open', data); break;
      case 'model': track('model-open', data); break;
      // Selecting an answer starts the challenge without reporting the choice.
    }
  };

  // Measure use of the original interactive demos once per control, never per animation frame.
  function demo(node, control) {
    if (node.closest('[data-exercise], [data-lesson-practice], .site-privacy')) return;
    const section = node.closest('section[id]')?.id || 'overview';
    track('demo-interaction', { section, control, component: node.id || node.name || control }, true);
  }
  document.addEventListener('input', ({ target }) => {
    if (target.matches('input[type="range"], input[type="number"], input[type="radio"], input[type="checkbox"], select')) {
      demo(target, target.tagName === 'SELECT' ? 'select' : target.type);
    }
  });

  document.addEventListener('click', event => {
    const node = event.target.closest('a[href], button');
    if (!node || node.closest('.site-privacy')) return;
    if (node.matches('button')) {
      if (node.matches('[data-copy]')) track('code-copy-click');
      else if (node.id === 'copy-email') track('contact-click', { action: 'copy' });
      else if (node.id === 'print-cv') track('cv-print');
      else if (node.dataset.lens) track('research-theme', { theme: node.dataset.lens });
      else if (node.dataset.filter) track('publication-filter', { filter: node.dataset.filter });
      else if (guide !== 'portfolio') demo(node, 'button');
      return;
    }
    const link = new URL(node.href, location.href);
    if (link.protocol === 'mailto:') track('contact-click', { action: 'email' });
    else if (node.hasAttribute('download') || link.pathname.endsWith('.zip')) {
      track('download-click', { file: link.pathname.split('/').pop() });
    } else if (link.hostname === 'doi.org') track('publication-click');
    else if (link.origin !== location.origin) track('external-click', { domain: link.hostname });
    else if (link.pathname === '/cv.html') track('cv-open');
    else if (link.pathname.startsWith('/guides/') && guide === 'portfolio') {
      track('guide-open', { destination: link.pathname.replace(/\/index\.html$/, '/') });
    } else if (node.matches('[data-resume]')) track('resume-practice');
    else if (node.matches('.fx-start, [data-jump], a[href="#lesson-practice"]')) track('practice-open');
    else if (node.matches('[rel="next"], .fx-next')) track('next-lesson');
  }, true);
})();
