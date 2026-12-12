# Changelog

All notable changes to Spanscope are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.0] - 2026-12-11

### Changed
- **New look: your org as a transit map.** Reporting lines are drawn like subway lines, at right angles and 45-degree turns. Managers are interchange stations (white with a black ring), the people who report to them are stops along the line, and every department runs on its own coloured line with a lettered bullet. Spans that are too wide get a red ring and a "WIDE" tag, like a crowded station; spans that are too narrow get a dashed amber ring and a "NARROW" tag. Red and amber are kept for these alerts, so no department line uses them.
- A white map with bold line colours in light mode and a night map on charcoal in dark mode, a black signage header, and the Rethink Sans typeface throughout (bundled with the app, so it still makes no network requests).
- The map is far more compact: each manager's individual contributors are stacked as stops under them instead of spread out in one long row, so the 40-person sample fits on one screen at a readable size. Large orgs that still don't fit open at the top of the map at a readable zoom instead of shrinking to unreadable text.
- New start screen: a short explanation with a preview of the map, and "Choose a CSV file" and "Try the sample company" side by side.
- The header now shows the three steps (Load roster, Match columns, Explore) as stations on a line, so you always know where you are. Export, import and reset moved into one **Session** menu.
- Column matching explains each field, marks required fields that are still missing, and the default option now reads "Not in my file".
- On phones the map comes first and the settings and analytics follow it, instead of the other way round.
- Larger, clearer controls: every button is at least 44 pixels tall, with icons for zoom, fit, expand, collapse and export.
- The span histogram shades the healthy range, and data issues explain that Spanscope repaired them so the map still draws.
- Confirmation messages after exporting a session, an image or the flagged-managers file.
- New app icon and logo to match.
- The sample company's CFO is renamed Priya Nathan; the sample is otherwise unchanged.

### Added
- **Line key.** The sidebar lists every department as a line, with its headcount, average span and any wide or narrow managers. Select a line to pick out its people on the map and in the list.
- **Route strip.** When you search for someone or jump to a flagged manager, a strip above the map shows their reporting chain from the top of the org, drawn as stations on each department's line. Select any station on the route to jump to it.
- Keyboard shortcuts on the map: <kbd>/</kbd> to search, <kbd>F</kbd> to fit, <kbd>+</kbd> and <kbd>-</kbd> to zoom. Search now says so when nobody matches.
- `THIRD-PARTY-NOTICES.md` with the font's licence and checksums.

## [1.3.1] - 2026-12-02

### Security
- Upgraded the development build and test tooling to clear all open Dependabot alerts (none of this ships in the app itself):
  - vite 7.3.8: GHSA-587h-7wmj-h5pm, GHSA-4w7w-66w2-5vf9, GHSA-698v-4r3x-3vcv, GHSA-9jrq-w75r-8gcw, GHSA-fx2h-pf6j-xcff, GHSA-r825-w8mm-5pxw, GHSA-rq7h-c2jc-7f22, GHSA-v6wh-96g9-6wx3.
  - esbuild 0.28 (via vite): GHSA-67mh-4wv8-2f99.
  - vitest and @vitest/mocker 5.1.2: GHSA-5xrq-8626-4rwp, GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8.
  - tinypool (GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr): no longer installed, since Vitest 5 does not use it.
  - vite-plugin-pwa 1.3.0 and @vitejs/plugin-react 5.
- Pinned the service-worker build's transitive `glob` to 14.0.7 with npm `overrides`. That brings in minimatch 11.0.10 (GHSA-g3hv-75wg-m249) and fixes glob GHSA-3g3m-2fjr-6pw4. The offline precache list is unchanged.

## [1.3.0] - 2026-11-27

### Added
- "Install app" button in the header. It appears only when the browser can install the app and it isn't installed yet (Chrome, Edge, Android), shows "Share > Add to Home Screen" steps on iPhone/iPad, and disappears once installed.

## [1.2.1] - 2026-11-27

### Changed
- Footer studio credit now uses the Silverlight DevTech company mark (the "47 Ag" periodic-table tile), replacing the interim crescent mark.

## [1.2.0] - 2026-11-27

### Added
- `LICENSE.md`: the PolyForm Noncommercial License 1.0.0, with the `Required Notice: Copyright 2026 Silverlight DevTech` line. Earlier versions had no license file (all rights reserved).
- Studio credit in the app footer: Silverlight DevTech mark (`public/silverlight-mark.svg`), "© 2026 Silverlight DevTech", a "Noncommercial license" link to `LICENSE.md`, and a "More apps" link to the apps homepage (https://lance6x5.github.io/). The mark is a bundled local file (`img-src 'self'`) and both links are ordinary navigations, so the CSP is unchanged and the app still makes no network calls to other origins.
- `author` and `copyright` meta tags in `index.html`.
- README: studio credit line, "License" and "Trademarks" sections; CONTRIBUTING: "Licensing of contributions".

### Changed
- Licensed under the PolyForm Noncommercial License 1.0.0 (source-available; commercial use requires a separate license from Silverlight DevTech). `package.json` now sets `"license": "PolyForm-Noncommercial-1.0.0"` and `"author": "Silverlight DevTech"`.

## [1.1.0] - 2026-11-27

### Added
- **Spanscope** branding: new name and tagline ("See every span of control at a glance") in the page title, meta description, app header, PWA manifest and README.
- Original logo (magnifier over a three-report org fan in healthy/narrow/wide colours) with an adaptive light/dark wordmark; new favicon, Apple touch icon and PWA icons (192, 512, maskable 512 PNG).
- App version shown in the footer (injected at build time from `package.json`), plus a Changelog link.
- In-app **Feedback** menu ("Report a bug", "Request a feature") that opens a pre-filled GitHub issue form in a new tab. Only the app version and browser string are pre-filled; no roster data and no network calls from the app.
- GitHub issue forms for bug reports and feature requests (blank issues disabled), `CONTRIBUTING.md` with the triage flow, and this changelog.

### Changed
- Violet brand palette wired into the light and dark theme tokens (accent, banner, header), keeping WCAG AA contrast.
- Export filenames now use the brand name (`spanscope-session.json`, `spanscope-org-chart.png/.svg`, `spanscope-flagged-managers.csv/.tsv`). Sessions exported by 1.0.0 still import.

## [1.0.0] - 2026-11-27

### Added
- CSV upload (drag and drop or file picker) parsed locally with PapaParse, with a downloadable 40-person sample roster.
- Column mapping with auto-detection for required (`employee_id`, `name`, `title`, `manager_id`) and optional (`department`, `location`, `employment_type`) fields.
- Data validation panel (missing managers, multiple roots, cycles, duplicate and blank IDs) with automatic repair.
- Configurable span thresholds and contractor handling; managers flagged healthy / narrow / wide.
- Collapsible, zoomable d3 org tree and compact list view, with search-to-focus.
- Analytics: headcount, managers, layers, average and median span, flagged managers list and span histogram.
- Exports: flagged managers as CSV/TSV (and copy for Excel), chart as PNG/SVG, and full session as JSON (re-importable).
- Opt-in local session saving (IndexedDB), reset-all-data, offline-capable PWA, light/dark mode, keyboard accessibility.
- Strict production Content-Security-Policy (`connect-src 'self'`) and GitHub Pages deployment via GitHub Actions.

[Unreleased]: https://github.com/lance6x5/org-span-visualizer/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/lance6x5/org-span-visualizer/compare/v1.3.1...v1.4.0
[1.3.1]: https://github.com/lance6x5/org-span-visualizer/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/lance6x5/org-span-visualizer/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/lance6x5/org-span-visualizer/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/lance6x5/org-span-visualizer/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/lance6x5/org-span-visualizer/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/lance6x5/org-span-visualizer/releases/tag/v1.0.0
