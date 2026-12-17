# Ink Cavern Phase 3 rebuild

## Direction

The owner extended the `grotto-materials` studio round to authorize a full scene rebuild, including heavier assets. [Directions.png](E:/InkCavern/Phase03/Directions.png) governs composition and materials. Use row 1 for the warm archivist grotto and its foreground-to-background layout, row 2 for the vertical scale of the stonework and spring, and row 3 for aged forged iron and hearth construction. [studio.json](E:/InkCavern/Phase03/studio.json) records the locked blend.

The rejected [wide grotto render](E:/Hale/Coding/Personal/Personal_Portfollio-V2/output/phase3/revised/stations/wide-grotto.png) is the baseline. It shows a distant, small house, broad empty floor, similarly sized smooth rock bands, and a bright polished cauldron. Rebuild the framing, geometry, surfaces, and lighting together.

## Engineering requirements

- Frame the arrival at eye level, close enough for the writing slab to enter the foreground and the Gothic walking house to read as the first focal point. Use the hearth and loaded shelves as a counterweight on the right. A layered arch frames a receding cool spring, with enough overhead height to carry the Abbey reference.
- Build the grotto in editable original Blender sources. Use overlapping stone strata, chipped edges, mortar or fissures, damp lower stone, and roots woven around recessed shelves. Give stone, wood, slate, iron, leather, and glass distinct PBR response through authored color, roughness, and relief. Keep relief stable in motion and light the foreground with warm practicals against cool depth.
- Give the house steep slate gables, projecting timberwork, warm mullioned windows, and readable clockwork legs. Build a soot-dark, hammered iron cauldron with a heavy rim, rivets, and ring handles over a stone hearth with localized ember light. Stage the spring with a falling stream, a visible splash and ripples, and a wet path that draws the eye into the distance.
- Compose independent desktop and portrait cameras around the same world. Reserve quiet space for the existing DOM heading, copy, and controls. Keep them legible without covering the house silhouette or interactive targets. Verify the tablet layout transition and portrait down to 320 px.
- Ship the scene in real-time Three.js/Vue using GLB exports from the editable Blender sources. Preserve pivots, camera markers, and interaction targets. Spend additional geometry and texture budget where the arrival camera can resolve it, and measure transfer size, first frame, draw calls, and frame pacing against the current build.
- Preserve the walking house, Wayroot, and cauldron interactions, including pointer and touch selection, named links, scroll, deep links, history, modal focus and dismissal, and station-specific playback, quill and brewing behavior. Keep reduced motion, lightweight mode, and the established loading, failure, retry, and accessible fallback paths working.

## Implementation and acceptance

1. **Establish the baseline.** Retain the rejected capture and record the current production journey and fallback results. Record camera viewpoints, named anchors, and measured runtime costs. Use the existing Blender source chain documented in [CAVERN_PHASE_3.md](CAVERN_PHASE_3.md).
2. **Prove the arrival composition.** Block the slab, house, hearth, arch, and spring in Blender. Export a playable proof, pair it with the existing Vue shell, and tune desktop and portrait cameras against the rendered layout with live text and controls. Keep scene and camera ownership in `cavern/scene.ts` and presentation, fallback, and journey state in Vue and `cavern/journey.ts`. A second scene stack would duplicate picking, transitions, and failure handling.
3. **Finish one representative view before expanding.** Apply the hero materials and lighting across the arrival frame and bring the water and hearth to their intended runtime appearance. Compare actual browser renders side by side with row 1 of Directions and the rejected baseline. Check row 2 for depth and height and row 3 for iron and hearth. Review a desktop and portrait capture for eye-level scale, silhouette, material separation, water depth, and unobstructed text. Resolve composition and surface gaps before finishing the station views or adding more props.
4. **Complete the stations and verify the production build.** Run `npm run build`, `node scripts/verify-cavern.cjs`, `node scripts/check-cavern-touch.cjs`, and `node scripts/capture-stations.cjs` against local production preview. Inspect 1440, 1024, 768, 390, and 320 px renders and exercise fallback on a forced scene failure. Compare performance under matching browser, device, viewport, DPR, and cache conditions. Record any tradeoff from the heavier assets and verify the journey and fallback before accepting the rebuild.

## Implemented room and evidence

The camera looks across the desk at a Gothic clockwork house, a central cascade and a recessed workshop. The loaded scene uses separate moving roots for the house, book, vial and brew. The water, steam, flame and liquid shaders share the room clock so reduced motion and lightweight mode can hold a steady frame. The overhead screening currently shows a six-second silent house turntable. Movn product footage is still pending.

The editable [master](E:/InkCavern/Phase03/Rebuild/Archivist-Master.blend), [regeneration notes and CC0 credits](E:/InkCavern/Phase03/Rebuild/README.md) and [comparison gallery](E:/InkCavern/Phase03/Rebuild/comparison.html) are local production sources outside the repository. The repository serves the compressed GLB and MP4 from cavern-public. The gallery compares actual Chrome captures to the concept and previous build.

### Reproduce the checks

Run `npm run build`, then serve the production build with `npx vite preview --host 127.0.0.1 --port 5197 --strictPort`. In another PowerShell session run the following commands.

```powershell
$env:CAVERN_BROWSER_CHANNEL='chrome'
$env:CAVERN_TEST_URL='http://127.0.0.1:5197/'
$env:CAVERN_EVIDENCE_DIR='output/rebuild/release/final'
node scripts/verify-cavern.cjs
node scripts/check-cavern-touch.cjs
$env:CAVERN_EVIDENCE_DIR='output/rebuild/release/stations'
node scripts/capture-stations.cjs
```

The touch test checks that all three projected centers land on the canvas before tapping them. This catches links intercepting touches even when they lead to the same dialog. The capture suite covers five camera stops including both paths to playback, at desktop, tablet, tall tablet and two phone sizes. Inspect the legs above the parchment at 320 × 568 and confirm the video frame has painted.

### Rendering cost

Chrome with cache disabled, localhost, RTX 5060 Ti, DPR 1, 180 settled frames per run. The 390 px test emulates a phone on the same GPU. Raw readings are in `output/rebuild/release/benchmark/readings.json`. First frame timings start at scene creation. Browser and shader caches can affect startup even with HTTP cache disabled.

| Build | View | First frame | Median / p95 interval | Calls | Triangles |
| --- | --- | ---: | ---: | ---: | ---: |
| Previous | 1440 × 900 | 2268 ms | 16.7 / 16.7 ms | 84 | 135,046 |
| Rebuild | 1440 × 900 | 2611 ms | 16.7 / 16.8 ms | 119 | 995,573 |
| Previous | 390 × 844 | 157 ms | 16.7 / 16.8 ms | 84 | 135,046 |
| Rebuild | 390 × 844 | 779 ms | 16.7 / 16.8 ms | 108 | 995,551 |

The model grew from 1,474,624 to 41,306,952 bytes. Images account for about 30.6 MB. Lightweight mode still transfers this file. Initial shadow rendering and travel can nearly double the triangle count. Physical handset GPU, memory and battery costs remain unknown. The loader restarts its 90-second inactivity timer on each received chunk. An interrupted transfer still exposes Retry 3D. At 3 Mbps the transfer alone takes about 110 seconds.

### Independent technical recheck

The production scene reached ready in 115.2 seconds at 3 Mbps with cache disabled and zero failed requests. At 568 × 320 the projected cauldron center received the tap and Escape restored focus to its link. At 320 × 568 both legs cleared the parchment. The title and work action had no overlap at 761 × 590, 800 × 600 and 810 × 667. The reviewer verified 15 object interactions and identical reduced-motion frames. Local evidence is in `output/rebuild/astra-final`. The separate project touch suite passed all 21 taps across seven viewports.

### Independent visual recheck

The review cleared the brew, hearth, herb cords and phone framing. A final polish pass softened the rim and replaced blocky screen-space normal derivatives with liquid-space samples. Both handles fit on a 390 px phone. The idle brew still reads slate grey and a few coal gaps are lighter than the concept. Widening the portrait view left more dark space under the title and slightly reduced the size of the house. See `output/rebuild/polish-review/VERDICT.md` and `output/rebuild/polish/stations`. The Phase 4 room adds the moving library and animals after this checkpoint.
