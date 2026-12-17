# Ink Cavern • Phase 2 production

Creative Studio deliverable `playable-grotto` in `E:/InkCavern/Phase02/studio.json`. The owner approved Spring Grotto with the Sinkhole's height and the Cleft's local cyan glow. Direction inherited from `E:/InkCavern/Phase01/studio.json`. No art alternatives requested. Owner authorized verification and independent review on 17 December 2026.

For visitors and recruiters, lead with the warmly lit walking house above the writing slab. Preserve a clear silhouette for the sealed folio and the iron lip. Desktop uses the clearing for a side-by-side reading pose. Portrait needs vertical separation and a direct route to content. Keep the hovering pose legible when motion is disabled. The pot camera looks down through the rim with a clear centre for playback.

## Source ledger

| ID | Production source | Output and purpose |
| --- | --- | --- |
| cavern | Original Phase 1 Final/Spring.blend, expanded in Phase02/Playable.blend | cavern-public/spring.glb, 5,157,048 bytes. Metres, Y up. Three cameras. Browser supplies practical lights. |
| movn | House, centred at the cabin, jointed brass details, slate shingles, chimney and honey windows | Rigid lift and turn. Shadow and sparks remain at the writing slab. |
| movn.dose | Wayroot, pivot in vial body | Cork, metal bands, luminous seed. Follow the brew trajectory separately from the bench. |
| index | Cauldron and child Brew | Iron body, studs and brass rings. The liquid surface stays individually addressable. |
| flight | FlyingBook | Left book with red binding and brass spine. Bank around the open spread. |
| study | Phase02/Turntable.blend, same house isolated under studio lights | cavern-public/study.mp4, silent 512 square, 24 fps, six seconds. Development model study only. Replace with approved Movn recording and captions before release. |

Scene and study authored by Codex for Hale from the original project blockout. Site implementation assigned to GPT-6.2 Sol Medium. Native procedural materials, no downloaded packs, image plates, fonts or old website media in the GLB. No third-party attribution identified for these two outputs. All seven real recordings remain outstanding. Other relics and familiars remain layout studies. Text is the fallback for scene or playback failure.

## Reproduction

Use the local production directory on E with a frames subdirectory. From the checkout root, run the following with Blender 4.5.17 and FFmpeg. Regeneration replaces the GLB and local working copies. Preserve edits first. Append `-- --scene-only` to the Blender command to omit the turntable.

~~~powershell
& E:/Blender/blender-4.5.17-windows-x64/blender.exe -b --factory-startup --disable-autoexec E:/InkCavern/Phase01/Final/Spring.blend --python-exit-code 1 -P E:/InkCavern/Phase02/produce.py
ffmpeg -framerate 24 -start_number 1 -i E:/InkCavern/Phase02/frames/hero-%04d.png -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart -an cavern-public/study.mp4
~~~

## Implementation handoff

Tasks 06–13 are implemented in the shared checkout. The root page starts `cavern/main.ts`. Vite serves `cavern-public` instead of the legacy public folder. The Blender source stays outside the browser bundle. Both exports are present. The old TV source remains in the checkout.

| Entry | Playback | Close destination |
| --- | --- | --- |
| Select the walking house or open `#movn` | Watch from the parchment, `#watch-movn` | Movn parchment |
| Open the brewing table, `#table` | Add Wayroot, `#watch-wayroot` | Brewing table |

`cavern/journey.ts` owns routing, transition cancellation and return targets. `cavern/scene.ts` consumes House, Wayroot, Cauldron, Brew and FlyingBook plus the Desktop, Portrait and Index cameras. `scripts/verify-cavern.cjs` is the new journey harness. The replacement roadmap retires the TV harness at task 06. The old runner targets a different application on port 5174.

## Production verification on 17 December 2026

Run from the checkout in PowerShell. Keep the preview running in a separate terminal. Check that the page title identifies The Ink Cavern before testing.

~~~powershell
npm.cmd run build
node node_modules/vite/bin/vite.js preview --port 5197 --strictPort
~~~

~~~powershell
$env:CAVERN_BROWSER_CHANNEL='chrome'
$env:CAVERN_TEST_URL='http://localhost:5197/'
$env:CAVERN_EVIDENCE_DIR='output/phase2/final'
node scripts/verify-cavern.cjs
~~~

The production build and journey harness passed in Chrome 159 on Windows. Default headless Chromium missed the transient Skip writing control while recording. Use the GPU-enabled Chrome run for the baseline. Vite warns about the 643 kB lazy scene chunk. The desktop and portrait recordings, stills for both routes and performance.json are local evidence under output/phase2/final, outside version control.

| Room sample | First rendered frame from scene initialization | Median / p95 interval | Calls | Triangles | JS heap |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 desktop, 39 intervals | 1014 ms | 16.7 / 16.7 ms | 124 | 68,126 | 17,808,267 B |
| 390 × 844 touch emulation, 38 intervals | 92 ms | 16.7 / 16.8 ms | 123 | 68,034 | 24,224,343 B |

Both use a Ryzen 5 7600X and RTX 5060 Ti via ANGLE D3D11 at pixel ratio 1. These are short idle samples on localhost. The second run may benefit from caches. No physical phone, sustained thermal test or network benchmark is implied. The GLB is 5,157,048 bytes. Geometry buffers total 5,081,592 bytes. Two room texture allocations were observed, RG16F 16×16 and RGBA8 64×64 with seven levels, approximately 22.3 KiB of texels excluding render buffers and driver overhead.

## Findings and decision

- The exported scene has three cameras, four emissive materials and distinct House, Wayroot, FlyingBook and Cauldron groups with a Brew mesh. The new reading light separates wood and brass. Portrait framing keeps the feet above the paper even at 320 × 568. The selectable text is revealed along measured lines. The parchment and feather are browser overlays.
- Fixed fragment navigation stealing focus after Escape, and a tap opening a dialog on pointer release then activating its backdrop or a link. Wayroot taps opened the table at 320, 390, 768, 1024 and 1440. The vial's visible pick area is narrow, about 18–22 CSS pixels across in the sampled centre line. Keep the larger named station links.
- The first recovery test released the stalled import before retry. The independent recheck found that Chrome reused the outstanding import when it stayed blocked. Correction 2 reloads the current URL on explicit retry only if the module has not loaded. The hash survives, but in-memory settings reset. Model failures still retry in place.
- The new `stalledModuleJourney` failed on the first build. On the corrected production build the original route remained held through the 15-second timeout and retry. Chrome requested the scene module twice, rendered before the first route was released, retained `#explore` and showed one canvas. The complete Chrome suite passed again. Evidence for this run is in `output/phase2/correction2`. The table above preserves the initial performance baseline.
- Verified early Escape during lift and brewing, keyboard playback and return, Back, both entry paths, reduced-motion stationary frames, lightweight mode, blocked playback, missing WebGL, NINTH language and fallback widths. The portrait Work entry capture shows the overhead potion clear of the underlying station links.
- The study plays in a native player on parchment beside or below the overhead view. It is not projected onto the liquid. Fresh product recordings remain outstanding. The art is a playable prototype. The room still needs the planned rock, spring, shelf and creature detail.
- The measured cost supports further environment work with another measurement after detailing. Preserve the cyan spring / warm desk separation and keep the lifted silhouette clear. The separate Astra Medium review required by AGENTS identified the focus, loading and portrait issues. It belongs to the author family and cannot provide the separate cross-family sign-off requested by the roadmap. Phase 3 has not begun.
