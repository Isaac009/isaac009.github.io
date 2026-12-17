#!/usr/bin/env node
'use strict';
// Generate ordinary static pages so the lessons and navigation also work without JS.
const fs = require('node:fs');
const path = require('node:path');
const { header, syncMenus } = require('./menu.cjs');
const trace = require('./assets/drive2.json');
for (const group of ['beginner', 'intermediate', 'advanced']) require(`./lessons/${group}.js`);
const lessons = globalThis.ROS_GUIDE_LESSONS.sort((a, b) => a.order - b.order);
const escape = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const twoDigits = n => String(n).padStart(2, '0');
const groupNames = ['Beginner', 'Intermediate', 'Advanced'];
if (process.argv.includes('--sync-navigation')) syncMenus();

function writePage(id, title, description, content) {
  const url = 'https://isaac009.github.io/guides/ros/' + (id === 'index' ? '' : id + '.html');
  const pageTitle = escape(title) + ' · ROS 2 · Robotics Field Guide';
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#202422">
  <meta name="description" content="${escape(description)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Robotics Field Guide">
  <meta property="og:title" content="${pageTitle}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${url}">
  <title>${pageTitle}</title>
  <link rel="icon" href="../mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../style.css">
  <link rel="stylesheet" href="../labs.css">
  <link rel="stylesheet" href="./assets/guide.css">
  <script defer src="../../assets/analytics.js" data-guide="ros"></script>
  <script defer src="../navigation.js"></script>
  <script defer src="./lessons/beginner.js"></script>
  <script defer src="./lessons/intermediate.js"></script>
  <script defer src="./lessons/advanced.js"></script>
  <script defer src="./assets/site.js"></script>
  ${id === 'index' ? '<script defer src="./assets/trace.js"></script>' : '<script defer src="./assets/scenes.js"></script>\n  <script defer src="./assets/practice.js"></script>'}
</head>
<body id="top">
${header(id)}
<main id="main">
${content}
</main>
<footer><div class="wrap"><a class="brand" href="../../#guides">Robotics Field Guide</a><a class="back" href="#top">Back to top</a></div></footer>
</body>
</html>
`;
  fs.writeFileSync(path.join(__dirname, id + '.html'), html.replace(/^[ \t]+$/gm, ''));
}

function codeBlock(code, title) {
  return `<div class="code-block">
        <div class="code-bar"><span>${escape(title)}</span><button type="button" class="copy" data-copy hidden aria-label="Copy ${escape(title)}">Copy</button></div>
        <pre tabindex="0"><code>${escape(code)}</code></pre>
      </div>`;
}

function lessonHero(lesson) {
  return `<header class="tech-hero">
  <div class="wrap tech-hero-inner lesson-hero">
    <div>
      <p class="eyebrow hero-kicker"><span></span> ROS 2 · Lesson ${twoDigits(lesson.order)} · ${lesson.level}</p>
      <h1>${escape(lesson.title)}</h1>
      <p class="hero-lead">${escape(lesson.summary)}</p>
      <div class="hero-actions"><a class="primary" href="#lesson-practice">Try the interactive lab</a><a class="secondary" href="#workspace">Run it in ROS</a></div>
    </div>
    <aside class="objective">
      <p class="eyebrow">Your goal</p>
      <p>${escape(lesson.objective)}</p>
      <p><a class="text-link" href="./index.html#curriculum">All 12 lessons</a><span data-lesson-progress="${lesson.id}" hidden></span></p>
    </aside>
  </div>
</header>`;
}

function courseMap() {
  const topics = [
    ['Connect the nodes.', 'Send a message, change a parameter and call a service.'],
    ['Control motion.', 'Use feedback, replay a recording and see the world from the robot’s frame.'],
    ['Test the whole system.', 'Coordinate actions, clocks and simulators, then test the result.']
  ];
  return groupNames.map((level, i) => `<section class="course-section" id="${level.toLowerCase()}">
    <p class="eyebrow chapter-label">${twoDigits(i + 1)} <span></span> ${level}</p>
    <h2>${topics[i][0]}</h2>
    <p class="course-intro">${topics[i][1]}</p>
    <div class="lesson-grid">
${lessons.filter(item => item.level === level).map(item => `      <a class="lesson-card" href="./${item.id}.html">
        <span class="lesson-number">Lesson ${twoDigits(item.order)}</span>
        <h3>${escape(item.title)}</h3>
        <p>${escape(item.summary)}</p>
        <span class="card-end"><span data-lesson-progress="${item.id}">Three challenges</span><span aria-hidden="true">↗</span></span>
      </a>`).join('\n')}
    </div>
  </section>`).join('\n  ');
}

const setup = `<section class="course-section setup" id="code">
    <p class="eyebrow chapter-label">Course files <span></span> Ubuntu 24.04 · ROS 2 Jazzy</p>
    <h2>Run the examples on your computer.</h2>
    <p>Every browser lab works without a ROS installation. For the terminal exercises, download the four Python and interface packages, launch files, robot model and three turtlesim recordings.</p>
    <div class="actions">
      <a class="primary" href="./ros-course.zip" download>Download the ROS workspace (ZIP)</a>
      <a class="text-link" href="https://github.com/Isaac009/isaac009.github.io/tree/main/guides/ros/workspace">Browse the code on GitHub</a>
    </div>
    <h3>Set up once</h3>
    <p>Install <a class="text-link" href="https://docs.ros.org/en/jazzy/Installation/Ubuntu-Install-Debs.html">ROS 2 Jazzy Desktop for Ubuntu 24.04</a>. Extract the ZIP into your home folder so the script is at <code>~/ros-course/ros_env.sh</code>. Open a Bash terminal. The first block installs the tools, initializes rosdep if needed and updates its index of dependencies.</p>
    ${codeBlock(`sudo apt update
sudo apt install ros-dev-tools python3-matplotlib ros-jazzy-rosbag2-storage-mcap
if [ ! -f /etc/ros/rosdep/sources.list.d/20-default.list ]; then
  sudo rosdep init
fi
rosdep update`, 'Install the tools')}
    ${codeBlock('source ~/ros-course/ros_env.sh\ncd ~/ros-course/ros2_ws\nrosdep install --from-paths src --ignore-src --rosdistro jazzy -y\ncolcon build --symlink-install\nsource install/setup.bash\nros2 pkg executables hello_ros', 'Build and check the workspace')}
    <p>Look for <code>talker</code>, <code>listener</code> and <code>shouter</code> in the output. In each new terminal, run <code>source ~/ros-course/ros_env.sh</code>. The script loads Jazzy and your built packages.</p>
    <p><a class="text-link" href="./environment.html">Begin with lesson 1</a> · <a class="text-link" href="./workspace/README.md">Workspace notes</a></p>
  </section>`;

function recording() {
  // The field spans 11 turtlesim units on each axis. SVG y increases downward.
  const points = trace.map(([x, y, angle]) => [Math.round(x * 24), Math.round((11 - y) * 24), angle]);
  return `<figure class="recording" aria-labelledby="recording-title">
      <div class="recording-top"><strong id="recording-title">Turtlesim · recorded path</strong><span>/turtle1/pose</span></div>
      <svg viewBox="0 0 444 280" role="img" aria-label="The turtle approaches the lower left corner and follows a square path counterclockwise.">
        <defs><pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.4" fill="#52625a"/></pattern></defs>
        <g transform="translate(8 8)">
          <rect width="264" height="264" rx="4" fill="#19201e" stroke="#49564f"/>
          <rect width="264" height="264" fill="url(#dots)"/>
          <polyline id="route" points="${points.map(([x, y]) => x + ',' + y).join(' ')}" fill="none" stroke="#94a49b" stroke-width="2.4" stroke-dasharray="5 5"/>
          <polyline id="travel" fill="none" stroke="#ff955f" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="${points[0][0]}" cy="${points[0][1]}" r="4.5" fill="#ffad80"/>
          <g id="turtle" transform="translate(${points.at(-1).slice(0, 2).join(' ')}) rotate(${-points.at(-1)[2]})">
            <path d="M-7-6l-6-6m6 18-6 6M6-7l4-6M6 7l4 6" stroke="#b0d4ae" stroke-width="5" stroke-linecap="round"/>
            <circle cx="13" cy="0" r="5" fill="#c4e6bf"/>
            <ellipse rx="12" ry="10" fill="#53836a" stroke="#e2f4d3" stroke-width="1.8"/>
            <path d="M-5 0l3-5h5l3 5-3 5h-5z" fill="none" stroke="#c4e6bf" stroke-width="1.5"/>
          </g>
        </g>
        <g transform="translate(300 0)" font-family="var(--mono)" font-size="14" fill="#c4d0c6">
          <text y="48">Position x</text><text id="pose-x" y="79" fill="#fbfbf8" font-size="27">${trace.at(-1)[0].toFixed(2)}</text>
          <text y="127">Position y</text><text id="pose-y" y="158" fill="#fbfbf8" font-size="27">${trace.at(-1)[1].toFixed(2)}</text>
          <text y="206">Heading</text><text id="pose-angle" y="237" fill="#ffad80" font-size="27">${trace.at(-1)[2]}°</text>
        </g>
      </svg>
      <div id="scrub" hidden><label for="pose-time">Recording time <output for="pose-time" id="pose-clock"></output></label>
        <input type="range" id="pose-time" min="10" max="34" step="0.1" value="25.5" aria-describedby="pose-note">
      </div>
      <figcaption id="pose-note">A 24-second excerpt from <code>drive2</code>. <a class="text-link" href="./bags.html">Inspect the recording in lesson 6</a>.</figcaption>
      <script id="pose-data" type="application/json">${JSON.stringify(trace)}</script>
    </figure>`;
}

writePage('index', 'From messages to motion',
  'Learn ROS 2 Jazzy in 12 lessons with 36 interactive challenges. Connect Python nodes, control a turtle and test a wheeled robot in Gazebo.',
  `<header class="tech-hero">
  <div class="wrap tech-hero-inner home-hero">
    <div>
      <p class="eyebrow hero-kicker"><span></span> ROS 2 Jazzy · From messages to motion</p>
      <h1>Learn ROS 2<br>by doing<span>.</span></h1>
      <p class="hero-lead">Connect two Python nodes, steer a turtle toward a goal, then drive a wheeled robot in Gazebo. Try the labs in your browser and run the examples with the course workspace.</p>
      <div class="hero-actions">
        <a class="primary" href="./environment.html">Start with lesson 1</a>
        <a class="secondary" href="#code">Get the workspace</a>
        <a class="secondary" data-resume hidden href="./environment.html">Resume practice →</a>
      </div>
    </div>
    ${recording()}
  </div>
</header>
<div class="wrap" id="curriculum">
  <nav class="course-overview" aria-label="Course levels">
    ${groupNames.map(level => `<a href="#${level.toLowerCase()}">${level}</a>`).join('\n    ')}
    <span class="course-progress" data-course-progress>12 lessons · 36 challenges</span>
  </nav>
  ${courseMap()}
  ${setup}
</div>`);

function lessonPage(lesson, index) {
  const sections = lesson.sections.map((section, i) => [
    `      <section class="concept-section" id="concept-${i + 1}">`,
    i > 0 && `        <h3>${escape(section.title)}</h3>`,
    ...section.paragraphs.map(paragraph => `        <p>${escape(paragraph)}</p>`),
    section.code && '        ' + codeBlock(section.code, section.codeLabel || 'Worked example'),
    '      </section>'
  ].filter(Boolean).join('\n')).join('\n');
  const commands = lesson.commands.map(cmd => `      <section class="command">
        <h3>${escape(cmd.title)}</h3>
        ${codeBlock(cmd.code, cmd.title)}
        <p class="command-expect"><strong>What to expect.</strong> ${escape(cmd.expect)}</p>
      </section>`).join('\n');
  const sourceLinks = lesson.sourceFiles.map(file =>
    `        <li><a href="./workspace/${escape(file)}">${escape(file)}</a></li>`).join('\n');
  const resources = lesson.resources.map(ref =>
    `        <li><a href="${escape(ref.url)}">${escape(ref.title)}</a></li>`).join('\n');
  const prev = lessons[index - 1], next = lessons[index + 1];
  const lab = lesson.experiment;
  const challenges = lab.levels.map((level, i) =>
    `          <li><strong>${groupNames[i]} · ${escape(level.title)}</strong> ${escape(level.task)}</li>`).join('\n');

  return `${lessonHero(lesson)}
<div class="wrap lesson-layout">
  <nav class="lesson-nav" aria-label="Lesson sections">
    <p class="eyebrow">In this lesson</p>
    <a href="#concept">01 · Understand it</a>
    <a href="#lesson-practice">02 · Experiment</a>
    <a href="#workspace">03 · Run it locally</a>
    <a href="#sources">04 · Read the source</a>
    <p class="eyebrow">ROS 2</p>
    <a href="./index.html#curriculum">All lessons</a>
    <a href="./index.html#code">Get the workspace</a>
  </nav>
  <article class="lesson-main">
    <section id="concept">
      <p class="eyebrow chapter-label">Understand</p>
      <h2>${escape(lesson.sections[0].title)}</h2>
      ${lesson.id === 'environment' ? '<p class="first-steps">You can complete all the browser labs without installing ROS. For the terminal steps, <a class="text-link" href="./index.html#code">download and build the course workspace</a> first.</p>' : ''}
${sections}
    </section>
    <section class="practice" id="lesson-practice" data-lesson-practice="${lesson.id}" aria-labelledby="practice-title">
      <p class="eyebrow">Interactive lab</p>
      <h2 id="practice-title">${escape(lab.title)}</h2>
      <p>${escape(lab.intro)}</p>
      <p>Enable JavaScript to adjust the controls and check your answers. You can still read the tasks and formulas here and run the separate ROS examples below.</p>
      <ol>
${challenges}
      </ol>
      <details><summary>How the experiment works</summary><p>${escape(lab.formula)}</p><p>${escape(lab.modelNote)}</p></details>
    </section>
    <section id="workspace">
      <p class="eyebrow chapter-label">Apply it</p>
      <h2>Run it in your workspace.</h2>
      <p>Follow the <a class="text-link" href="./index.html#code">workspace setup</a> once. Open a terminal for each process that keeps running. Stop the previous lesson’s nodes with Ctrl+C before starting a new setup.</p>
      ${codeBlock('source ~/ros-course/ros_env.sh\ncd ~/ros-course', 'Prepare each terminal')}
${commands}
    </section>
    <section id="sources">
      <p class="eyebrow chapter-label">Go deeper</p>
      <h2>Read the implementation.</h2>
      <p>Inspect individual files or <a class="text-link" href="./ros-course.zip" download>download the complete workspace</a>.</p>
      <ul class="source-list">
${sourceLinks}
      </ul>
      <h3>Official references</h3>
      <ul class="source-list">
${resources}
      </ul>
    </section>
  </article>
</div>
<nav class="reading-path wrap" aria-label="Course reading order">
  ${prev ? `<a rel="prev" href="./${prev.id}.html"><span>Previous lesson</span>${escape(prev.title)}</a>` : '<a href="./index.html"><span>Course map</span>ROS 2</a>'}
  ${next ? `<a rel="next" href="./${next.id}.html"><span>Next lesson</span>${escape(next.title)}</a>` : '<a href="../../#guides"><span>More guides</span>Explore the portfolio</a>'}
</nav>`;
}

for (const [index, lesson] of lessons.entries()) {
  writePage(lesson.id, lesson.title, lesson.summary, lessonPage(lesson, index));
}
console.log(`Built the ROS 2 course and ${lessons.length} lessons.`);
