# Validation

The builder's own record, dated 2026-12-24, updated the same day for the revision after an independent review. It is not an independent certification.

## Scope

One page: menu, round, pause, result and the no-WebGL message, tested from the committed `dist/`. Not applicable: links, forms, uploads, dialogs beyond pause and result, dark theme, localisation.

Assumptions: metres and English copy; the pump that lowers the water a little per rescue, multi-car tows and coils are additions to the brief's rules. The round ends only by flood or by rope, and by rope the moment the counter reaches 0, even with a car on the hook.

## Commands and results

Run on the final source after `npm ci`, Node 25.5, Chromium 147 headless through Playwright 1.59.1.

This machine allowed neither a local port nor Chromium's helper processes. The browser check and the probe therefore ran through a small temporary adapter that passed page requests to their own file handlers in memory, with Chromium in single-process mode. The test and probe files themselves were not changed for this.

| Command | Result |
| --- | --- |
| `npm run typecheck` | passes |
| `npm run build` | passes; one 930 kB script (283 kB gzipped) with the font and CSS inside |
| `npm test` | 12 of 12 |
| `node tests/browser.mjs` | 79 of 79, one process per case |
| `taste.mjs` probe on `dist/` | 16 of 16 at 320, 390 and 1440 wide |

The browser check uses real input: a round started and a car hooked and delivered with keys only; mouse hold and click on a car; thumb drag with a second thumb on Hook; pause, blur, mute, restart, saved best score; both endings (set up by changing water or rope through the debug handle); fit at 320x568, 360x480, 360x360, 568x320, 390x844, 844x390, 768x1024 and 2560x1300; the last throw; two tabs with one best score; a tap on a car out of range; five timers at one edge; still water with reduced motion; a sandboxed frame with reduced motion; no outside requests, console errors or page scroll.

Before the revision, four further rounds were played by an automated driver on the built page with a sped-up clock and most GPU draws skipped. Three reached a natural end, all by flood, at 15, 53 and 71 seconds of game time. The fourth was still running at 96 seconds when the test stopped. None logged errors.

Balance was measured again on the final simulation, 40 towns per driver, because the last throw now ends the round:

| Automated driver | Median round | Median score | Ended by rope | Ended by flood |
| --- | --- | --- | --- | --- |
| Throws from the edge of range, spends the last rope | 43 s | 1,085 | 37 | 3 |
| Throws from 5 m, spends the last rope | 160 s | 4,450 | 33 | 7 |
| Throws from 3 m, spends the last rope | 258 s | 9,405 | 7 | 33 |
| Throws from the edge of range, never spends the last rope | 137 s | 2,175 | 0 | 40 |
| Throws from 5 m, never spends the last rope | 247 s | 6,735 | 0 | 40 |

Wasteful throwing now gives a short round. That follows from the brief's rule, and the game warns before the last throw. Before the revision, in 300 towns, the first car could always be hooked without entering dark water, as could 1,161 of 1,200 later cars.

## Revision after the independent review

Each finding was run against the earlier build first, then against the new one.

| Finding | Earlier build | Now |
| --- | --- | --- |
| Play went on at 0 m of rope (`src/game/sim.ts` `step`) | Phase play at 0 m; towing in gave 230 points and 1 m | The throw ends the round before towing, coils or delivery. A hint, the throw line and the Hook button warn first |
| Start panel narrower than its content (`src/styles.css`, short frames) | At 360x480 the panel ended at 274px, Start at 293px; at 360x360 450px of content | Panel 12 to 348px; nothing outside it and nothing to scroll at either size |
| A second tab overwrote a higher best score (`src/game/game.ts` `react`) | 400 became 250, both "New best score" | Stays 400; the second tab says "Score" |
| Edge timers covered each other (`src/game/overlay.ts` `markers`) | 13 of 25 sampled towns, some with identical positions. The exact moment in the report's town 32 was not hit: its two timers were 49px apart when sampled | 0 of 25; closest 44px, for a 40px disc |
| A tap on a far car hooked a nearer one (`src/game/sim.ts` `throwHook`) | Rope 26 to 21 m, wrong car hooked | Rope stays 26 m, "Too far to hook". A tap between two cars picks the nearer to the finger |
| Result heading clipped in short landscape (`src/styles.css`) | At 568x320 the heading started at -7px | Heading at 41px, Play again ends at 279px, no scroll |
| Water moved with reduced motion (`src/game/scene.ts` `render`) | Shader clock ran | Clock held. Buoys, floating cars, waving and the beacon also hold: two frames 0.7 s apart had no visible difference |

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

- One pixel of the menu can scroll at 320px high with mouse wording and a saved best score. Nothing readable is cut.

- **Frame rate on real hardware.** Only software rendering was available. Figures from before the revision (57 ms a frame at 390x844, 139 ms at 1280x720). Script time was under 1 ms a frame in both, with about 200,000 triangles including shadows. The game lowers its resolution, then shadows, when frames run slow, and that path was not watched on a real device.
- Physical phones and tablets, Safari and Firefox.
- How the sound is heard. The audio context was confirmed to start only after the first press; the mix was not listened to.
- A screen reader session and native 200% zoom. Driving is visual and has no screen reader equivalent.
- Link previews: `og:image` is relative until the final address is known.

## Completion

Complete for the stated scope, with the limits above.
