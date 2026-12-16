# Field guide exercises

The four guides share a static exercise index, an interactive calculator and local progress tracking. Each exercise has a beginner, intermediate and advanced challenge. Each challenge asks the reader to reach one or more numeric targets and explain the result. The experiments run in the browser and need no server-side code.

| Guide | Pages | Exercises | Challenges |
| --- | ---: | ---: | ---: |
| [Diffusion Policy](../index.html#practice) | 5 | 25 | 75 |
| [Flow Matching](../flow-matching.html#practice) | 1 | 11 | 33 |
| [RL for VLAs](../rl-vla/index.html#practice) | 7 | 7 | 21 |
| [G1 in Simulation](../g1-sim/index.html#practice) | 7 | 7 | 21 |

## Edit and regenerate

The course files `diffusion.js`, `flow.js`, `rl.js` and `g1.js` hold models and questions. The `pages` list in `build.cjs` determines reading order and placement. Each page keeps its hand-written HTML outside the paired `field-exercises` comments. The generator replaces only those blocks, including a readable version of each task for browsers with JavaScript disabled.

Run these commands from the repository root. Commit the regenerated HTML alongside any changes to the definitions.

```sh
node guides/exercises/build.cjs
node guides/exercises/tests/exercises.test.cjs
node guides/ros/tests/guide.test.cjs
```

For a single course, use a command such as `node guides/exercises/build.cjs flow`. If challenge counts change, also update the links in the portfolio’s Guides section.

## Author a challenge

- Give each exercise a stable ID. Its fragment is `#practice-<id>` and its browser storage key is `field-exercises-v1:<id>`. The browser saves the selected level and completed levels. The answers and control values stay in memory.
- Define controls as `[label, min, max, step, unit]` and numeric metrics as `[label, unit, decimalPlaces]`. The pure `compute(values)` function returns one finite value per metric in order. Explain assumptions in `model` and distinguish teaching examples from measurements.
- For each level, set `start` to the full vector of initial control values. Only the zero-based indices in `active` can change. Each goal is `[metricIndex, low, high]` with inclusive bounds. A `null` bound leaves that side open. Use one goal per metric. Controls and plots use the same calculation as the checker.
- Include a hint, three different choices, a zero-based correct answer and a short explanation. Add one reachable solution vector per level to `tests/<course>.json`. The static tests check the starting positions, solutions, disabled controls, numeric ranges, generated markup and reference calculations.

## Browser verification

With Playwright and its Chromium browser installed, run `node guides/exercises/tests/browser.cjs`. The runner serves the repository on a temporary loopback port, checks the answer flow, keyboard and menu navigation, small screens, progress recovery and no-JavaScript fallback, then shuts down the server.

Use `PLAYWRIGHT_PATH` to choose an existing Playwright package and `CHROME_PATH` for another Chrome executable. Optional course arguments restrict the run, for example `node guides/exercises/tests/browser.cjs g1 rl`. Set `EXERCISE_UI_ONLY=1` to skip submitting all 150 challenges when checking a layout change.
