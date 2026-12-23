# Ink Cavern: owner's 13 notes

Owner delegated the direction. This file is the locked brief for the work. Evidence and the before captures are in `output/notes13/` (untracked). The annotated frames are in `E:/Hale/Hex/local/annotations/1797893626905-6e234d1b4269246e55d313366515e0db.hexannotation/`.

The later placement pass seats the ShopTR purse on the stones behind the fox and the PowerCanvas brush upright in the brass desk pot. The table below records the original review.

## Art direction: "the room does the pointing"

The cavern keeps its realism, palette, cameras, films, pours, fox, frog, broom and scrolls. Controls that look like a website laid over the room go away. Their jobs move into things that could be in the room. Everything clickable is marked the same way, by the cave's own light.

| Note | What the owner asked | Decision |
| --- | --- | --- |
| 1 | Dislikes the "chandelier", the hanging dried bundle above the desk and shelf | Remove the bundle and its cords completely, from every view and heading. No replacement hanging object. The shelf and rock behind it must read as finished. |
| 1, 2 | Some items are not obvious. The purse is hidden behind the potions at the right edge | Move ShopTR's purse to a clear spot with a believable support, unobstructed by flasks or cauldron, wholly in frame from the Grotto and the Workshop on desktop. On phones it is wholly visible from the Workshop. |
| 3, 4 | The brush floats behind the quill and looks accidental | Make it read as an artist's brush that floats on purpose: upright-ish, slow bob and turn, wet magenta pigment trailing as a painted stroke in the air. Place it above and right of the quill in the open gap by the arch (circled in frame-04), clear of the quill, the house and the broom's whole flight path, from Grotto and Writing desk. |
| 5 | Cannot tell which items are clickable | One consistent signal for all nine relics, the cauldron, the bottles and the grimoire. See Affordance. |
| 6, 7, 8 | Replace "Text index" with a grimoire on a stand in the empty wall between the moon-dial shelf and the bottle shelf (Grotto, about 150° heading, frame-08), open, with pages to flip | See Grimoire. |
| 9, 10, 11 | "I don't like how, when I'm at the writing desk, I have this kind of option" (the "Walking house" button) | Remove the visible button at every stop and size. The house itself is the control. |
| 12 | Interactive experience without buttons, scroll and touch. "Instead of having all of these [nav row], we need settings but in a more natural way" | Remove the nav row and the round previous/next arrows, "Return to the grotto" and "Recenter" buttons. Nav moves into the grimoire. Settings become a lantern. See Lantern and Travel. |
| 13 | A boring mode toggle, outside settings, that switches to a normal static site whose own button leads back to the cavern | See Boring mode. |

## UX

### Affordance
- Diegetic: a warm firefly keeps to each interactive object, and the object's edges catch a slow, soft shimmer. The free fireflies over the spring stay green-white, so amber means "touch me".
- Hover or keyboard focus: the shimmer strengthens, the object lifts a little and a small handwritten paper tag names it (`Pigment brush · PowerCanvas`). The tag sits by the object, not in a bar at the bottom.
- Touch has no hover. On arrival at a stop, the visible interactive objects brighten one after another and their tags show briefly. Tags never overlap one another, the masthead or the waymarks, and never leave the screen.
- Reduced motion and lightweight: a steady glow, no movement or sequence. Colour is never the only signal, because the tags are text.
- Every destination must be visible and clickable from at least one stop without turning, at 1440x900 and 390x844, with a 44px effective touch target. Which stop shows which relic is listed in the technical plan.
- Every object keeps a real, focusable DOM control with the same name, visually hidden until focused. Focus shows the object's tag and highlight.

### Grimoire
- A large old open book on a carved lectern, lit by its own candle, standing on the floor in the owner's marked spot. It is a sixth stop, "Grimoire". The waymark row ends with a small open-book glyph for it, which is where "Text index" was.
- Tapping the book leans the camera in until the spread is readable. Desktop shows a spread, phones one page at a time.
- Turning a page is direct manipulation: the page lifts, curls and follows the finger or pointer, and completes or falls back on release by distance and velocity. Scroll, arrow keys, page corners and swipes also turn. A paper sound plays when sound is on.
- Pages: contents, one entry per project (7), curriculum vitae, experience, about, contact. The contents page links to each. A project entry has its relic's ink drawing, name, one-line summary, role, technology, and two written links: fetch the object (existing relic view) and pour it (existing brew). CV, Experience, About and Contact entries link to their existing full scrolls. Contact shows the email and GitHub directly.
- Closing a scroll or brew opened from the book returns to the same page. Pages are linkable (`#grimoire`, `#grimoire/<id>`). Existing hashes keep working.
- Text is selectable or mirrored in the DOM, in order, for screen readers. Reduced motion changes pages with no curl. If 3D fails, the same content is a plain readable list.

### Travel
- Drag turns, scroll and vertical swipe travel, as today. The stop name and six waymarks stay as a quiet inscription. Waymarks are clickable with 44px targets on touch.
- When the view is turned, tapping the stop name faces front again, with the small needle as the hint. The one-line hint fades for good once the visitor has turned and travelled.
- In the relic view the rotate buttons are hidden until keyboard focus. A short "Drag to turn it" hint replaces them. Close, Look around, film and caption controls stay.

### Lantern (settings)
- A small iron and glass lantern hangs from the top edge at the right, drawn to match the room's lamps. Its accessible name is "Settings". Opening it lets a small paper or brass plate down on the chain with three labelled switches: Sound, Reduce motion, Lightweight graphics. The lantern's own flame reflects state: still when motion is reduced, dimmer when lightweight. Outside click and Escape close it.

### Boring mode
- A visible, labelled control beside the lantern, never inside it, at every size: "Boring mode", styled as a small tag hung in the room.
- It opens a complete, static, conventional one-page portfolio. It must never download three.js, `scene` or `spring.glb`, and must be fast and printable.
- URL `?mode=boring`, with section hashes. The browser Back button works. Root always means the cavern. The destination carries across: the cavern on `#ninth` opens boring mode at NINTH, and back.
- Its way back is unmistakable and ours: "Enter the cavern", a small cave mouth cut into the page with a light inside that brightens on approach.
- Transition: ink drains out of the cavern to leave paper, and floods from the cave mouth on the way back. Under a second, skipped with reduced motion.
- If 3D fails, the failure message also offers boring mode.
- Content from `cavern/content.ts` and `src/data/content.ts` only: intro, seven projects, experience, education, expertise, services, contact, CV download. No invented facts, metrics or testimonials. NINTH copy never uses gambling terms.
- Original identity. The reference, yohannes.site (`output/notes13/ref-d.png`), is near-black with a glyph grid, a giant extended grotesque name at lower left and numbered project panels. Use none of those. Our idea: the archivist's plain inventory of the same nine objects. Each entry carries an ink drawing of its relic. It should be drily funny once, then useful.
- Avoid stock looks: cream paper with a high-contrast serif and terracotta, dark with one acid accent, hairline broadsheet columns, bento cards, gradient text, pill badges, all-caps eyebrow labels.

## Acceptance

1. Each of the 13 notes is demonstrably resolved at 1440x900 and 390x844, with matching before and after captures.
2. No regressions in the seven films, nine pours, relic flights, scrolls, deep links, history, focus return, reduced motion, lightweight mode, WebGL failure, or layouts at 1440, 1024, 768, 390, 320 and 568x320.
3. Frame time p95 on the baseline machine stays within 10% of 14.3 ms (desktop) and 14.2 ms (phone emulation). Draw calls stay under 330.
4. Boring mode: keyboard complete, visible focus, AA contrast, no horizontal overflow at 320px, no 3D requests.
5. `npm run build`, `scripts/verify-cavern.cjs`, `scripts/verify-cavern-phase5.cjs`, `scripts/check-pour.cjs` and a new `scripts/verify-notes13.cjs` pass, updated where a removed control was the test's handle, without weakening what they assert.

Out of scope: committing, pushing, deploying, the retired `src/components` TV app, and shrinking `spring.glb`.
