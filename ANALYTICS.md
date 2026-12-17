# Portfolio and guide analytics

The portfolio, CV and five courses share one [Umami Cloud](https://cloud.umami.is/) website for `isaac009.github.io`. Use the website overview for visitors, visits, pageviews, sources, countries and devices. Visitor counts are estimates. A person using two devices may count twice, and some browsers block analytics.

## Read the reports

Filter by tag to compare `portfolio`, `diffusion`, `flow`, `rl`, `g1` and `ros`. The page URL distinguishes lessons. For pages with several exercises, break down custom events by `exercise` and `level`. All custom events include `guide` and `page`.

- **Where do learners stop?** Compare `challenge-start` and `challenge-complete` for the same exercise and level over the same period. A visitor can leave a page and return later. These are counts of activity on a page, so avoid treating the ratio as a student pass rate.
- **Which challenges take more tries?** In `challenge-attempt`, divide the count with `result=passed` by all attempts. Compare this with `hint-open` and `challenge-reset`. One learner can submit more than once.
- **How long was a page visible?** Each `page-engagement` reports whole `seconds` for one visible interval when a page is hidden or left. Background time is excluded. A visible tab does not prove the visitor was reading. A browser that terminates abruptly can lose the last interval.
- **Which links bring people to a course?** Filter `guide-open` by `destination` and compare it with pageviews on the destination. Clicks measure intent. They cannot confirm that a page loaded or a download finished.

## Event reference

| Event | When it fires |
| --- | --- |
| Pageview | Once on load. The home page and its explicit `index.html` URL are combined. Changes to the fragment never count as additional pages. |
| `challenge-start` | First control change, answer selection, hint, model explanation or submission for an exercise and difficulty on this page. |
| `challenge-control` | First use of each control type, `slider` or `number`, per exercise and difficulty on this page. |
| `challenge-attempt` | Each answer check. The result is `passed`, `retry` for a wrong explanation, `targets` for unmet targets, `incomplete` for an absent answer or `invalid` for a rejected number. The first failing check determines the result. |
| `challenge-complete` | First successful check per exercise and difficulty on this page. Repeated checks still count as attempts. |
| `level-select`, `challenge-reset`, `hint-open`, `model-open` | A difficulty change, reset, hint opening or ROS model explanation opening. |
| `demo-interaction` | First use of a demo control on this page, grouped by section, control type and component. |
| `practice-open`, `resume-practice`, `next-lesson` | Practice links, ROS resume links and onward navigation. |
| `code-copy-click`, `download-click` | Clicks on code copy controls or downloadable examples. Downloads include the file name. |
| `research-theme`, `publication-filter`, `publication-click` | Research lens choices, category filters and DOI links. |
| `cv-open`, `cv-print`, `contact-click`, `external-click` | CV links, the print button, email or copy actions and other external link domains. |

## Privacy and setup

Only the production HTTPS origin loads the tracker. Visitors can turn analytics off under **Site analytics** at the bottom of a page. The preference uses the browser's `umami.disabled` setting. Global Privacy Control and Do Not Track suppress loading. The tracker is optional and does not control grading or saved progress.

The integration strips query strings and fragments, limits external referrers to the origin and omits answer choices, numeric inputs, email addresses and clipboard contents. No account identifiers, session replays or error reports are configured. See [Umami's metric definitions](https://docs.umami.is/docs/metric-definitions) for its handling of network and browser information.

Register the domain once in [Websites](https://cloud.umami.is/), then use the public Website ID from its tracking code in [assets/analytics.js](assets/analytics.js). An empty ID disables collection. Keep account passwords and API keys out of the repository. The two guide generators insert the shared file, and the portfolio and CV include it directly.

## Test without polluting the reports

Run `node tests/analytics.cjs` with Playwright and Chromium installed. The test intercepts all browser requests, uses a test ID in memory, and checks every page and challenge. It never sends data to an analytics account. Optionally set `UMAMI_TRACKER_PATH` to a local copy of the official Umami Cloud script to check the SDK as well. `PLAYWRIGHT_PATH` and `CHROME_PATH` override the browser dependencies.

After deployment, verify one pageview and a small number of interactions in the dashboard. Keep automated live browser tests opted out, for example by setting Do Not Track in the test profile before the first navigation.
