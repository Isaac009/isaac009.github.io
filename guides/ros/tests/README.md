# ROS course verification

Run commands from the repository root after generating the public course pages and source download.

## Content and calculation checks

```bash
node --test guides/ros/tests/guide.test.cjs
```

This suite uses Node's built-in test runner. It checks all 12 lessons and 36 challenge solutions, numeric boundary cases and independent examples, generated page links, source snapshots, the ZIP contents, shared guide navigation, and portfolio integration. It does not start ROS nodes or claim to test robot behavior.

## Browser checks

Install Playwright in your development environment and its Chromium browser:

```bash
npm install --no-save playwright
npx playwright install chromium
node guides/ros/tests/browser.cjs
```

The runner starts a temporary local HTTP server for the repository and closes it when finished. It tests all 36 challenges, both wrong explanations for each one, slider and numeric input, invalid settings, mobile zoom, wheel and arc changes, keyboard interaction and saved progress. It also checks reading without JavaScript, responsive layouts, all five guide menus, public navigation and the download response.

Optional environment variables:

| Variable | Purpose |
| --- | --- |
| `PLAYWRIGHT_PATH` | Module name or absolute path to an existing Playwright package. |
| `CHROME_PATH` | Executable path for an installed Chrome/Chromium instead of Playwright's bundled browser. |
| `GUIDE_BASE_URL` | Existing server URL for this course, such as `http://localhost:8000/guides/ros/`. |

The browser needs permission to launch subprocesses and create local sockets. Public guide-menu checks also open the existing guides' overview pages; no links to external documentation are followed.
