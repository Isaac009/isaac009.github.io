'use strict';

const fs = require('node:fs');
const path = require('node:path');
const guides = path.dirname(__dirname);

// The other courses use static HTML. Reuse their cross-course menus so their
// practice links also work without JavaScript on ROS pages at the same depth.
function peerMenus(course) {
  const page = fs.readFileSync(path.join(guides, course, 'index.html'), 'utf8');
  return page.match(/    <details name="guide-topics">[\s\S]*?    <\/details>/g)
    .filter(topic => !topic.includes('<summary>ROS 2</summary>'));
}
const otherTopics = [...new Set([...peerMenus('g1-sim'), ...peerMenus('rl-vla')])];
if (otherTopics.length !== 4) throw Error('Check cross-course menus in g1-sim and rl-vla.');

const labels = {
  environment: 'Prepare a terminal', topics: 'Nodes and topics',
  parameters: 'Parameters and launch', services: 'Services',
  motion: 'Steer a turtle', bags: 'Record and replay',
  transforms: 'Follow a frame with TF2', description: 'URDF and RViz',
  actions: 'Actions and callbacks', odometry: 'Odometry and time',
  simulation: 'Gazebo and bridges', integration: 'Integration tests'
};

function rosMenu(base, current = null) {
  function item(id, title) {
    const link = id === current ? 'href="#top" aria-current="page"'
      : `href="${base}${id === 'index' ? '' : id + '.html'}"`;
    return `          <li><a ${link}>${title}</a></li>`;
  }
  const links = Object.entries(labels).map(([id, label], i) => item(id, `${i + 1} · ${label}`));
  const setup = current === 'index' ? '#code' : base + 'index.html#code';
  const lab = current && current !== 'index' ? '#lesson-practice' : base + 'motion.html#lesson-practice';
  return `    <details name="guide-topics"${current ? ' class="current-guide"' : ''}>
      <summary>ROS 2</summary>
      <div class="guide-panel">
        <ul>
${item('index', 'Start the course')}
          <li><a href="${setup}">Get the workspace</a></li>
          <li><a href="${lab}">${lab.startsWith('#') ? 'Try this lesson’s lab' : 'Try the steering lab'}</a></li>
        </ul>
${['Beginner', 'Intermediate', 'Advanced'].map((level, i) => `        <p class="menu-label">${level}</p>
        <ul>
${links.slice(i * 4, i * 4 + 4).join('\n')}
        </ul>`).join('\n')}
      </div>
    </details>`;
}

function header(id) {
  return `<a class="skip" href="#main">Skip to content</a>
<header class="masthead"><div class="wrap head-inner">
  <a class="brand" href="../index.html"><img src="../mark.svg" width="29" height="29" alt="">Robotics Field Guide</a>
  <nav class="guide-menu" aria-label="Guide navigation">
${otherTopics.join('\n')}
${rosMenu('./', id)}
  </nav>
  <a class="portfolio-link" href="../../">Portfolio</a>
</div></header>`;
}

// Only refresh the ROS menu in the other guides when explicitly requested.
function syncMenus() {
  for (const dir of ['.', 'rl-vla', 'g1-sim']) {
    const folder = path.join(guides, dir);
    for (const name of fs.readdirSync(folder).filter(name => name.endsWith('.html'))) {
      const file = path.join(folder, name);
      const html = fs.readFileSync(file, 'utf8');
      const menu = html.match(/  <nav class="guide-menu"[^>]*>[\s\S]*?  <\/nav>/)?.[0];
      if (!menu) throw Error(`Missing guide menu in ${file}`);
      const panel = rosMenu(dir === '.' ? './ros/' : '../ros/');
      const old = /    <details name="guide-topics">\s*<summary>ROS 2<\/summary>[\s\S]*?    <\/details>/;
      const updated = old.test(menu) ? menu.replace(old, panel) : menu.replace('  </nav>', panel + '\n  </nav>');
      if (updated !== menu) fs.writeFileSync(file, html.replace(menu, updated));
    }
  }
}

module.exports = { header, syncMenus };
