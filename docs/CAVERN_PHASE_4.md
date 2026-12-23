# The living cavern

The production entry is `cavern/App.vue`. This phase adds procedural Three.js rigs to the Archivist scene. The packed Blender master remains the source for the physical room. The new rigs, animation data and synthesized audio live in the repository and add no model or audio downloads.

## Motion study

The 36-second sequence begins with one folio gliding away from the library. Its cover hinges open and a curled sheet turns at 5–8.5 seconds. It lands near 16 seconds. The second folio leaves its shelf at 10 seconds and turns a leaf at 18–21.5 seconds. Three separate quills work above the desk. The ivory nib returns to the inkwell around 24 seconds. Reduced motion holds a stationary pose and still allows direct selection.

Seven lantern moths circle the waterfall and retreat when a station opens. The sleeping fox by the hearth breathes and raises its ears as the house lifts. Look along the drawer behind the cauldron in the brewing-table view for the spotted newt. It climbs over the lip and lifts its head when the visitor approaches. The newt is small and partly occluded from the entrance.

The room clock advances only on visible frames. Selecting a station parks the books and quills and moves the moths toward the spring. Resuming from a hidden tab or an offscreen section resets the previous frame time to avoid a jump. All motion uses the existing render loop.

## Sound

Settings → Sound enables audio for this visit. The site starts silently. Water, fire, bubbles, paper, scratching and the selection bell use filtered noise or oscillators synthesized in the browser. Stereo placement is fixed to the desk, spring and workshop. A shared master gain and context handle mute. The context suspends while the room is offscreen, the tab is hidden or the video dialog is open. The sheet also offers Mute when sound is enabled. Navigation and all visual clues work without Web Audio.

## Reproduction

Build with `npm run build` and run `npx vite preview --host 127.0.0.1 --port 5197 --strictPort`. From a second PowerShell session use the following commands.

```powershell
$env:CAVERN_TEST_URL='http://127.0.0.1:5197/'
$env:CAVERN_BROWSER_CHANNEL='chrome'
$env:CAVERN_EVIDENCE_DIR='output/phase4/release'
node scripts/verify-life.cjs
$env:CAVERN_EVIDENCE_DIR='output/phase4/release/final'
node scripts/verify-cavern.cjs
node scripts/check-cavern-touch.cjs
$env:CAVERN_EVIDENCE_DIR='output/phase4/release/stations'
node scripts/capture-stations.cjs
```

The cycle test captures 13 samples plus the house lift and station reactions. It measures output at the Web Audio master, tests suspension, checks that the clock stops offscreen and compares reduced-motion images byte for byte. Its audio check confirms signal, not subjective mix quality. Local evidence is excluded from version control. Desktop Chrome uses an RTX 5060 Ti and phone sizes use emulation. The full 41.3 MB scene still loads in lightweight mode.

Sol Medium authored the library rigs. Astra High sculpted the original fox, since replaced by the walking one described in `docs/CAVERN_PERFORMANCE.md` section D. The supervising agent implemented the newt, moths, clock integration, sound and verification harness and adjusted staging after inspecting the browser renders.

## Measured results

The production build, journey, 21 object taps at seven screen sizes, 25 station captures and a complete desktop cycle passed. Independent technical review reproduced the motion and sound controls. The settled 1440 × 900 cycle ranged from 150 to 151 draw calls, about 1.05 million triangles. A shadow refresh during a camera transition can temporarily double that count. Vite warns that the lazy scene bundle is over 500 kB.

A separate stereo probe measured greater left-channel energy for the nib and greater right-channel energy for the workshop. The spring was near center. These are digital measurements before the speakers. The [local gallery](E:/InkCavern/Phase04/index.html) includes a 1440 × 900 silent recording and key poses.


The independent visual walk passed with a concern that the parchment obscured the ear movement on a phone. The final lift raises the ears in 155 ms and rolls the sheet in after about 370 ms. Keyboard focus on a button or link bypasses the initial reveal. Reduced motion skips it. The second page turn and the tawny quill stay lower in the frame. See `ears-390.png` and `ears-1440.png` in the release evidence folder.

### Final visual recheck

Independent Chrome review passed at 1440 × 900 and 390 × 844 with touch. The ears rise before the parchment enters. On a phone the reaction is visible for about 200–250 ms before the full-width reading sheet covers the fox. On desktop it remains visible beside the sheet. Skip, closing, keyboard focus and both reduced-motion paths passed. The tawny quill briefly crosses a front leg below the gears. The review sampled book drift at contact-sheet scale. Evidence is in `output/phase4/recheck`.
