# Validation

The builder's own record, dated 2026-12-24. It is not an independent certification.

## Scope

One page: menu, round, pause, result and the no-WebGL message, tested from the committed `dist/`. Not applicable: links, forms, uploads, dialogs beyond pause and result, dark theme, localisation.

Assumptions: metres and English copy; the pump that lowers the water a little per rescue, multi-car tows and coils are additions to the brief's rules. The round still ends only by flood or by rope.

## Commands and results

Run from a clean folder after `npm ci`, Node 24, Chromium 161 headless through Playwright.

| Command | Result |
| --- | --- |
| `npm run typecheck` | passes |
| `npm run build` | passes; one 928 kB script (283 kB gzipped) with the font and CSS inside |
| `npm test` | 11 of 11 |
| `node tests/browser.mjs` | 48 of 48, cases run as parallel processes |
| `taste.mjs` probe on `dist/` | 16 of 16 at 320, 390 and 1440 wide |

The browser check uses real input: a round started and a car hooked and delivered with keys only; mouse hold and click on a car; thumb drag with a second thumb on Hook; pause, blur, mute, restart, saved best score; both endings (set up by changing water or rope through the debug handle); fit at 320x568, 390x844, 844x390, 768x1024 and 2560x1300; a sandboxed frame with reduced motion; no outside requests, console errors or page scroll.

Four further rounds were played by an automated driver on the built page with a sped-up clock and most GPU draws skipped. Three reached a natural end, all by flood, at 15, 53 and 71 seconds of game time. The fourth was still running at 96 seconds when the test stopped. None logged errors.

Balance was measured on the simulation alone, 40 towns per driver, before a last change that keeps a towed car from overlapping the truck. Median rounds were 97 to 254 seconds. Throwing from the edge of range ended on rope in 19 of 40 rounds; throwing from close by ended on flood in 38 of 40. In 300 towns, the first car could always be hooked without entering dark water, as could 1,161 of 1,200 later cars.

## Better Interface review

| Domain | Status | Evidence |
| --- | --- | --- |
| Accessibility | Checked | Keyboard walk, visible focus viewed on Start and Resume, names on icon buttons, `inert` behind panels, live hint, targets 48px or more |
| Layout | Checked | Screenshots viewed at 320, 360, 390, 740, 768, 900, 1000, 1280, 1440 and 2560 wide |
| Writing | Checked | Verb-first buttons, warnings say what to do, one name per thing |
| Typography | Checked | One family, two weights, tabular figures, probe sizes and tracking |
| Colors | Checked | Ratios computed from tokens, listed in `DESIGN.md`; probe contrast passes. Text over the canvas was judged by eye |
| UI | Checked | Hover, press, focus, disabled and low states in source; focus, ready and low viewed |

### Findings, all fixed

| Severity | Where | Finding | Fix |
| --- | --- | --- | --- |
| High | `vite.config.ts:6` | In a sandboxed frame the module script needs CORS headers, so the game did not load | Classic deferred script, inlined font |
| High | `src/game/town.ts` `height` | The town looked dry when a round started | Steeper hill, higher first water level |
| High | `src/game/game.ts` `lift` | On slow frames a click on a car counted as a hold and threw nothing | Tap length uses event times |
| Medium | `src/game/scene.ts` `ghost` | Roofs could hide the truck | Silhouette through buildings |
| Medium | `src/game/overlay.ts` `markers` | Edge timers slid under the gauges, hint or Hook button | Markers leave measured interface boxes |
| Medium | `src/game/sim.ts` `tow` | A towed car overlapped the truck in a U-turn | Minimum distance |
| Medium | `src/ui/App.tsx` `covered` | Sound button stayed focusable behind the result | `inert` there too |
| Low | `src/styles.css` | Four font weights; the hint touched the gauges at 320px; the title sign was too wide | Two weights; offset; narrower sign |

## Not verified

- **Frame rate on real hardware.** Only software rendering was available here (57 ms a frame at 390x844, 139 ms at 1280x720). Script time was under 1 ms a frame in both, with about 200,000 triangles including shadows. The game lowers its resolution, then shadows, when frames run slow, and that path was not watched on a real device.
- Physical phones and tablets, Safari and Firefox.
- How the sound is heard. The audio context was confirmed to start only after the first press; the mix was not listened to.
- A screen reader session and native 200% zoom. Driving is visual and has no screen reader equivalent.
- Link previews: `og:image` is relative until the final address is known.

## Completion

Complete for the stated scope, with the limits above.
