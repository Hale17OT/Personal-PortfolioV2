# Phase 6: the pen and the lamp

Locked brief. The owner asked for three things: the updated CV in the cavern, fantasy lettering on all text, and a boring mode that is far more animated. They like that the cave mouth lights up in boring mode. The direction was chosen from specimens set over the live scene, and the art direction is delegated.

The cavern's realism, palette, cameras, films, pours, relic behaviour, grimoire physics, lantern, routes and transitions stay as they are.

## 1. The pen: lettering

Every word in the cavern looks written with the same broad-nib quill that writes the scrolls.

| Use | Face |
| --- | --- |
| Titles: name, project titles, stop names, section heads, grimoire heads | Uncial Antiqua, regular |
| Everything else in the cavern: scroll text, book text, tags, controls, lantern plate, captions, status and error messages, bottle labels, canvas-drawn 3D page text | Fondamento, regular and italic |
| Boring mode titles and name | Uncial Antiqua |
| Boring mode handwritten captions and "Enter the cavern" | Fondamento italic |
| Boring mode reading text | Source Sans 3 (kept: this is the plain mode) |

- Self-host WOFF2 with their OFL texts in `cavern-public/fonts`. Never request a font from another host at runtime. Remove Cinzel, Alegreya and Caveat files and declarations once nothing uses them. One shared set of `@font-face` rules, not two.
- Both faces have a single weight. Set `font-synthesis: none`. Create hierarchy with face, size, rubric red and spacing, never fake bold. No all-caps and no small-caps: uncial has its own capitals. No negative tracking that makes letters touch.
- Each scroll title and each grimoire title begins with a larger rubricated versal (oxblood on parchment, a little gold leaf if it reads well), like an illuminated manuscript. The accessible name stays the whole word. The quill-writing animation must still follow the text.
- Reading text is at least 17px on scrolls and in the open book. Controls are at least 15px. Contrast is AA. Long identifiers, `C#`, `.NET` and digits must be legible. If a glyph is missing, use an explicit fallback for it that looks deliberate.
- Canvas-drawn text (bottles in `apothecary.ts`, pages in `grimoire/lectern.ts` and `paper.ts`) must wait for the fonts to load, then use the same faces. No Georgia flash that stays baked into a texture.
- Metrics change, so refit everything: no clipped ascenders, orphaned toolbar wraps, overlapping tags or overflowing book pages at 1440x900, 1024x768, 768x1024, 390x844, 320x568 and 568x320.

Scroll headings also take the cavern's voice. Facts stay plain. Boring mode keeps the plain words.

| Now | Cavern |
| --- | --- |
| Problem | The trouble |
| Design and implementation | How it was wrought |
| Delivery | What came of it |
| Technology | Tools of the craft |
| Technical expertise | Skills of the hand |
| Education | Schooling |
| Philosophy | The maker's creed |

## 2. The CV

Source of truth: `Hallelujah_Abdissa_Full_Stack_Software_Engineer_2026-12-30.pdf`, now copied to `cavern-public/` and `public/` as `Hallelujah-Abdissa-CV.pdf`. Where older copy disagrees, the CV wins. Never invent. Do not put the phone number in page text. NINTH copy never uses gambling words, and NINTH gets **no** repository link, because its public README uses them.

- **Role everywhere:** Full-Stack Software Engineer, with the focus line "AI Integration & Automation" in the boring-mode masthead and the no-script page. Also in page metadata, the no-script page and the masthead.
- **Profile:** "Full-stack software engineer with over two and a half years of experience building web and mobile applications in TypeScript, Vue, Node.js and PostgreSQL. Takes products from first requirements to launch and support, builds AI features into live software, and automates business processes with Power Automate."
- **Location:** Addis Ababa, Ethiopia (UTC+3). Fluent English. List no other languages, as on the CV.
- **Experience,** in this order, with the CV's own bullets:
  1. Freelance Software Engineer, MOVN (movnbids.com), freelance, April 2026 to Present
  2. Junior Developer, Vision Vertex Solutions, full-time, July 2025 to December 2026
  3. Software Consultant, contract, Eaglepoint AI, March 2026 to Present
  4. Software Development Intern, Ethiopian Airlines, July 2024 to June 2025
  The Ethiopian Shipping and Logistics internship is not on the CV: remove it.
- **Education:** BSc in Software Engineering, Addis Ababa Science and Technology University, 2025.
- **Certification:** Microsoft Certified: Power Platform Functional Consultant Associate (PL-200), 2026, ID FB7DBB252DD8EB82. This fills `PROFILE.credentials`.
- **Skills:** exactly the CV's six groups (Languages; Frontend and mobile; Backend; Databases; AI and automation; Testing and tools), replacing the five expertise groups.
- **Movn project:** role "Sole developer", and work the CV's facts into its problem, decisions and delivery: more than 180 API endpoints, AI price quotes that refer to similar completed jobs with a backup quote engine, the mobile app, photo and document intake, Stripe, contract signing, calendar sync, role-based access. Keep the display name "Movn Platform".
- **Power Platform project:** add ROUTE (document approval) and Spend Plan Tracker (budget requests), both in active use.
- **NINTH project:** lead with "A baseball forecasting application with models trained on over 19,000 games, served through a Python service and an Express API."
- **Hstack (new project):** "Workflow system for coordinating AI coding agents. It splits a task into steps, assigns a model to each one, and requires a second review and human approval before work is accepted." Link https://github.com/Hale17OT/Hstack. It has no film. Its object is the **brass armillary** already standing on the writing desk: many rings, one hand.
- Correct any other sentence that contradicts the CV, including the profile introduction.

`cavern/content.ts` exports Hstack separately from `studies`, because relic, bottle and film arrays are indexed 0 to 8:

```ts
export const hstack = { id: 'hstack', name: 'Hstack', object: 'Brass armillary', role, detail, problem, decisions, delivery, stack, href }
```

It appears in the cavern as `#relic/hstack`: a firefly and tag on the armillary like every other object, a slow turn of its rings when touched, and a scroll. It stays on the desk. It also has a grimoire page after NINTH. It has no bottle, pour or film, and no control may suggest one. `#hstack` works in both modes.

## 3. The lamp: boring mode

The idea grows from the part the owner likes. **The drawings are only drawings until the lamp comes near.** The light in the cave mouth is alive. An ember from it goes round the inventory with the reader, and whatever it lights wakes up.

It must feel like one continuous performance, not fade-ups on scroll. Content is never hidden or delayed: with scripts slow, motion off or the page printed, everything is simply there.

1. **Arrival,** under 2 seconds. The cave lamp kindles, its warmth washes over the header, and the name is written in ink, stroke by stroke. The rest of the page is already readable.
2. **The ember.** It leaves the mouth and travels down a hand-inked thread beside the entries, following the reading position with weight and a little lag. It leans toward the pointer. The thread inks itself in behind it and dries. On phones it runs down the specimen column.
3. **The objects wake.** The entry in the lamplight gets a pool of warm light on the paper, its brass catches fire, and its drawing performs once, 1.5 to 4 seconds, then settles in a lit pose. Hover, focus and tap perform it again. Each is a real articulated drawing with weight, anticipation and follow-through, not a wobble of the whole picture:
   - Walking house: windows light one at a time, it rises on its legs, takes a few steps and sits, chimney smoking.
   - Coin-clasp purse: the clasp springs, coins hop out and are counted back in.
   - Folded brass bird: unfolds, beats its wings, circles the entry and lands.
   - Linked rune tiles: a spark runs along the links and each rune lights in turn.
   - Enamel-tab cabinet: drawers slide out in sequence, one holding a tiny folder icon.
   - Pigment brush: dips and paints a coloured stroke that branches into a plan.
   - Nine-faced stone: turns through its faces while star points join into a pattern.
   - Brass armillary: rings turn at different rates and align.
   - Wax-sealed folio: the seal softens, the folio opens and closes, and the seal is pressed again.
   - Guild tokens: swing on their cord with real pendulum lag, one per job.
4. **Opening an entry** unfolds it: height eases, the cross turns, the notes ink in line by line in under 600 ms, and closing reverses from wherever it is. Fast repeated clicks never break it.
5. **Chapters.** Experience strings one token per job on the thread as it is reached. The certification is stamped in wax. Skills, services and contact each get one small idea in the same language, and nothing repeats a generic reveal.
6. **The cave mouth.** The existing glow is the seed. Now it breathes and flickers, brightens as the pointer approaches, and on hover, focus or press dusk falls across the page, light spills out of the mouth over the drawings, fireflies drift out, and the silhouettes of the house, cauldron and waterfall show inside. Leaving restores day. Text stays readable throughout.
7. **The ending.** The page finishes at a large cave mouth drawn across its full width. It swells with light as the reader arrives, and the ember goes home into it. It is the main way back, and uses the existing ink flood. The header mouth stays.
8. **A "Still the drawings" switch** near the header mouth stops all of it. It shares the lantern's Reduce motion preference both ways, and the system setting is respected. Still means a finished, lit, static page.

Limits: SVG, CSS, Web Animations and at most one small canvas. No new dependency, no three.js, no `spring.glb`. At most 30 kB gzipped of added script and drawings. Animate transform and opacity where possible. 60 fps on the baseline machine. Nothing runs off screen or in a hidden tab. No horizontal overflow at 320px. Light and dark, printing, Back and Forward, section links, keyboard use and the cavern/boring transition all still work.

Avoid cream paper with terracotta, bento cards, gradient text, pills and all-caps labels. The blue ink on cool paper, with brass, is the identity.

The inventory line changes to match eight projects. Keep it dry.

## 4. The tassel cord: closing a scroll

Chosen by the owner from mockups in `output/phase6/close/` (`c-d-cord.png`, `c-m-cord.png`, source in `mockup.cjs`). It replaces the red pill on every parchment scroll.

- A red twisted silk cord with a brass bead and tassel hangs from behind the top roll at the right edge. It stays put while the text scrolls, and no title, text, toolbar word or quill ever runs under it.
- At rest it sways very slightly. On hover or keyboard focus the tassel lifts with real lag and a small handwritten tag reads "Roll up". On touch the tag shows briefly when a scroll opens.
- Click, tap, Enter, or a downward drag gives a short tug. The bottom roll then winds up to the top roll, and the visitor is back where they were. A drag released early springs back. The whole close takes under 700 ms and never blocks a second press, Escape or Back.
- It stays one real button with the accessible name "Close" and at least a 44 by 44 px target. Escape and focus return work as before. Reduced motion and lightweight mode close at once, with a still cord.

## Acceptance

1. No text in the cavern renders in Cinzel, Alegreya, Caveat, Georgia or a system face, including inside 3D textures.
2. Every CV fact above appears correctly in the cavern scrolls, grimoire, boring mode, no-script page and metadata, and the served PDF is byte-identical to the source.
3. Every drawing has its own articulated performance, and the page is continuous from arrival to ending on desktop and phone.
4. Existing checks are updated where copy changed, never weakened, and `scripts/verify-phase6.cjs` covers the new behaviour.
5. p95 frame time stays within 10% of 14.3 ms desktop and 14.2 ms phone emulation. Peak draws stay under 330.

Order: lettering and CV content, and boring mode, run side by side with separate files. The armillary follows. Per `AGENTS.md`, the owner is asked before verification and independent review. Committing, pushing and deploying are out of scope.
