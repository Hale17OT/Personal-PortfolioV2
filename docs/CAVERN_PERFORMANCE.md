# Ink Cavern performance pass

Neon and Opus 5.6 profiled commit a6e6519 separately, then cross-examined each other. Evidence: `output/perf/{opus,neon}/{REPORT,ROUND2}.md` (local, gitignored). This is the settled plan. The owner approved the current look, so the target is the same picture, delivered faster.

## Baseline (first visit, fresh browser, this PC)

| | Desktop, 50 Mbps | Phone profile, 10 Mbps, 4x CPU |
|---|---|---|
| First cavern frame | 20.1 s | 47.2 s |
| Longest freeze | 11.9 s | 10.7 s |
| First visit / later visit | 41.7 MB / 41.3 MB | same |

## A. Cavern (owner: scene builder)

Files: `cavern/scene.ts`, `scene-art.ts`, `affordance.ts`, `familiars.ts`, `main.ts`, `App.vue`, `grimoire/*`, new cavern modules, the model files and their build script, `vite.config.ts`, related check scripts.

1. **Lights.** Keep all 28. Before any material compiles, replace the unrolled point-light loop in `ShaderChunk.lights_fragment_begin` with a real loop that skips lights out of range. `distance == 0` means infinite range and must not be skipped. Throw if the expected chunk text is missing or if a point light casts shadows. Await `renderer.compileAsync` before the scene resolves, including materials on the far side and in the grimoire. Reference: `output/perf/opus/proto/cavern/px.ts`.
2. **Model.** Ship the WebP, deduplicated, re-encoded model gzipped (reference `output/perf/opus/glb/webp-v1.glb.gz`, 15.4 MB). Ship a 1024 px version (12.4 MB) for phones, never for desktops or large tablets. Import with `?url` so both land in immutable `/assets`. Decide by the first bytes (`1f 8b` or `glTF`), never by the name or headers. Use `DecompressionStream`; where it is missing, lazily import the gunzip in three's bundled fflate, so no uncompressed copy is shipped. Move the 41 MB source out of the public folder, so it is kept but not deployed. Commit a repeatable build script that reports sizes.
3. **Early request.** Start the model request in `main.ts` alongside the app and scene imports, never in boring mode. Keep progress, abort, failure and retry behaviour. Do not leave an unhandled rejection.
4. **Pointer.** Raycast bounded blocks, built in idle time, and run at most one hover test per frame. A click must always test its own position. Every target must pick the same object as before.
5. **Shadows.** Refresh the map only on the first frame, on the settled frame after travel, when a relic's or rotor's world transform or visibility changed since the last map, and for the existing `ringShadow` case. The brush stays in the desk pot during room travel. The armillary still sweeps. Do not draw shadow proxies in the main pass. Do not stop the rock casting.
6. **Start-up and paper.** Make `mount()` yield between steps, checking the abort signal after each. Disposal during loading must release everything. Cache the blank page per size and side. Yield between book pages.
7. **Memory.** Release `gltf.parser` after mounting.
8. **Frame caps.** 20 fps behind the profile scroll when not roaming, 30 fps for a settled open book. Full rate returns on the first frame of any travel, page curl, drag or close.
9. **Newt.** Skip its vertex and normal rebuild while it is off screen, without a visible jump on return.

## B. Boring mode and delivery (owner: boring builder)

Files: `cavern/boring/*`, `cavern/design/type.css`, `index.html`, `vercel.json`, `cavern/scroll/vellum.webp`, related check scripts.

1. **Lamp.** Move the flicker to CSS keyframes on a new wrapper group, so the loop still owns the light's own opacity and scale. The loop sleeps when nothing changes, wakes on pointer movement, and stays awake until the response settles and while dusk or ending animation needs it. Honour "Still the drawings" and reduced motion. The flicker keeps its present character.
2. **Fonts.** Preload the three boring-mode fonts in boring mode only, early enough to stop the shift. Add fallback metrics.
3. **Parchment.** Re-encode `vellum.webp` at 1440 px, near quality 85, under 260 kB.
4. **Headers.** Long caching for `/fonts` and `/films`; they are not hashed, so do not mark them immutable for a year. Drop the dead `/showcase` rule only after confirming that nothing uses it. Keep every security header.

## Not doing

Fewer lights, simpler rock, rock without shadows, deferring the far side, stopping the settled book, lazy overlays.

## Later, needs the owner

512 px phone textures, automatic resolution on slow GPUs, warming the first settings and relic open.

## Accept when

| Check | Limit |
|---|---|
| Fresh browser, unthrottled: first frame / longest task | < 2.5 s / < 700 ms |
| First visit bytes, desktop / phone | < 16.5 MB / < 13.5 MB |
| Later visit bytes | < 50 kB |
| Model request start, desktop | < 150 ms |
| Pointer move p95 | < 5 ms |
| Shadow refreshes, leaving the book | at most 5 |
| Memory in ArrayBuffers | < 95 MB |
| Picture against baseline, settled views | desktop at least 42 dB, phone at least 40 dB, and no difference visible side by side |
| Boring mode, idle at the top | 0 loop frames per second |
| Boring mode phone CLS, 3 runs | < 0.05 |
| Existing checks | all pass |

## Result (2026-12-23, combined build)

Same benchmark, server and throttling for both builds, fresh browser, median of 3. Local evidence: `output/perf/final/`.

| | Before | After |
|---|---|---|
| Desktop first frame / longest freeze | 17.9 s / 9.9 s | 4.4 s / 0.5 s |
| Phone profile first frame / longest freeze | 49.1 s / 12.2 s | 15.2 s / 0.8 s |
| First visit, desktop / phone | 41.7 / 41.7 MB | 15.8 / 12.8 MB |
| Later visit, normal window | 41.3 MB | 964 B |
| Desktop GPU-bound frame, six stops (5 alternating runs) | 3.27 / 2.83 / 3.32 / 1.58 / 2.65 / 1.40 ms | 2.39 / 1.72 / 2.21 / 1.07 / 2.31 / 1.08 ms |
| ArrayBuffers | 157 MB | 89 MB |
| Boring mode at rest | 153 ms/s | 1 ms/s (the ending lamp still animates) |
| Boring mode phone CLS | 0.20 | 0.00 to 0.03 |

Unchanged: CPU per frame at 4x slowdown, phone-size GPU time on this PC, and the first opening of settings, a relic or the book on desktop (about 110 to 145 ms).

All 11 existing checks and `check-cavern-performance.mjs` pass on the combined build. `verify-notes13` needs an uncapped browser: at 60 Hz a frame takes 16.7 ms, above its 15.6 ms limit, and the old build fails the same way.

Shadow refreshes, before and after: leaving the book 85 and 1, stop 3 to 4 85 and 18, stop 0 to 3 85 and 81. These readings predate the fixed brush placement in the desk pot. The prior brush home moved with each stop.

Not tested: real phones, Safari, integrated GPUs, live Vercel headers.

## C. Boring mode first, cavern loading behind it (owner's decision, 2026-12-23)

Every visitor lands on boring mode, which appears in about a second. The cavern downloads quietly while they read, so entering it feels close to instant.

1. **Addresses.** The plain address opens boring mode. The cavern is `?mode=cavern`. `?mode=boring` keeps working for links already shared. Any other value opens boring mode. Hashes without a mode open boring mode at the matching section through `inventorySection`. Links between modes keep the visitor's place in both directions, and Back, Forward, reload and saved preferences work as before. The noscript text stays.
2. **Background load.** Start only after boring mode has loaded, its fonts are ready and the page is idle. Use low priority. Load what entering needs: the cavern code, styles, fonts and the model file this device would choose. Never parse the model, create a WebGL context or compile shaders in boring mode.
3. **Boring mode stays as fast as it is.** Its first content, layout shift, idle work and scrolling must not get measurably worse.
4. **Courtesy.** With `saveData`, or `effectiveType` of `slow-2g`, `2g` or `3g`, do not download unasked. Start on clear intent instead: hover, focus or touch on either cavern entrance. Where the browser does not report the connection, load as normal. Pause nothing visible. A failed background load is silent, and entering still works.
5. **Entering early.** If the visitor enters before the download finishes, it must not start again from zero. Prove this with a measurement. Prefer the smallest reliable mechanism, and state what happens in a private window and in Safari and Firefox.
6. **Entering.** The existing lamp and ink transition stays as it is.

| Check | Limit |
|---|---|
| Phone profile, plain address, first content | within 10% of `?mode=boring` before this change |
| Boring mode phone CLS, 3 runs | < 0.05 |
| Model request | never before load and fonts are done |
| Longest task in boring mode caused by the background load | < 50 ms desktop, < 100 ms at 4x CPU |
| Entering after the download, desktop, fresh profile, normal window | cave visible < 2.5 s, model bytes downloaded again: 0 |
| Entering halfway through the download | under 65% of the model downloaded after the click |
| Existing checks | all pass, changed only where they assumed the old default address or no model request |

### Section C result (2026-12-23)

- Click to first cave frame, after the background download finished: 2.2-2.35 s on desktop, 2.37 s at phone size, and 6.0, 4.0 and 4.3 s at phone size with the CPU slowed four times.
- Boring mode is not slowed: first content on the simulated phone has a 944 ms median before and after (one run was 15.2% slower), layout shift is 0.027-0.028, and warming adds no task of 50 ms or more.
- Clicking halfway through keeps the part already downloaded. After a complete warm-up the model costs 0 bytes.
- With data saver or a 2G/3G connection, the download waits until the visitor hovers over, focuses or touches the cavern link.
- All existing checks pass. `verify-notes13` needs an uncapped frame rate, as before. `verify-phase6` had one SVG snapshot mismatch in the builder's run, then passed its retry and four of four repeats. `check-relic-clearance` needed its address match updated for `?mode=cavern`.
- Not tested: Safari, Firefox, real phones, basic laptop graphics and the live Vercel headers.

### Section C review fixes

- The reader retains valid page images across adjacent spreads and holds one turn until its faces are ready. Page scrolling and layout changes invalidate the affected images. Across desktop and phone profiles at 1× and 4× CPU, 144 of 144 turns rendered a curl, up from 121 of 144 on the reviewed build.
- Three alternating runs per profile recorded no main-thread task of 50 ms or longer during the turn window in either build. The worst animation-frame gap was 50 ms in both builds overall, and 45 ms before / 50 ms after on the 4× phone profile. In three isolated trace runs of that profile, the longest renderer main-thread task was 35.7 ms before / 34.1 ms after and the worst frame gap was 72 ms before / 45 ms after.
- The worker join falls back to a normal fetch after 10 seconds without progress (10,001 ms in the regression check). The final chunk restarts the timer while the cache write finishes. A test with a three-second cache commit delay used one model transfer. Chrome's five-minute service-worker event limit still applies. In the 35 kB/s repro, Chrome resumed the remaining 2.0 MB after expiry and rendered at 370 seconds. The reviewed build reported 3D unavailable at 390 seconds.
- A cached model that fails decompression or parsing is evicted before Retry. Returning to boring mode in a tab that already loaded the model skips idle model warming. The private-window repro made one model transfer before and after switching modes.
- The served title and social titles now match boring mode. Cavern mode sets its own title at startup.
- The phase 6 check waits for the initial reduced-motion SVG paint before taking its first snapshot. It passed ten consecutive runs.
- If a page image cannot be drawn, or takes longer than 1.2 seconds, the requested turn goes ahead once without the curl. Before, the book stayed on the same page.
- Scrolling no longer cancels a requested turn. The turn waits for the page to settle, then curls. `check-cavern-turn` covers it: 0 of 10 turns on the previous build, 10 of 10 now.

## D. Hearth fox

The approved 39-joint rig ships as one 798,311-byte GLB compressed with Meshopt and gzip. Both device profiles use it. The boring-mode worker warms it alongside the room, and the scene includes it in shader prewarm. A failed download leaves the room available. The fox uses a small height grid made from the Bed mesh and draws its contact decals in one batch without requesting a shadow-map refresh. Each bone's faces are split into patches of at most 48 for picking, so a pointer ray skins only the few it crosses. Clicks stay on the visible surface and leave the purse independently selectable. Rebuild the packed file with `node scripts/build-cavern-models.mjs --fox`.

Packing moved any mesh vertex by at most 0.002 mm and any sampled paw joint by at most 0.038 mm. The live desktop sweeps measured between 0.67 and 1.33 mm of planted-paw movement, against a 3 mm limit. The purse now rises before crossing the aisle and descends vertically at its home. It cleared the fox in 248–251 sampled flight frames per run across four lift and return sequences. The 1440 × 900 and 390 × 844 captures and the full click-started recording are in `output/fox/live/`. The files named `*-scene-*` hide the manuscript for clearance inspection.

Three alternating runs per build and viewport used fresh, uncapped Chrome contexts, loopback Vite preview, and the RTX 5060 Ti. The app handled frame pacing. Frame intervals and main-thread render times are p50 / p95 in milliseconds. The baseline is `output/perf/placement-dist`. The phone results use a 390 × 844 viewport at DPR 3 on the same PC.

| Measurement | Desktop baseline | Desktop asleep | Desktop walking | Phone baseline | Phone asleep | Phone walking |
|---|---:|---:|---:|---:|---:|---:|
| Frame interval, ms | 12.0 / 12.2 | 12.0 / 12.2 | 12.0 / 12.2 | 12.0 / 12.1 | 12.0 / 12.2 | 12.0 / 12.2 |
| Main-thread render time, ms | 2.9 / 3.6 | 3.1 / 3.7 | 2.5 / 3.1 | 3.0 / 3.5 | 3.2 / 3.7 | 2.5 / 3.2 |
| First room frame, seconds | 1.785 | 1.871 | | 1.721 | 1.722 | |
| Cold transfer, MB | 15.824 | 16.628 | | 12.834 | 13.638 | |

The fox response transferred 798,611 bytes including HTTP headers. The desktop and phone totals are 0.128 and 0.138 MB above the earlier Section A budgets. With the brush seated at the desk, the current build captured one shadow refresh leaving the book, one from stop 0 to stop 3, and 17 from stop 3 to stop 4. Measurements are in `output/fox/live/bench.json`.

The independent review found that pointing at the fox took 16.2 / 21.6 ms of main-thread time per frame. With the smaller patches it takes 5.2 / 6.4 ms, against 2.6 / 3.1 ms with the pointer still. At 4x CPU slowdown it fell from 81.6 / 90.2 to 29.9 / 38.1 ms. Turning motion off during a walk now returns the fox to sleep, and `check-fox` covers hover cost, keyboard travel to the fox and hearth paw contact.

Notes 13 measured a travel, book and inspection peak of 321 draw calls on desktop and 302 at phone size. The cache regression checks that the inventory page leaves the hashed fox download to the worker, cavern entry reuses the cached bytes, and a damaged cache entry is evicted and fetched once.
