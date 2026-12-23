# Ink Cavern Phase 5

Phase 5 completes the nine destinations in the approved Archivist cavern. The ordered implementation covers physical relics, inspection, writing and portfolio delivery. The owner approves verification and independent review after implementation.

## Requirements

| Destination | Room object and home | Ingredient and result |
| --- | --- | --- |
| Movn Platform | Walking house on the desk | Wayroot · amber film and case study |
| ShopTR | Leather purse with a brass coin clasp on the stones by the hearth | Merchant’s Mint · jade film and case study |
| Safety Checklist | Folded brass bird on the herb rack | Skyfeather · blue film and case study |
| Power Platform Portfolio | Linked slate rune tiles in a wall niche | Conflux Salt · violet film and case study |
| Folder Icon Generator | Cabinet with enamel tabs on a library shelf | Prism Flakes · coral film and case study |
| PowerCanvas | Worn pigment brush in the brass desk pot | Living Pigment · magenta film and case study |
| NINTH | Nine-faced mineral beside the spring | Ninth Star Dust · indigo film and sports analytics case study |
| CV | Wax-sealed folio on the writing slab | Archive Bark · gold CV and PDF |
| Experience | Cord of guild tokens on a root hook | Memory Resin · copper work timeline |

Every object has a physical home, a readable label, a foreground pose and a reversible flight. The scroll uses the same destination data as the table and text navigation. Keyboard, tap and direct links cover all rows. Keep the project's existing URLs, pearl idle brew and glass pour choreography. Written content is available during media or graphics failures. Case-study claims come from the project registry and existing cavern notes. Profile claims come from the CV-backed portfolio profile. Label screen recordings and illustrative overviews by type. Media production is tracked separately.

## Technical plan

1. Model eight relics in scene coordinates using original procedural geometry and shared finishes. Use the existing house geometry for Movn. Give each model a local inspection center, station support where needed and a destination ID.
2. Extend the existing journey owner and Three.js view transition. A second navigation layer could isolate the gallery, but would duplicate focus restoration, alias resolution and cancellation of camera flights. Keep one journey controller. Preserve existing project slugs as brew routes and use `#relic/<id>` for room inspection, with `#house` still supported. Interpolate live poses on interruption and return to each object's authored transform. Offer drag, rotation buttons and keyboard controls beside the reading surface.
3. Reuse the parchment, selectable text and quill animation for every relic. Begin writing after the lift or reveal the copy immediately when motion is reduced, the visitor skips or graphics are unavailable.
4. Complete the destination registry and case studies. Extend the glass tray with two distinct ingredient vessels and use the same pour state for all rows. Add a semantic index, profile sections, CV download, direct links, metadata, posters and visible caption cues. Write a browser regression harness for the owner-approved verification round.

## Implementation handoff

The existing spring export supplies the walking house and its surroundings. The other relics are authored in `cavern/relics.ts` as procedural meshes with shared textures and materials. Their home positions use the existing furniture and dedicated supports. The existing bottle geometry gains a faceted Archive Bark vessel and a slender Memory Resin ampoule. Both use the existing pouring clock and tint the brew before opening their written result.

The text index exposes `#house` and `#relic/<id>` deep links. The seven project slugs still open the corresponding brew. `#cv` and `#experience` remain plain profile routes, with `#brew/cv` and `#brew/experience` reserved for the table results. Closing a brew opened from a relic or the idle cauldron returns to that origin. Cycling through bottles replaces the current brew entry so it takes one Back or Close to return.

Written content comes from `src/data/content.ts` and the existing cavern project notes. Project video, poster and English captions are loaded by destination under `films/`. The portfolio renders captions over the pool and uses native captions in standard video fullscreen. Share metadata describes the portfolio landing page. Hash routes carry the destination, while crawlers requesting the base page receive the same portfolio metadata for each hash.

## Verification after approval

Run `npm run build`, the current cavern journey and pour checks, and `node scripts/verify-cavern-phase5.cjs`. The new harness supports `CAVERN_TEST_URL` for a production preview and `CAVERN_BROWSER_CHANNEL` for a local browser. It exercises physical room picks, rotation, return poses, nine mobile ingredient controls, both archive brews, visible captions, interrupted flight and pouring, keyboard focus, direct links, WebGL failure and narrow text layouts. Inspect real desktop and mobile renders for object placement and occlusion, ledge contact, parchment composition and motion. These checks and renders are pending owner approval.
