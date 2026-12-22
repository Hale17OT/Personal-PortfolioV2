# Wizard's Lair 3D Portfolio — Master Architectural & Phased Implementation Plan (v2 — Post-Review)

> Phase 1 foundations are on `feature/wizards-lair-foundations` at `44b2634`. Phase 2 is in progress. The Phase 0 hashes describe the original snapshot.
> **Governance:** Pstack Workflow ([`.agents/skills/pstack/SKILL.md`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/.agents/skills/pstack/SKILL.md)) + Graphify AST Navigation ([`graphify-out/graph.json`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/graphify-out/graph.json))  
> **Execution Rule:** Implement each phase in subphase order with the model chosen by the current Task Delivery skill. After completing all implementation subtasks in the phase, ask the owner for approval before starting verification or the independent cross-family review. Resolve accepted findings before advancing to the next phase.

---

## 1. Executive Vision & Core Transformation

Build an atmospheric **Wizard's Lair** inside a purpose-built vaulted tower study. The former living room remains available as a historical reference. The new room supports the following interactions.

1. **Interactive Room Artifacts (Projects, Resume & Work Experience):**  
   Instead of surfing 8 television channels, the room's sideboard risers, carved oak lectern, divination pedestal, and alchemist workbench hold **9 bespoke enchanted 3D relics** representing Hallelujah Abdissa's **7 flagship projects**, **Resume / CV**, and **Work Experience & Career Chronicle** (grounded 100% in [`src/data/content.ts`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/src/data/content.ts) and [`public/Hallelujah-Abdissa-CV.pdf`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/public/Hallelujah-Abdissa-CV.pdf)).
2. **Telekinetic Levitation to the Front of the Screen:**  
   Clicking (or keyboard/dock-selecting) any relic detaches it from its resting spot in the room along a collision-free **cubic Bézier arc**, bringing it floating to a **camera-locked inspection stage** in front of the viewer with gentle zero-gravity bobbing, arcane rim-glow, and interactive drag/keyboard turntable rotation.
3. **Magic Unfurling Parchment Scroll & Animated Feather Quill:**  
   Alongside the floating relic, an aged deckle-edged **magic scroll** unfurls between turned brass/wood rollers while an **animated feathered quill** sweeps across the parchment, inscribing the title and lede in glowing sepia-gold ink (with procedural quill-on-parchment audio) before blooming the full architectural case study, resume, or career chronicle into view.
4. **The Arcane Scrying Cauldron (Replacing the CRT TV):**  
   The 1990 Panasonic CRT, coax cables, wall outlet, and mid-century credenza are replaced by a **forged cast-iron Scrying Cauldron** over glowing hearth embers with a custom GLSL bioluminescent potion shader, rising vapor/sparks, and stone alcove backing. Clicking the cauldron glides the camera over the rim and opens a **Grand Scrying Showing of Everything Hallelujah Has Done** — an interactive master reel & tapestry uniting all 7 live project films, 4 verified career roles, 25 enterprise Power Platform screens, toolkit, education, and CV.
5. **Full Wizard's Lair Room Transmutation:**  
   Modern living-room cues (`Clock`, mid-century credenza, slatted media wall, industrial green broadcast pendant, 1970s Bakelite TV remote) are transmuted into dark stone/charred-oak materials, wrought-iron floating candle chandeliers, a floor astrolabe summoning circle, apothecary vials, stacked grimoires, moonlight window shafts, and a single compact **Arcane Grimoire Compass Dock** (replacing the TV remote without introducing overlapping toolbars).

---

## 2. Repository Baseline, Reproduced Pre-Existing Defects & Invariants

### 2.1 Observed Codebase Baseline
- **Graphify Knowledge Graph:** Extracted across 67 code files into [`graphify-out/graph.json`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/graphify-out/graph.json) (**537 nodes, 719 edges, 40 communities**, `GRAPHIFY_BACKEND=none`, zero LLM token cost).
- **Typecheck & Runtime Baseline:** `npx vue-tsc --noEmit` (`exit 0`), Vite production build succeeds, and official Playwright verification (`14/14`) passes.
- **Baseline Integrity Lock:** SHA-256 hashes of all **195** existing files across `src/`, `public/`, `scripts/`, root configs, and `output/verify-portfolio.cjs` are recorded in [`docs/evidence/baseline_code_hashes.json`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/docs/evidence/baseline_code_hashes.json) (`195/195` unchanged since Phase 0 start; note that 17 tracked files already had uncommitted Retro TV changes relative to `HEAD` `f72ac16`, which are preserved intact).

### 2.2 Reproduced Baseline Defects to Remediate During Migration
Independent adversarial review reproduced two subtle defects in the existing Retro TV codebase that our phased implementation explicitly fixes:
1. **Global Threshold `keydown` Defect ([`src/components/RetroTvWorld.vue:1370`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/src/components/RetroTvWorld.vue#L1370)):** `RetroTvWorld.vue` listens for `Space`/`Enter` on `window` whenever `tvState === 'OFF'` without checking if a `[role="dialog"]` is open or if focus is on an interactive `<button>`/`<a>` (such as `.sr-accessible-rig` project buttons or `.modal-close`). Pressing `Enter` on `Open Movn Platform project` powers the room instead of opening the dialog; pressing `Space` on `.modal-close` powers the room behind the open dialog. **Fix (Subphase 1.2):** Remove the unguarded `window` `Space`/`Enter` power listener (or guard against `[role="dialog"]` and interactive targets `button, a, select, [role="button"]`), relying on the threshold control's own `@click`/`@keydown` handlers.
2. **Swallowed Timeout / False-Green Assertion in [`scripts/verify-about-desktop.cjs:62`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/scripts/verify-about-desktop.cjs#L62):** The script catches `waitForFunction` timeouts silently (`.catch(() => {})`) and logs strings like `Services nav is active: 03 SELECTED WORK` without throwing an error, producing exit code `0` even on section-scroll failure. **Fix (Subphase 1.2 & Phase 6):** Replace silent `.catch(() => {})` logs with hard assertions in our tracked verification runners.

### 2.3 Non-Negotiable Compliance & Content Invariants

| Invariant | Exact Requirement & Engineering Guardrail |
| :--- | :--- |
| **14/14 Compliance Suite (Tracked Self-Sufficient Gate)** | Because `output/` is gitignored in [`.gitignore`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/.gitignore), Subphase 1.1 commits a self-sufficient tracked runner (`scripts/verify-compliance.cjs`) that boots Vite and runs the exact 14 assertions of [`output/verify-portfolio.cjs`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/output/verify-portfolio.cjs) plus the new keyboard/prohibited-term checks. `node scripts/verify-compliance.cjs` is the mandatory fresh-checkout gate at every subphase (with `node output/run-verification.cjs` also run whenever `output/` is present locally). |
| **Immediate DOM Title Text (Quill Trap Guard)** | `verify-portfolio.cjs` asserts `dialog.locator('#project-dialog-title').innerText() === title` immediately when `[role="dialog"]` mounts. Therefore, the **Quill writing effect MUST use CSS mask / clip-path / SVG ink-stroke animation over complete DOM text**, never character-slicing timers that leave `innerText()` partial on frame 0. |
| **Superset NINTH & Lair Prohibited-Term Guard** | `verify-portfolio.cjs` enforces `/betting\|wager\|sportsbook\|odds/i` (note: unanchored `wager` and `odds`, which also reject `wagering`, `wagers`, and `"against the odds"`!). Every build/test check in this plan enforces the strict superset regex `/betting\|wager\|sportsbook\|odds\|\bbet\b/i` across NINTH **and** all wizard lore, cauldron, and scroll copy. |
| **CV-Grounded Truthfulness & 5-vs-7 Project Split** | All Resume, Experience, Education, and Cauldron copy must derive strictly from [`src/data/content.ts`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/src/data/content.ts) and [`public/Hallelujah-Abdissa-CV.pdf`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/public/Hallelujah-Abdissa-CV.pdf). Note that `PROFILE.selectedWork` contains **5** problem/decision entries (`movn`, `power-platform`, `ninth`, `shoptr`, `checklist-app`); the remaining **2** projects (`folder-icon-generator`, `power-canvas`) must source their Cauldron & Scroll cards from canonical `PROJECTS` fields (`lede`, `body`, `stack`, `status`) with zero invented claims. `PROFILE.credentials` remains empty until owner-supplied. |
| **Single Dialog Side-Effect Owner** | Exactly one composable (`useDialogLock.ts`) owns `#app.inert`, `document.body.style.overflow`, and `focusOriginEl` across **all** dialogs so modal-to-modal handoffs (`About/Experience → Project` or `Cauldron → Project`) never drop `inert` or restore focus to an unmounted intermediate button. |
| **Unified `<= 768px` Responsive Breakpoint** | Desktop/Tablet side-by-side (`> 768px`) vs. Mobile stacked (`<= 768px`) layout is unified across `WizardLairWorld` camera/levitation poses, `MagicScrollModal`, `CauldronShowingModal`, and `ArcaneGrimoireDock` (eliminating any `769–900px` mismatch). Every dialog subphase verifies zero horizontal overflow at `320px` **both closed and open**. |

---

## 3. Architectural Shape Comparison (Pstack: *Two Plausible Shapes*)

### Shape A — In-Place Mutation of `RetroTvWorld.vue` + Separate Independent Dialog Watchers
- **Structure:** Mutate the 1,500-line `RetroTvWorld.vue` in place to add cauldron shaders, 9 relics, and Bézier flight, while keeping separate per-component `watch` side effects for `#app.inert` and `document.body.style.overflow` inside individual modals.
- **Rejected Because:**
  1. Bloats `RetroTvWorld.vue` past ~2,800 lines with untestable coupled state.
  2. Separate modal watchers race during handoffs (`About → Case Study` or `Cauldron → Relic Scroll`): the outgoing modal's watcher cleanup clears `#app.inert` and unlocks `body.style.overflow` after the incoming modal sets them, or tries to focus an unmounted handoff button on close.
  3. Because `#app` is `inert` while a teleported `[role="dialog"]` is open, any floating 3D relic turntable listener attached only to `#app` is dead during inspection.

### Shape B (Selected) — Modular `src/scene/*` + Single `useLairState` & `useDialogLock` + Integrated Dialog Turntable
- **Structure:**
  1. **`src/composables/useDialogLock.ts` (Single Side-Effect Owner):** Watches a single computed `activeDialogKind` (`'project' | 'about' | 'scroll' | 'cauldron' | null`). Captures `focusOriginEl` *only* on the `null → non-null` transition, keeps `#app.inert = true` and `document.body.style.overflow = 'hidden'` continuously across `non-null → non-null` modal handoffs, and restores focus on `non-null → null` (with a fallback chain to visible dock/topbar controls if the original trigger collapsed).
  2. **`src/composables/useLairState.ts` (Single State Machine):** Owns `thresholdAwakened` (`boolean`), `activeModal` (`{ kind: 'relic'; relicId: RelicId; section?: string | null } | { kind: 'cauldron'; tab?: CauldronTab } | null`), `hoveredRelicId`, `turntableOffset` (`{ yaw: number; pitch: number }`), `paused`, and `prefersReducedMotion`.
  3. **`src/scene/*` (Focused Pure-TS Three.js Modules):**
     - `lairEnvironment.ts` — purpose-built study architecture, static geometry and GPU resource disposal.
     - `lairProps.ts` — Carved Stone Hearth Alcove, Alchemist Workbench, Carved Oak Lectern, Divination Pedestal, floor astrolabe summoning circle, instanced floating candles, merged bookshelf grimoires/potions.
     - `cauldronAssembly.ts` — Forged cast-iron cauldron, hearth embers, custom GLSL swirling scrying potion `ShaderMaterial`, and rising vapor `Points`.
     - `relicMeshes.ts` & `levitationController.ts` — 9 distinct PBR/shader 3D relics + cubic Bézier flight from shelf to camera-local front stage + turntable offsets.
  4. **Vue Presentation Layer (`src/components/`):**
     - `WizardLairWorld.vue` (evolves cleanly from `RetroTvWorld.vue`), `CauldronShowingModal.vue`, `MagicScrollModal.vue` (housing the interactive **Floating Relic Turntable Hit-Zone** inside the teleported dialog so drag/keyboard rotation works seamlessly while `#app.inert === true`!), and `ArcaneGrimoireDock.vue`.

```mermaid
flowchart TD
    subgraph AppRoot["App.vue (Root Shell + .sr-accessible-rig)"]
        State["useLairState.ts (Single State Machine)"]
        Lock["useDialogLock.ts (Single Owner: #app.inert + Scroll Lock + Focus Origin)"]
        TopBar["TopBar.vue (Arcane Brass Header + #mobile-nav)"]
        World["WizardLairWorld.vue (Three.js r186 Host)"]
        Dock["ArcaneGrimoireDock.vue (Single HUD / <=768px Collapsed Pill)"]
    end

    subgraph SceneGraph["src/scene/* (Pure Three.js Modules)"]
        Env["lairEnvironment.ts + lairProps.ts (Transmuted GLB + Workbenches + Candles)"]
        Cauldron["cauldronAssembly.ts (Cast-Iron Kettle + GLSL Potion + Vapor)"]
        Relics["relicMeshes.ts + levitationController.ts (9 Relics + Bezier Flight)"]
    end

    subgraph TeleportedDialogs["Teleported to <body> (#app.inert = true)"]
        Scroll["MagicScrollModal.vue (Unfurling Parchment + SVG Quill + Turntable HitZone)"]
        Scrying["CauldronShowingModal.vue (Grand All-Works Reel & Tapestry)"]
    end

    State --> Lock
    State --> World
    State --> Dock
    State --> Scroll
    State --> Scrying
    TopBar -->|navigate / hash| State
    World --> Env
    World --> Cauldron
    World --> Relics
    Scroll -->|turntable yaw/pitch| State
    Scrying -->|atomic handoff| State
```

---

## 4. Mathematically Verified Spatial Choreography & 3D Room Mapping

> **Historical layout only.** The measurements below describe the retired room. Recheck sightlines, support heights and first-hit selection against the tower before treating these positions as verified.

All coordinates below were **raycast-tested (including mutual 10-proxy + room-GLB first-hit selection) and frustum-projected** in Three.js r186 against the centered, stripped [`public/models/living-room/living-room.glb`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/public/models/living-room/living-room.glb) (`SketchUp` bounds `[-3.58, 0, -3.56]` to `[3.58, 3.91, 3.56]`, opaque interior floor plane `mesh_406` at **`y = 0.0508 m`**, interior back wall `z = -3.413`, sofa `instance_19` max `x = 0.85`, right bookcase `instance_80` min `x = 2.53, z = -0.92`, sideboard `instance_14` deck `y = 1.067, z ∈ [-3.39, -2.86]`, upper risers `instance_16/18` top `y = 1.329, z ∈ [-3.41, -3.15]`, cabinet `instance_64` front `z = -3.08`).

### 4.1 Verified Camera Presets & Look-Pan Envelope
- **Desktop (`> 1024px`, e.g. `1440×900`):** Position `(1.55, 1.56, 1.05)`, lookAt `(0.35, 1.08, -2.65)`, vertical FOV `46°` + subtle pointer parallax (`±0.06m`). All **10** proxy centers project inside **`NDC.x ∈ [-0.53, +0.80]`, `NDC.y ∈ [-0.35, +0.26]`** with **`10/10` exact first-hit proxy identity (`hitId === expectedId`)** from frame 0 without panning.
- **Tablet (`769px – 1024px`, e.g. `1024×768` & portrait `769×900`):** Position `(1.62, 1.62, 1.35)`, lookAt `(0.35, 1.08, -2.65)`, base vertical FOV `50°` with aspect-ratio horizontal-FOV preservation when `aspect < 1.333` (`fov = min(68°, 2 * atan(tan(25°) * (1.333 / aspect)))`) + optional touch/drag yaw pan (`±0.28 rad`). All **10** proxy centers project inside **`NDC.x ∈ [-0.55, +0.80], NDC.y ∈ [-0.30, +0.22]`** at `1024×768` and **`NDC.x ∈ [-0.60, +0.86], NDC.y ∈ [-0.20, +0.15]`** at `769×900` (`10/10` exact first-hit identity).
- **Mobile (`<= 768px`, `390×844` & `320×900`):** Position `(1.55, 1.68, 1.65)`, base lookAt `(0.68, 1.06, -2.65)`, vertical FOV `58°` + horizontal touch drag-pan (`±0.48 rad` yaw sweep across the study semicircle; **`10/10` exact first-hit identity** across the sweep) + 1-tap summon via collapsed `ArcaneGrimoireDock` pill (`[ ✦ GRIMOIRE · RELICS ▲ ]`).

### 4.2 Verified Hero Centerpiece & 9 Interactive Relics Table (Proxy Centers & Surface Contacts)

*(Note: `Proxy Center (X, Y, Z)` is the exact center of each bounded hit-proxy sphere — `r = 0.36 m` for `cauldron`, `r = 0.20 m` for each relic, seated `0.14 m` above its resting surface `baseY` — and `1440×900 NDC` is the exact Three.js projection of that proxy center.)*

| ID | Portfolio Entity | Enchanted 3D Object Form | Verified Physical Surface Support | Base `Y` (`m`) | Proxy Center `(X, Y, Z)` | `1440×900` NDC `(x, y)` |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| **`cauldron`** | **All Works Showing** (Replaces CRT TV) | Forged Cast-Iron Scrying Cauldron (`r = 0.38m`, proxy `r = 0.36m`; `0.733m` center-to-wall from `z = -3.413` → **`0.353m` rear rim clearance**, **`0.303m`** clear of `0.05m` hearth relief) | New Stone Hearth Dais seated on floor `y = 0.0508m` (`top = 0.16m`, kettle rim `y ≈ 0.88m`) | `0.160` | `(1.18, 0.54, -2.68)` | `(+0.31, -0.35)` `HIT:cauldron` |
| **`movn`** | **01 · Movn Platform** | *Wayfarer's Brass Compass & Miniature Arcane Trunk* | Existing Sideboard `instance_14` right deck (`mesh_52` at `y = 1.067`, `z ∈ [-3.39, -2.86]`) | `1.067` | `(-0.88, 1.21, -2.98)` | `(-0.34, +0.11)` `HIT:movn` |
| **`shoptr`** | **02 · ShopTR** | *Apothecary's Balanced Brass Scales & Sealed Ledger* | New Alchemist Workbench right-front deck (`x ∈ [1.62, 2.38], z ∈ [-2.98, -2.22]`, seated on `y = 0.0508m`, west of `instance_80`) | `0.960` | `(2.22, 1.10, -2.42)` | `(+0.80, -0.06)` `HIT:shoptr` |
| **`checklist-app`** | **03 · Safety Checklist** | *Sky-Navigator's Winged Astrolabe & Rune Tablet* | Existing Sideboard Upper Riser `instance_18` (`mesh_73` at `y = 1.329`, `z ∈ [-3.41, -3.15]`) | `1.329` | `(-0.97, 1.47, -3.26)` | `(-0.32, +0.25)` `HIT:checklist-app` |
| **`power-platform`** | **04 · Power Platform** | *Four-Orb Clockwork Orrery* (Apps, Automate, BI, SharePoint) | New Alchemist Workbench left-rear deck (`top = 0.96m`, seated on floor `y = 0.0508m`) | `0.960` | `(1.78, 1.10, -2.76)` | `(+0.57, -0.01)` `HIT:power-platform` |
| **`folder-icon-generator`** | **05 · Folio (Folder Icon)** | *Prismatic Transmutation Crystal & Guild Crest Stamp* | New Alchemist Workbench upper reagent hutch (`top = 1.38m`, clear of `instance_80`) | `1.380` | `(2.04, 1.52, -2.86)` | `(+0.69, +0.26)` `HIT:folder-icon-generator` |
| **`power-canvas`** | **06 · PowerCanvas** | *Obsidian Runic Compiler Cylinder & Orbiting Glyphs* | Existing Sideboard `instance_14` center deck (`mesh_52` at `y = 1.067`, `z ∈ [-3.39, -2.86]`) | `1.067` | `(-1.38, 1.21, -2.98)` | `(-0.48, +0.12)` `HIT:power-canvas` |
| **`ninth`** | **07 · NINTH** | *Chronos Star-Chart Scrying Sphere* (sports analytics) | New Obsidian Divination Pedestal (`top = 0.88m`, seated on floor `y = 0.0508m` left of Cauldron) | `0.880` | `(0.58, 1.02, -2.76)` | `(+0.09, -0.03)` `HIT:ninth` |
| **`resume`** | **Resume / CV (`Hallelujah-Abdissa-CV.pdf`)** | *Grand Wax-Sealed Master Scroll Case & Velvet Vita Tome* | New Carved Oak Reading Lectern (`top = 1.06m`, seated on floor `y = 0.0508m`) | `1.060` | `(0.36, 1.20, -1.92)` | `(-0.10, +0.02)` `HIT:resume` |
| **`experience`** | **Work Experience & Profile** | *Guildmaster's Four-Crest Reliquary Stand* (4 verified roles) | Existing Sideboard Upper Riser `instance_16` (`mesh_73` at `y = 1.329`, `z ∈ [-3.41, -3.15]`) | `1.329` | `(-1.79, 1.47, -3.26)` | `(-0.53, +0.25)` `HIT:experience` |

### 4.3 Levitation & Unified Breakpoint (`<= 768px`) Choreography
1. **Cubic Bézier Flight (`levitationController.ts`):**
   - Control point $P_1 = \text{lerp}(P_{\text{home}}, P_{\text{front}}, 0.42) + (0, 0.36, 0.28)$ lifts every relic cleanly upward and forward (+Z) out of its riser/shelf before arcing to the camera-front stage.
   - **Desktop/Tablet (`> 768px`) Camera-Local Front Pose:** `(-0.46, -0.02, -1.38)` — floats in the left-front stage while `MagicScrollModal` unfurls on the right (`max-width: 660px`), paired with the left-side Turntable Hit-Zone inside the dialog.
   - **Mobile (`<= 768px`) Camera-Local Front Pose:** `(0.0, 0.28, -1.52)` — floats in the upper-front viewport pocket above the scrollable parchment sheet (`max-height: 62vh` anchored at bottom), paired with the top Turntable Hit-Zone.
2. **Reduced Motion & Pause Compliance:**
   - Under `prefers-reduced-motion: reduce` or `paused === true`, levitation snaps immediately (`t = 1`), zero-gravity bobbing, candle flicker, cauldron GLSL `uTime` advance, vapor particles, cauldron reel auto-advance, and quill stroke timers freeze cleanly, and scroll text renders 100% revealed at `0ms`.

---

### 4.4 From relic to film and back

The visitor can start with a relic or an ingredient. Both paths use the same catalog ID. The room starts with a pearly moonlit brew and no selection. Opening the pot directly shows all works. Choosing one ingredient replaces the previous selection.

| Catalog ID | Proposed ingredient | Brew |
|---|---|---|
| `movn` | Wayfarer’s Lodestone | Amethyst |
| `shoptr` | Merchant’s Mint | Emerald |
| `checklist-app` | Skywarden’s Feather | Burgundy |
| `power-platform` | Fourfold Amber | Honey gold |
| `folder-icon-generator` | Archivist’s Wax | Vermilion |
| `power-canvas` | Runemaker’s Ink | Indigo |
| `ninth` | Ninth Star Dust | Turquoise |
| `resume` | Vellum Shavings | Champagne |
| `experience` | Guildmaster’s Laurel | Pine |

Show the real title alongside the ingredient name and rune, including on keyboard focus and touch. Keep the same order in the bench rack and its accessible picker. A visitor must be able to choose a vial without dragging or hitting a tiny 3D target.

- **Phase 2** reserves nine places on the deferred apothecary workbench, clear of the scales, orrery and crystal.
- **Phase 3** mounts the bench beside the pot. Choosing a vial adds a drop to the liquid and moves the camera directly above the rim. Frame the selected film in the liquid with the brew visible around it. Preserve the film's aspect ratio, offer fullscreen, and keep playback controls readable outside the moving surface. For CV and experience, show the document and career details respectively. Keep the selected title and access to the dossier if playback fails. “All works” clears the tint and selection.
- **Phases 4 and 5** lift the selected object beside the parchment, or above it on mobile. The quill writes the description. A bottom action labelled “Watch [project] video” opens the same overhead view at that exact project. Returning restores the relic, scroll position and focus on the action. Return to the room when entering from the bench. Keep one dialog active across handoffs.
- **Acceptance** covers both entry paths, changing ingredients during a transition, and returning after a failed video load. The latest choice owns the title, tint and sole active film. Pause and reduced motion skip flight, pouring and writing and leave controls usable. Exercise all nine choices by keyboard and touch, including at 320px.

## 5. Imported Skills & Tooling Inventory

All **20** skills are provisioned in [`.agents/skills/`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/.agents/skills) and mirrored byte-for-byte in [`.gemini/skills/`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/.gemini/skills), validated `20/20` via `quick_validate.py`, with upstream commits and SHA-256 hashes pinned in [`docs/vendor/skills-provenance.json`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/docs/vendor/skills-provenance.json):
- **Core Workflow & QA:** `pstack`, `graphify`, `investigate-codebase`, `playwright`, `webapp-testing`.
- **Three.js r186 Engine Suite (`CloudAI-X/threejs-skills`):** `threejs-fundamentals`, `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-textures`, `threejs-loaders`, `threejs-animation`, `threejs-interaction`, `threejs-shaders`, `threejs-postprocessing`, `threejs-performance`, `threejs-asset-pipeline`.
- **UI Craft & Vue 3 (`anthropics/skills` & `vuejs-ai/skills`):** `frontend-design`, `vue-best-practices`, `create-adaptable-composable`.

---

## 6. Self-Contained Phased Implementation Roadmap (Phases & Subphases)

> **Phase exit gates:** Each subphase must be independently buildable, avoid imports from future subphases, keep existing dossiers active until their replacements land, and update affected test assertions alongside implementation. Run the build and runtime suites at the phase exit after owner approval, including the 14/14 compliance suite where it applies. Any check described under a subphase is part of its phase's verification gate.

### Recommended 3D runtime and asset pipeline

- **Runtime:** Keep Vue 3, TypeScript, Vite, and the existing Three.js WebGL renderer. Vue owns portfolio state, dialogs, and keyboard-accessible controls. Three.js owns the room, lighting, camera, hit proxies, and levitation. Continue using Web Audio for synthesized cues and HTML video for the cauldron showcase.
- **Room and props:** Build the tower directly in Three.js with [local masonry, wood and floor materials](vendor/lair-textures.md). Use Three.js geometry for early layout, interaction proxies, and repeated objects such as candles and books. Author the cauldron, distinctive furniture, and close-up relics in Blender, using editable `.blend` source files and separate `.glb` exports for independently selectable relics.
- **Delivery:** Inspect and optimize exports with glTF Transform. Measure transfer size and texture memory before choosing Meshopt or KTX2, and configure Three.js `GLTFLoader` for any compression used. Load the room and focal props first, then defer secondary props and showcase media.
- **Magic and text:** Use Three.js shaders and particles for potion, vapor, and magical effects. Build the unfurling parchment and quill with HTML, CSS, and SVG so dossier text stays selectable and accessible. Keep animation timing in the app so pause and reduced motion apply to the scene and UI together.

---

### Phase 0 — Audit, Graphify, Pstack, Skills & Adversarial Plan Review ✅ *(Complete — Zero App Code Altered)*
- **Subphase 0.1:** Baseline audit + `195/195` SHA-256 lock ([`baseline_code_hashes.json`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/docs/evidence/baseline_code_hashes.json)).
- **Subphase 0.2:** Isolated Python 3.12.16 Graphify setup + code graph (`537` nodes, `719` edges).
- **Subphase 0.3:** `20/20` validated local & foreign skills + [`skills-provenance.json`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/docs/vendor/skills-provenance.json).
- **Subphase 0.4:** Independent `gpt-6.2-astra` (`high`) adversarial review completed; all P1/P2/P3 plan & routing findings reconciled in v2.

---

### Phase 1 — Core Data Contracts, Single Dialog Lock, State Machine & Arcane Audio
*Goal: Lay down rock-solid foundations, self-sufficient tracked compliance runner, single dialog lock, and procedural sound synthesizers while fixing the reproduced baseline keyboard & About-test bugs.*

- **Subphase 1.1 — Canonical Relic Catalog & Self-Sufficient Tracked Runner (`src/data/lairCatalog.ts`, `scripts/verify-compliance.cjs`):**
  - Define typed `RelicId`, `RelicDefinition`, and `RELIC_CATALOG` mapping the 7 `PROJECTS` (explicitly pairing the 5 `PROFILE.selectedWork` notes with `PROJECTS` fallback for `folder-icon-generator` and `power-canvas`), `resume`, and `experience` using the verified `baseY` and bounded proxy centers (`r = 0.20m`) from Section 4.2.
  - Add a self-sufficient tracked compliance runner `scripts/verify-compliance.cjs` (booting its own Vite server and running all 14 assertions from [`output/verify-portfolio.cjs`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/output/verify-portfolio.cjs) plus the superset prohibited-term check `/betting|wager|sportsbook|odds|\bbet\b/i` across `content.ts` and `lairCatalog.ts`) so fresh checkouts never depend on gitignored `output/`.
- **Subphase 1.2 — Single Dialog Lock, `useLairState.ts` & Baseline Keyboard Bug Fix:**
  - Create `src/composables/useDialogLock.ts` as the **sole owner** of `#app.inert`, `document.body.style.overflow`, and `focusOriginEl` across `ProjectModal.vue` and `RetroTvChannelModal.vue` (eliminating dual-watcher cleanup races on modal handoffs).
  - Create `src/composables/useLairState.ts` backed by the **existing** `ProjectModal.vue` and `RetroTvChannelModal.vue` views (no dead links to unbuilt Phase 3/5 modals yet!).
  - **Fix Reproduced P1 Keyboard Defect:** Remove the unguarded `window` `Space`/`Enter` power-toggle listener in `RetroTvWorld.vue` so pressing `Enter` on `.sr-accessible-rig` project buttons opens the project modal directly without powering on the background room, and pressing `Space` on `.modal-close` never toggles room state behind an open dialog. Add automated Playwright regression assertions for both keyboard paths in `scripts/verify-compliance.cjs`, and replace silent `.catch(() => {})` false greens in `scripts/verify-about-desktop.cjs` with real assertions.
- **Subphase 1.3 — Procedural Wizard's Lair Web Audio Expansion (`src/composables/useSound.ts`):**
  - Add zero-dependency procedural Web Audio synthesizers routed through `masterGain`: `playArcaneChime()`, `playLevitationHum()`, `playScrollUnfurl()`, `playQuillScratch()`, and `playCauldronBubble()`.
  - **Exit Gate 1:** `npm run build`, `node scripts/verify-compliance.cjs` (`14/14` + keyboard threshold & `.modal-close` Space checks; plus `node output/run-verification.cjs` when `output/` is present locally), `node scripts/verify-about-desktop.cjs` (strict assertions), and `.\scripts\graphify.ps1 update .`.

---

### Phase 2 — Build the tower study from scratch
*Goal: Replace the imported room with a vaulted, moonlit library. Preserve the CRT and remote through this phase and leave space for the cauldron and ingredients.*

- **Subphase 2.1 — Architecture and framing**
  - Construct the room shell, window reveals, stonework and floor. Compose the opening view around a readable central work area, with enough clearance for camera movement. Remove the living-room model request from the active scene.
- **Subphase 2.2 — Arcane Furniture Builders & Credenza-Clear Study Set-Dressing (`src/scene/lairProps.ts`):**
  - Author all 4 floor-standing support builders seated flush on the retained floor datum **`y = 0.0508m`**: **Carved Oak Reading Lectern** (`(0.36, 0.0508, -1.92)`), **Stone Hearth Alcove & Dais** (`(1.18, 0.0508, -2.68)`), **Alchemist Apothecary Workbench** (`(2.02, 0.0508, -2.62)`), and **Obsidian Divination Pedestal** (`(0.58, 0.0508, -2.76)`).
  - **Explicit Cutover Boundary:** Mount the credenza-clear study props immediately in Subphase 2.2 (**Carved Oak Reading Lectern**, **Floor Astrolabe Summoning Circle**, **Wrought-Iron Floating Candle Chandelier** `InstancedMesh` frozen under `paused`/reduced-motion, and merged static bookshelf grimoires/potions), while exporting `mountCredenzaReplacementSupports()` so the 3 supports inside the retained walnut credenza footprint (`x ∈ [0.27, 2.49], z ∈ [-3.33, -2.59]`) mount atomically in Subphase 3.1 when the credenza retires.
- **Subphase 2.3 — Moonlight, Candlelight & Performance Calibration:**
  - Replace industrial pendant/spot lighting with cool moonlit window shafts (`#8ab4f8`), warm flickering beeswax candle practicals (`#ffb35c`), emerald-gold hearth fill, and midnight fog (`0x07060b`), reframing the camera for the new architecture while keeping existing project/about modals operational.
  - **Exit Gate 2:** `npm run build`, 5-viewport scene renders (`1440/1024/768/390/320px`) with zero furniture intersection, GPU disposal & draw-call check (`<= 65` calls), and `node scripts/verify-compliance.cjs` + strict About flow green.

---

### Phase 3 — The Arcane Scrying Cauldron & "Everything I Have Done" Showing
*Goal: Retire the CRT credenza, mount the back-wall Arcane Supports + bubbling 3D Cast-Iron Cauldron, build `CauldronShowingModal.vue`, and wire the scrying interaction cleanly.*

- **Subphase 3.1 — Credenza Cutover, 3D Cast-Iron Cauldron & GLSL Potion Shader (`src/scene/cauldronAssembly.ts`):**
  - Retire `crt_tv_1990.glb`, walnut credenza, slatted media wall, and coax cables; atomically invoke `mountCredenzaReplacementSupports()` to place the **Stone Hearth Alcove & Dais**, **Alchemist Apothecary Workbench**, and **Obsidian Divination Pedestal** flush on `y = 0.0508m`, and install the forged cast-iron Scrying Cauldron (`r = 0.38m`, proxy `r = 0.36m`, `0.353m` rear rim clearance from `z = -3.413` wall / `0.303m` clear of `0.05m` hearth relief) at proxy center `(1.18, 0.54, -2.68)`.
  - Author custom GLSL `ShaderMaterial` for the swirling emerald-gold-violet potion surface + rising vapor `Points` (strictly honoring `paused` and `prefers-reduced-motion: reduce`).
- **Subphase 3.2 — `CauldronShowingModal.vue` ("A Showing of Everything I Have Done"):**
  - Build the teleported `[role="dialog"]` Grand Scrying Showcase integrated with `useDialogLock.ts`:
    1. **Master Scrying Reel:** Scrubbable/playable showcase of all **7** animated project films (`/videos/movn.mp4` → `ninth.mp4`) with live architectural metadata, play/pause, and reduced-motion pause compliance.
    2. **Complete Works Tapestry (All 7 Projects):** Renders the 5 `PROFILE.selectedWork` problem/decision cards alongside canonical `PROJECTS` cards for `folder-icon-generator` and `power-canvas`, each with a 1-click **"Inspect Project"** handoff (backed by `ProjectModal.vue` in Phase 3, seamlessly upgrading to levitation + `MagicScrollModal.vue` in Phase 5!).
    3. **Guild Chronicle (4 Verified Career Roles & AASTU Education)** & **25-Screen Power Platform Gallery + CV Download**.
- **Subphase 3.3 — Cauldron Raycast Trigger, Camera Scrying Glide & Threshold Ritual:**
  - Wire clicking the 3D Cauldron (and `#cauldron` hash) to glide the camera over the cauldron rim, play `playCauldronBubble()`, and open `CauldronShowingModal.vue`.
  - Evolve `.tv-off-prompt` into the **Awaken the Archmage's Study** threshold button (preserving scoped keyboard behavior from Subphase 1.2) and update threshold selector in `scripts/verify-about-desktop.cjs` in lockstep.
  - **Exit Gate 3:** `npm run build`, verify Cauldron reel/tabs/reduced-motion freeze, verify `Cauldron → Project` atomic handoff (`1` dialog open, `#app.inert === true`, focus restored on `Escape`), verify `320px` zero horizontal overflow **with `CauldronShowingModal` open**, and pass `node scripts/verify-compliance.cjs`.

---

### Phase 4 — 9 Interactive 3D Relics & Telekinetic Levitation Engine
*Goal: Populate all 9 verified room anchors with distinct 3D artifacts and bring clicked items floating to the front of the screen.*

- **Subphase 4.1 — Bespoke 3D Relic Meshes, Bounded Hit Proxies & Exact-ID Raycast Verification (`src/scene/relicMeshes.ts`):**
  - Sculpt the 9 relics (`movn`, `shoptr`, `checklist-app`, `power-platform`, `folder-icon-generator`, `power-canvas`, `ninth`, `resume`, `experience`) seated flush on their verified `baseY` surfaces from Section 4.2, each wrapped in a **bounded spherical hit-proxy (`r = 0.20m` max, non-overlapping in screen space)** with hover rim-glow, `playArcaneChime()`, and projected 2D screen-space rune label.
  - Run automated Three.js/Playwright frustum & raycast verification confirming **exact first-hit `relicId` (`hitId === expectedId`)** at every projected target center across `1440×900`, `1024×768`, portrait `769×900`, and mobile `390×844` / `320×900` (with yaw pan).
- **Subphase 4.2 — Cubic Bézier Levitation to Front of Screen (`src/scene/levitationController.ts`):**
  - Implement damped cubic Bézier flight from shelf transform to the unified `> 768px` (`(-0.46, -0.02, -1.38)`) and `<= 768px` (`(0.0, 0.28, -1.52)`) camera-local front stages + sinusoidal hover + instant snap under `paused`/`prefers-reduced-motion`.
  - Wire clicking any project relic to levitate it and open its case study (`ProjectModal`), and clicking `resume`/`experience` to levitate and open `RetroTvChannelModal` (ready for `MagicScrollModal` replacement in Phase 5.1).
  - **Exit Gate 4:** Assert **`10/10` exact selected `relicId` (`hitId === expectedId`)** at each projected target across all 5 viewports, zero furniture/relic clipping during Bézier flight, zero transform drift across 20 rapid relic swaps, `npm run build`, and `node scripts/verify-compliance.cjs`.

---

### Phase 5 — Magic Unfurling Scroll, Enchanted Quill UI & Arcane Grimoire Dock
*Goal: Deliver the signature Magic Animated Scroll + Feather Quill calligraphy experience and replace the vintage TV remote with the Arcane Grimoire Dock.*

- **Subphase 5.1 — `MagicScrollModal.vue` Parchment Unfurl, Turntable Stage & Unified Handoffs:**
  - Build `MagicScrollModal.vue` (`role="dialog"`, governed by `useDialogLock.ts`, unified `<= 768px` responsive layout) with:
    - **Interactive Floating Relic Turntable Hit-Zone** inside the dialog tree (`pointerdown`/`pointermove` + `ArrowLeft`/`ArrowRight` rotation while `#app.inert === true`).
    - **Deckle-Edged Unfurling Parchment** between turned wood/brass scroll rods supporting all 3 content modes:
      - **Project Scroll (Relics 1–7):** `aria-labelledby="project-dialog-title"`, complete `#project-dialog-title` DOM text at `0ms`, Power Platform 25-image lightbox gallery, stack runes, live/GitHub seal, and a bottom video action that opens the matching brew in Section 4.4.
      - **Resume Scroll (`resume`):** CV summary, quick facts, AASTU education, languages, core pillars, and direct `/Hallelujah-Abdissa-CV.pdf` download seal.
      - **Experience & Profile Scroll (`experience`):** Preserves canonical 7-section labels (`01 Profile`, `02 Expertise`, `03 Selected Work`, `04 Approach`, `05 Background`, `06 Services`, `07 Philosophy` — foregrounding verified Guild Experience in `Profile`/`Background` while preserving exact hash & nav compatibility!).
  - Switch `App.vue` and `CauldronShowingModal` handoffs from `ProjectModal`/`RetroTvChannelModal` to `MagicScrollModal` + floating relic levitation.
- **Subphase 5.2 — Animated SVG Feather Quill & Ink-Mask Calligraphy:**
  - Add the custom SVG **Enchanted Feather Quill** sweeping over the scroll title & lede on open, synchronized with CSS mask ink-reveal and `playQuillScratch()` (skippable on click, instant when `paused` or `prefers-reduced-motion: reduce`).
- **Subphase 5.3 — `ArcaneGrimoireDock.vue` & `TopBar.vue` Arcane Cohesion:**
  - Replace `RetroTvRemote.vue` with `ArcaneGrimoireDock.vue` (compact bottom-right leather-and-brass relic/cauldron index on desktop `> 768px`; collapsed pill `[ ✦ GRIMOIRE · RELICS ▲ ]` by default on `<= 768px`; keyboard `1–9` & `C` disabled whenever `[role="dialog"]` is open).
  - Harmonize `TopBar.vue` visual tokens across Dark & Light themes while keeping `#mobile-nav` and `Main navigation` ARIA contracts untouched, and migrate remote-specific selectors (`.lcd-bright`) in companion verification scripts in lockstep.
  - **Exit Gate 5:** `npm run build`, `node scripts/verify-compliance.cjs` (plus `output/run-verification.cjs` when locally present), verify **frame-0 100% text reveal and completely stationary SVG Feather Quill (`0` transform/stroke delta across `300ms`) under BOTH `paused === true` and `prefers-reduced-motion: reduce`**, verify `320px` zero horizontal overflow **with Project, Resume, and Experience Scrolls open**, verify turntable rotation while `#app.inert === true`, and verify focus fallback when closing a scroll opened via a handoff or collapsed dock.

---

### Phase 6 — End-to-End Verification Skill, Visual Evidence, Cleanup & Final Review
*Goal: Prove every runtime journey with durable evidence under Pstack's verification & review rules.*

- **Subphase 6.1 — Comprehensive Verification Suite & Reusable Skill (`scripts/verify-wizards-lair.cjs`, `.agents/skills/verify-wizards-lair/SKILL.md`):**
  - Build and execute a self-sufficient tracked Playwright harness (*Launch → Doctor → Drive → Evidence → Cleanup*) with **hard assertions (zero swallowed timeouts)** covering:
    1. Full `14/14` compliance assertions via tracked `scripts/verify-compliance.cjs` (and `output/run-verification.cjs` when present locally).
    2. Keyboard-only activation from initial threshold (`Enter` on `.sr-rig-btn`, `Space` on `.modal-close`, `Tab`/`Shift+Tab` trap, `Escape` focus return).
    3. Direct 3D canvas click at every projected target center across `1440×900`, `1024×768`, `769×900`, `390×844`, and `320×900` asserting **exact selected `relicId` (`hitId === expectedId`)**, Bézier levitation arrival, Quill reveal completion, turntable drag rotation under `#app.inert`, and `Escape` shelf restoration.
    4. Independent `paused === true` **and** `prefers-reduced-motion: reduce` freeze checks verifying: (a) `.bloom-footage` and cauldron reel videos paused, (b) WebGL `uTime`/vapor/levitation frozen (`window.__LAIR_DEBUG`), and (c) **frame-0 100% scroll text reveal + stationary SVG Feather Quill (`0` delta across frames)**, plus atomic `Cauldron → Relic Scroll` handoff.
    5. Zero horizontal overflow at `1440`, `1024`, `768`, `390`, and `320px` across closed world **and** every open modal variant, plus superset `/betting|wager|sportsbook|odds|\bbet\b/i` clean check across all rendered dialogs.
    6. Capture visual evidence screenshots across all 5 breakpoints, open scrolls, and cauldron scrying view in `output/after/`.
- **Subphase 6.2 — Legacy Cleanup, Documentation Sync & Graphify Update:**
  - Clean unused legacy CRT imports, update [`AGENTS.md`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/AGENTS.md) and [`README.md`](file:///E:/Hale/Coding/Personal/Personal_Portfollio-V2/README.md) to reflect the completed Wizard's Lair architecture, and run `.\scripts\graphify.ps1 update .`.
- **Subphase 6.3 — Final Pstack Independent Adversarial Review:**
  - With owner approval and green build and verification receipts, run independent cross-family adversarial review, resolve any findings, and record the final evidence receipt.

---

## 7. Summary Matrix of Phases, Subphases & Exit Gates

| Phase | Subphases | Key Deliverables | Mandatory Gate Before Next Phase |
| :--- | :---: | :--- | :--- |
| **Phase 0** | `0.1 – 0.4` | Audit, Graphify (`537` nodes), `20/20` skills, v2.1 Plan, 2-round `gpt-6.2-astra` review & reconciliation | `195/195` baseline code hashes untouched + `10/10` exact proxy ID verified |
| **Phase 1** | `1.1 – 1.3` | `lairCatalog.ts`, self-sufficient `verify-compliance.cjs`, `useDialogLock.ts`, `useLairState.ts`, P1 keyboard fix, Web Audio | `npm run build` + `verify-compliance.cjs` + keyboard/Space + strict About check |
| **Phase 2** | `2.1 – 2.3` | Custom vaulted tower, credenza-clear study props + deferred support builders (`y = 0.0508m`), moonlight/candles | 5-viewport renders (zero credenza overlap) + `<= 65` draw calls + `verify-compliance.cjs` |
| **Phase 3** | `3.1 – 3.3` | Credenza cutover + back-wall supports + 3D Cauldron + GLSL potion + `CauldronShowingModal` + camera glide | Cauldron reel/tabs + atomic handoff + `320px` open-modal check + `verify-compliance.cjs` |
| **Phase 4** | `4.1 – 4.2` | 9 bespoke 3D relics + `0.20m` bounded proxies + exact-ID raycasts + Bézier levitation to front stage | `10/10` exact `hitId === expectedId` across 5 viewports + 20-swap zero-drift + `verify-compliance.cjs` |
| **Phase 5** | `5.1 – 5.3` | `MagicScrollModal` (parchment + Turntable HitZone + SVG Feather Quill) + `ArcaneGrimoireDock` + `TopBar` | Quill stationary under pause & reduced-motion + open-scroll `320px` + `#app.inert` turntable |
| **Phase 6** | `6.1 – 6.3` | `verify-wizards-lair.cjs` + reusable skill + 5-viewport visual evidence + docs sync + final adversarial review | Owner-approved verification passes + clean cross-family review |
