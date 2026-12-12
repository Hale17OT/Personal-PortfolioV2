# ShopTR / revised product film

## Planning rubric
1. Product: Inventory with a history you can follow.
2. Core claim: Every movement leaves a record.
3. Hook: Know what is in stock.
4. Product visual: Reconstructed inventory interface, animated through Product list → receive stock → movement log.
5. Format: 20 seconds, landscape 1280×720, 30 fps.
6. Tone: expressive product motion; a clearer inventory.
7. Audio: original 98 BPM / rounded funk bass; stereo synthesis with a distinct melody, harmony, percussion, and arrangement. No narration.
8. Caption: ShopTR. Stock, with a paper trail.
9. User journey: Product list → receive stock → movement log.

## Sources and accuracy
Existing portfolio case study in src/data/content.ts.
Illustrative records, data, and code; no invented performance claims. Power Platform uses a supplied project screenshot. NINTH covers sports analytics only.

## Storyboard / 20 seconds
- 0–2.4: oversized kinetic hook; fast reveal, readable hold.
- 2.4–5: product interface arrives with depth and staggered elements.
- 5–11: show the meaningful interaction: Product list → receive stock → movement log.
- 11–16.5: hold the result with subtle camera motion and contextual labels.
- 16.5–20: compact brand end card and source-backed capabilities.

## Art direction
inventory gets its own layout and palette: #eaf0e8, #183a2d, #235f42. No common browser-window template. Motion uses GSAP transforms, product state updates, progress paths, and carefully timed reveals.

## Music cue guidance
98 BPM / rounded funk bass. Score is composed by scripts/create-film-score.mjs. Arrangement repeats on four-bar patterns, with a gentle final fade. Readability is the timing priority; no claim of exact beat synchronization.

## Poster
10.8 seconds: primary product action is complete and the result is visible. Extract and bake as frame zero.

Deliver H.264/AAC with JPG poster. One seekable GSAP timeline; validate runtime, layout, and contrast.
