# The Archivist · Phase 3

Hale chose the Archivist study with the Abbey's height and the Foundry's ironwork. The approved panoramic concept lives in E:/InkCavern/Phase03/Directions.png. Creative Studio record grotto-materials is in studio.json beside it. The owner authorized testing and independent reviews of Phases 3 and 4. The first contact is the lit clock house over the writing slab. The spring recedes behind the cleared flight path. Portrait uses a separate camera, with the raised house above the reading sheet.

## Editable sources and runtime

- Blender 4.5.17 LTS. E:/InkCavern/Phase03/archivist.py opens against Phase01/Final/Spring.blend and reuses the local Phase02/produce.py construction helpers. See Phase03/Brief.md for the exact source chain. Archivist.blend and Turntable.blend remain outside the website. Preserve Phase 1 and Phase 2 for regeneration.
- Original geometry and surfaces for this portfolio. No downloaded model packages or concept images enter the build. Static stone strata, roots, workshop details, bindings and brass join by material. Local ray occlusion is baked onto vertex colors. Three.js adds material relief, shadows, lights, instanced embers and falling drops. Rigid groups retain independent transforms. The GLB is a delivery asset, with the editable recipe kept separately.
- A clean Blender import of cavern-public/spring.glb retained House, Wayroot, Cauldron, Brew, Desktop, Portrait and Index, 36 materials and 22 meshes with vertex colors. Blender uses Z up, the runtime uses Y up.
- Phase03/film.py renders the revised house. FFmpeg decoded all 144 frames of cavern-public/study.mp4, a 512 square, six second silent H.264 turntable. The player remains beside the potion on desktop and below it on mobile. Fresh product footage is still needed.
- Camera movement in cavern/scene.ts is confined to the room. Horizontal touch exploration leaves vertical scrolling available. A press and release must land on the same target within the movement threshold. Named links support visitors who cannot pick small objects. Reduced motion and lightweight mode disable camera exploration.

## Evidence from the integrated build

Run npm run build and serve dist with Vite preview on 127.0.0.1 port 5197. Set CAVERN_TEST_URL to that local URL including the trailing slash and CAVERN_BROWSER_CHANNEL to chrome. Set CAVERN_EVIDENCE_DIR to output/phase3/final for node scripts/verify-cavern.cjs and output/phase3/stations for node scripts/capture-stations.cjs. Run node scripts/check-cavern-touch.cjs against the same URL. The current cavern entry replaces the TV workflows as described in CAVE_LAIR_BUILD_PLAN.md.

The production journey suite passed. All three targets opened after a horizontal swipe at 1440, 1024, 768, 390 and 320. The 320 check measures the canvas again after focus restoration scrolls the page. The first staging pass showed bright floor speckling and a rock encroaching on the shelves. The corrected renders reduce surface relief, clear the bookcase, widen the portrait table view and add a clock, framing and a threshold. Use the playback captures in final to see decoded video. Station captures can catch the native player before its first paint.

The 9,285,672 byte GLB drew 159,336 triangles in 84 calls. Median frame time was 16.7 ms in both 38-sample runs on an RTX 5060 Ti with Chrome 159 at DPR 1. The 390 viewport is desktop emulation. Cache state differs and this is neither sustained load nor physical phone evidence. Vite warns about the size of the deferred Three.js chunk.

Creative production and integration by the parent Astra. Sol Medium authored camera input and the station harness. Independent review pending.

## Review corrections

The previous import, size and station notes describe the first pass. Astra and Opus reproduced the tablet layout failure. The tall layout now follows the same 6:5 media query in CSS and camera selection. The station script starts muted playback and waits for a presented frame. An artificially early frame timestamp (50 ms) completed quill writing at widths 320 and 390 without page errors after clamping elapsed time. The spring has a raised basin and a moving translucent cascade. The idle brew is pearl. The stone no longer uses a contour threshold and the iron is lit from farther away.

The latest archivist.py writes E:/InkCavern/Phase03/raw.glb. From the repository root run:

    npx gltfpack@1.3.0 -i E:/InkCavern/Phase03/raw.glb -o cavern-public/spring.glb -kn -km -vpf -vp 16 -cc -ce ext

The Three.js loader uses its bundled Meshopt decoder. The 1,474,624 byte result preserved live pivots, with 135,046 rendered triangles and 84 draw calls. Chrome measured 16.7 ms median, 16.7/16.8 ms p95 at desktop/phone widths. First frame took 2140 ms and 161 ms respectively, so the smaller download does not establish faster startup. Updated evidence lives in output/phase3/revised.
