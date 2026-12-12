# Safety Checklist / revised product film

## Planning rubric
1. Product: A mobile checklist built for airline ground crews.
2. Core claim: Built for the people on the ground.
3. Hook: Small checks. Essential work.
4. Product visual: Reconstructed checklist interface, animated through Open checklist → complete checks → review readiness.
5. Format: 20 seconds, landscape 1280×720, 30 fps.
6. Tone: expressive product motion; on the ground. in control..
7. Audio: original 76 BPM / felt piano; stereo synthesis with a distinct melody, harmony, percussion, and arrangement. No narration.
8. Caption: Safety Checklist. A clearer path through each check.
9. User journey: Open checklist → complete checks → review readiness.

## Sources and accuracy
Existing portfolio case study in src/data/content.ts. Previously released; not currently on Play Store.
Illustrative records, data, and code; no invented performance claims. Power Platform uses a supplied project screenshot. NINTH covers sports analytics only.

## Storyboard / 20 seconds
- 0–2.4: oversized kinetic hook; fast reveal, readable hold.
- 2.4–5: product interface arrives with depth and staggered elements.
- 5–11: show the meaningful interaction: Open checklist → complete checks → review readiness.
- 11–16.5: hold the result with subtle camera motion and contextual labels.
- 16.5–20: compact brand end card and source-backed capabilities.

## Art direction
checklist gets its own layout and palette: #e8eef6, #102c45, #12615a. No common browser-window template. Motion uses GSAP transforms, product state updates, progress paths, and carefully timed reveals.

## Music cue guidance
76 BPM / felt piano. Score is composed by scripts/create-film-score.mjs. Arrangement repeats on four-bar patterns, with a gentle final fade. Readability is the timing priority; no claim of exact beat synchronization.

## Poster
10.8 seconds: primary product action is complete and the result is visible. Extract and bake as frame zero.

Deliver H.264/AAC with JPG poster. One seekable GSAP timeline; validate runtime, layout, and contrast.
