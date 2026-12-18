# Archivist cavern in 360°

The Creative Studio decision in `output/turn360.json` locks the Archivist direction for `cavern360`. Use [the scrying baseline](CAVERN_SCRYING.md) for the approved room, five stops (opening grotto, writing desk, stone arch, hidden spring and workshop), professional scrolls, films and seven ingredients.

| Requirement | Implementation and acceptance |
| --- | --- |
| Look around at all five stops | Add continuous, wrapping horizontal yaw around each stop's camera position. Mouse drag, one-finger horizontal drag and keyboard turn controls must all reach a full revolution in either direction. Preserve vertical wheel and swipe travel and access to the existing landmarks. Separate drag from prop activation, leave pinch zoom available, and keep readers and form controls isolated from scene shortcuts. Preserve the view on return from a scroll and offer a way to recenter. |
| Furnish the reverse views | Block and check the back and side walls from all five stops before detailing. Use cave architecture, shelves, storage and small lived-in details to complete newly exposed views. Keep the desk, spring, workshop and exits as recognizable bearings. Check camera clearance, prop interaction and mobile framing at front, side and reverse headings. |
| Make the waterfall read as water | Connect the upstream source, uneven streams and pool in one visible flow. Give the water a fast core and thinner edges with rock deflection, lit spray and localized foam and ripples where it lands. Inspect the whole path from both banks and during a turn. Keep the shape legible with motion disabled. |
| Broaden cavern life | Preserve established familiars and add creatures with distinct silhouettes and behaviors suited to the rock, water and workshop. Replace moths with small warm fireflies that move and flash asynchronously in sheltered pockets. Keep highlights away from controls and freeze motion on request. |
| Refine the manuscripts | Let the quill trace at a reading pace, with a lift between lines. Keep Skip writing, immediate copy with reduced motion, selectable text, accessible reading order and focus return. Use locally served, licensed fantasy type across headings and controls, pair it with legible manuscript body type, and make Close look like a seal while keeping its label and keyboard behavior. |

Complete the scroll pass independently. For the room, prototype yaw and input conflicts first, block the reverse angles next, then tune the waterfall and creature motion in that geometry. Verify a full turn from each stop, including turns across the wrap point, touch travel, keyboard access, prop activation and return from a dossier. Compare desktop, 390 px, 320 px and short landscape captures against the approved Archivist baseline. Record gaps in physical-device coverage and any remaining visual defects.

## Font sources

- [Cinzel by Natanael Gama](https://github.com/google/fonts/tree/main/ofl/cinzel), Google Fonts Latin WOFF2 v26, 500–700.
- [Alegreya by the Alegreya Project Authors](https://github.com/google/fonts/tree/main/ofl/alegreya), Google Fonts Latin WOFF2 v41, 400–700, roman and italic.

Both families ship with their SIL Open Font License 1.1 notices in `cavern-public/fonts/`.
