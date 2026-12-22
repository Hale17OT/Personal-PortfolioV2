# AGENTS.md — Retro TV 3D Portfolio Project Guide

> **Notice for AI Models & Autonomous Agents:**  
> This file tracks the system architecture, business & technical requirements, room/TV calibration, state-machine design, About dossier rules, current test status, and completed milestones for the **Retro TV 3D Portfolio**. Read this document before making any modifications or diagnosing issues.

---

## 1. Project Overview & Vision

The project is an interactive 3D developer portfolio set in a real, softly lit living room, centered on a hero 1990 Panasonic CRT television. The television sits on a walnut credenza in the former piano position, facing the viewer, with a slatted media wall, cable route, wall outlet, and practical pendant light. The experience behaves like a real television: tactile remote controls, analog CRT rasterization, Web Audio synthesis, viewer-controlled channel surfing, and live project video playback.

The room is not a generic studio backdrop and the TV is not a floating prop. The architecture is preserved from the supplied living-room model; the piano, bench, metronome, SketchUp line overlays, and imported cameras were removed, and the wall behind the credenza was repaired with a media wall.

### Tech Stack
- **Framework:** Vue 3 (Composition API with `<script setup lang="ts">`)
- **Language:** TypeScript 5.7+
- **Build Tool:** Vite 6
- **3D Engine:** Three.js (0.170+) + `GLTFLoader`
- **Audio:** Custom procedural Web Audio API synthesis (zero external audio asset dependencies)
- **Styling:** Scoped CSS + CSS Custom Properties
- **Testing & Verification:** Playwright automated compliance suite

---

## 2. Repository Structure & Key Components

```
Personal_Portfollio-V2/
├── assets/
│   ├── crt-tv.zip                       # Original CRT Collada (.dae) + 4K PBR texture assets
│   └── old-living-room/
│       └── old-living-room.zip          # Original living-room archive (piano preserved in archive)
├── public/
│   ├── Hallelujah-Abdissa-CV.pdf        # Verified professional source for About Me
│   ├── models/
│   │   ├── crt_tv_1990.glb              # High-fidelity 1990 Panasonic CRT TV (active)
│   │   ├── living-room/
│   │   │   └── living-room.glb          # Piano-free real room, centered, floor at y=0 (~21.6 MB)
│   │   ├── tv_1987.glb                  # Vintage 1987 TV model (legacy backup)
│   │   └── tv_1987_texture.jpeg         # PBR texture for legacy model
│   └── videos/
│       ├── movn.mp4                     # 1080p live UI demo for Movn Platform
│       ├── shoptr.mp4                   # 1080p live UI demo for ShopTR
│       ├── checklist-app.mp4            # 1080p live UI demo for Ethiopian Airlines app
│       ├── power-platform.mp4           # 1080p live UI demo for Power Platform
│       ├── folder-icon-generator.mp4    # 1080p live UI demo for Folio
│       ├── power-canvas.mp4             # 1080p live UI demo for PowerCanvas
│       ├── ninth.mp4                    # 1080p live UI demo for NINTH
│       └── movn.jpg ... ninth.jpg       # 1280x720 fallback poster screenshots
├── src/
│   ├── App.vue                          # Root state orchestrator (TV state, channel, hash routing, modals)
│   ├── components/
│   │   ├── RetroTvWorld.vue             # Real room, credenza, Panasonic TV, CRT canvas, lighting, camera
│   │   ├── RetroTvRemote.vue            # 1970s handheld remote (bakelite, rockers, 3x4 keypad, guide)
│   │   ├── RetroTvChannelModal.vue      # Full Channel 08 About Me professional dossier
│   │   ├── ProjectModal.vue             # Architectural case-study dossier for projects 1–7
│   │   └── TopBar.vue                   # Vintage header + navigation events + mobile drawer
│   ├── composables/
│   │   ├── useSound.ts                  # Web Audio engine (CRT whine, hum, clicks, volume, mute)
│   │   └── useTheme.ts                  # Theme state management
│   └── data/
│       └── content.ts                   # Canonical project registry + verified PROFILE data
├── output/
│   ├── verify-portfolio.cjs             # Official Playwright compliance test logic
│   ├── run-verification.cjs             # Runner against http://localhost:5174
│   ├── after/                           # Final desktop/mobile/320 evidence screenshots
│   └── before/                          # Pre-change audit screenshots
└── scripts/
    ├── capture-all-channels.cjs        # Channel/viewport visual evidence harness
    ├── capture-scene-viewports.cjs     # Hero scene screenshots at 1440/1024/768/390/320
    ├── capture-about-final.cjs         # Final About section + 390/320 screenshots
    └── verify-about-desktop.cjs        # Focused About routing/focus/handoff checks
```

---

## 3. Strict Project Requirements & Constraints

Any future model or developer modifying this repository **MUST** adhere to these strict requirements:

### A. Deterministic 8-Channel Registry (1-to-1 Mapping)
Channels 1 through 8 map deterministically across the portfolio:
1. **CH 01:** Movn Platform (`movn`) — Live project video stream
2. **CH 02:** ShopTR (`shoptr`) — Live project video stream
3. **CH 03:** Safety Checklist (`checklist-app`) — Live project video stream
4. **CH 04:** Power Platform Portfolio (`power-platform`) — Live project video stream
5. **CH 05:** Folder Icon Generator (`folder-icon-generator`) — Live project video stream
6. **CH 06:** PowerCanvas (`power-canvas`) — Live project video stream
7. **CH 07:** NINTH (`ninth`) — Live project video stream
8. **CH 08:** About Me (`about`) — Dedicated professional profile & systems dossier

*No arbitrary index offsets: `currentChannel === 1` is always Movn, `currentChannel === 7` is always NINTH, `currentChannel === 8` is always About Me.*

### B. Viewer-Controlled Channel Surfing & Live Video
- **Navigation Controls:** The visitor switches channels via:
  - Remote channel rocker (`CH ▲` / `CH ▼`) cycling 1 through 8.
  - Remote numeric keypad (`1` through `8`).
  - Physical keyboard numbers (`1` to `8`) and arrow keys (`ArrowUp`/`ArrowDown`/`ArrowRight`/`ArrowLeft`).
  - Clicking the CRT screen or the physical front-panel buttons on the 3D television.
- **CRT Tuning Effect:** Changing channels triggers an analog 180ms scanline static burst with radio noise synthesized via Web Audio API.
- **On-Screen Display (OSD):** An authentic vintage green phosphor OSD box (`#33ff66` with blur glow) appears in the upper-right corner:
  `CH 08  ABOUT ME` (or `CH 01  MOVN`)
  `STEREO // NTSC-M 54.25 MHz ● LOCKED`
  The OSD stays fully opaque for 1.8 seconds, then fades smoothly over 700ms.
- **Non-Destructive Dossier Exit:** Opening a project case study (`ProjectModal.vue`) or the About Me profile (`RetroTvChannelModal.vue`) and closing it (via `Escape`, `✕`, or backdrop) **must return the visitor to the currently tuned channel** without jumping back to Channel 1 or resetting state.
- **Direct About Routing:** `TopBar.vue` emits `navigate` rather than relying on raw hash changes, so the same destination can be reopened after closing a modal. `App.vue` maps:
  - `#about` / `#architecture` → Channel 08, Profile
  - `#skills` → Channel 08, Expertise
  - `#contact` → Channel 08, Services & contact panel
  - `#philosophy` → Channel 08, Philosophy
  - `#work` / `#projects` / `#top` → close overlays and tune CH 01
- **Modal Keyboard Isolation:** While any `[role="dialog"]` is open, the remote's global keydown handler must ignore number/arrow shortcuts so it cannot tune the TV behind the dialog or steal arrow-key scrolling. The About dossier owns its own focus trap and `Escape` handling.
- **Live Video Streaming:**
  - Videos are preloaded as HTML5 `<video>` elements (`muted = true`, `playsinline = true`, `loop = true`).
  - Only the active channel video plays, minimizing CPU/GPU load.
  - Video frames are drawn directly onto the CRT dynamic canvas each animation frame, overlaid with 2px scanlines, cathode vignette, and broadcast telemetry.
  - Pausing motion freezes video playback instantly.

### C. Handheld Remote Subordination & Responsiveness
- The remote looks like an authentic 1970s handheld controller (dark bakelite chassis, tactile rockers, recessed 3×4 numeric keypad with gold typography, red infrared transmitter jewel that blinks on keypress).
- **Keypad Matrix:** Keys 1–7 tune directly to projects; Key 8 tunes to About Me (`8 ABOUT`); Key 9 is reserved; Row 4 contains `GUIDE` (toggles the 8-station directory drawer), `0`, and `DOSSIER ↗`.
- **Guide Behavior:** Clicking a station in the guide must emit `open-project` with that station's exact id after changing the channel. Never read a stale `props.currentChannel` to decide which dossier to open.
- **Desktop:** Docked neatly at bottom-right corner (`width: 228px`), never covering the TV screen.
- **Mobile ($\le 768\text{px}$):** **Must be collapsed by default** into a compact pill badge (`[ ● REMOTE CH 01 ▲ ]`). It expands only when tapped by the visitor, and never covers the hero television screen.

### D. Audio Controls via Web Audio API (`useSound.ts`)
- All procedural audio (CRT startup thump, 60Hz hum, dial clicks, mechanical switch clicks, tuning static) routes through a `masterGainNode`.
- Volume rocker buttons (`VOL +` / `VOL −`) alter audio levels in $0.1$ increments.
- The `MUTE` button cleanly silences or restores master gain.
- The remote's LCD telemetry strip dynamically displays volume status (e.g. `VOL 75%` or `MUTE`).

### E. Zero Gambling / Betting Terminology for NINTH
- All copy, metadata, and case study text for **NINTH** must strictly represent **sports analytics, data science, and machine learning**.
- The terms `bet`, `betting`, `wager`, `odds`, `sportsbook`, and gambling references are **strictly prohibited** and will cause automated test failures.
- This rule applies to the About dossier's Selected Work copy as well as `ProjectModal.vue`.

### F. About Me Content & Accessibility
The About dossier is a full professional profile, not a teaser. It must remain grounded in `public/Hallelujah-Abdissa-CV.pdf` and the canonical project registry:
- **Required sections:** Intro/profile, technical expertise, selected work, engineering approach, verified background/experience/education, services/contact, and personal philosophy.
- **No invented facts:** Do not add certifications, employers, dates, or credentials that are not in the CV. `PROFILE.credentials` holds the PL-200 certification from the December 2026 CV. Add others only when the CV lists them.
- **Focus and inert:** The dossier is teleported to `body`, sets `#app` inert, locks body scroll, begins focus inside the dialog, traps `Tab`/`Shift+Tab`, closes on `Escape`/`✕`/backdrop, and restores focus to the trigger.
- **Mobile:** The dossier must fit at 390px and 320px with no horizontal page overflow. Section navigation may scroll horizontally on narrow screens, but every section must remain reachable and readable.
- **Handoffs:** “Open case study” closes About and opens the correct `ProjectModal`; “Tune CH” closes About and tunes the selected channel. Closing a handoff must not reset the TV to Channel 1.

### G. Automated Compliance Tests Must Never Break
The file `output/verify-portfolio.cjs` enforces:
1. `Open ${title} project` buttons open the modal dialog, trap focus (`Shift+Tab`), close on `Escape`, and restore focus to trigger.
2. `Pause bloom animations` and `Resume bloom animations` buttons toggle animation state and freeze `.bloom-footage`.
3. `prefers-reduced-motion: reduce` freezes animations and lamp voltage sag.
4. Zero horizontal page overflow across breakpoints: $1440\text{px}, 1024\text{px}, 768\text{px}, 390\text{px}, 320\text{px}$.
5. Mobile navigation drawer opens and closes upon selecting "Work".
6. NINTH modal dialog is verified free of prohibited betting terms.

The official suite currently checks **14/14** conditions and must print:
`✅ ALL VERIFICATION CHECKS PASSED PERFECTLY!`

---

## 4. 3D Model & Rendering Specifications

### Real Living Room (`living-room.glb`)
- **Origin:** Converted from the supplied Collada `model.dae` in `assets/old-living-room/old-living-room.zip`. The piano assembly was a separate wrapper node (`instance_0` → `ske1895`, including piano, bench, and metronome) and was stripped before GLB export.
- **Cleanup:** 755 SketchUp `LineSegments` overlays and all saved cameras are removed at load time. The room is centered at the origin with the floor at `y = 0`. The interior wall face is at approximately `z = -3.41` (not the bounding-box back).
- **Performance:** Static room meshes are merged with `mergeStaticRoom()`; room materials are darkened by `color.multiplyScalar(0.52)` in `tuneRoomMaterials()`. Renderer exposure is `0.94`.
- **Piano Area:** Do not reintroduce the piano, bench, metronome, line overlays, or a replacement camera. The credenza and media wall occupy the former piano position.

### Credenza, Media Wall, Cable & Pendant
- **Credenza:** Walnut, width `2.22m`, depth `0.74m`, top at `Y = 0.46m`, tapered legs with brass ferrules, recessed sliding doors, brass pulls, and a soft contact shadow.
- **Media Wall:** `2.26m × 2.02m` dark slatted panel mounted at the wall behind the TV. The earlier brass frame and picture lights were removed because they read as a cropped gold rectangle.
- **Cable Route:** Coax and power cables curve from the TV down the credenza side to a wall outlet plate. The cable/pendant coordinates are in the TV assembly's local space; do not apply the world offset twice.
- **Pendant:** Warm practical pendant above the viewing area, with a bell shade, brass lip, and Edison bulb.

### Authentic CRT Television Model (`crt_tv_1990.glb`)
- **Origin:** Converted from authentic PBR assets in `assets/crt-tv.zip` via Three.js `ColladaLoader` + `GLTFExporter`.
- **Front Direction / Baked Yaw:** The raw GLB is **not** authored facing `+Z`. At wrapper rotation `0`, the area-weighted `Screen` normal is `(0.5646, 0, 0.8253)`, i.e. a baked **+0.6 rad (+34.38°)** yaw. Rotate the model wrapper by `-0.6` rad around Y so the screen normal becomes `(0, 0, 1)`. Do **not** rotate individual TV parts; do not set the wrapper yaw back to `0`.
- **Submeshes:**
  - `Screen`: Curved glass Trinitron surface mapped with dynamic `crtGlassMat`.
  - `Front_buttons`: Clickable physical front-panel controls (tunes next channel on click).
  - `Front_section`: Textured dark matte bezel with speaker grille slots.
  - `rear_section`: Molded back enclosure with vent slats and heat louvers.
  - `AV_front`: RCA composite video (yellow) and stereo audio (white/red) jacks.
  - `Logo`: Front Panasonic badging.
- **Scale & Placement:**
  - Model wrapper: uniform scale `0.45`, rotation `(0, -0.6, 0)`. Never reintroduce the old non-uniform `(0.8, 0.8, 0.3)` scale: it compressed the yawed model along a diagonal and produced an oversized, distorted cabinet.
  - Corrected raw model size: `2.0000 × 1.9332 × 1.6541`; at `0.45` the cabinet is `0.900m × 0.870m × 0.744m`.
  - Assembly position: `TV_X = 1.38`, `TV_Z = -2.96`.
  - Seated on the credenza: bottom is aligned to `CREDENZA_TOP + 0.004 = 0.464m`; top is approximately `1.334m`.
  - The **whole corrected cabinet AABB** is centered horizontally; the front face aligns with `CREDENZA_FRONT_Z = 0.37`; the rear is at local `z ≈ -0.3743`, roughly `3mm` clear of the media-wall panel front (`≈ -0.3775`) and `≈76mm` clear of the wall (`-0.45`).
  - The coax cable start is `(-0.44, 0.7, -0.3)`, matching the narrower TV; keep the rest of the cable route unchanged.
- **Screen Texture Calibration:**
  - Dynamic canvas: `1280 × 960`.
  - Active display padding: `screenPadX = 44`, `screenPadY = 76` (`1192 × 808` draw area).
  - Wrapping: `wrapS = THREE.ClampToEdgeWrapping`, `wrapT = THREE.ClampToEdgeWrapping` (prevents repeating or seam artifacts).
  - Material: `MeshStandardMaterial` with `roughness: 0.10`, `metalness: 0.04`, `emissiveIntensity: 1.05`, `envMapIntensity: 0.55`.

### Lighting & Motion
- **Ambient/Hemisphere:** `0x2a2018` at `0.62`; `0xffd6a4` / `0x17110d` at `0.82`.
- **Key:** `0xffd7a3` at `2.15`, position `(4.4, 4.6, 3.4)`, target `(1.1, 0.9, -2.6)`; 2048 shadow map on desktop, 1024 on mobile.
- **Rim:** `0xffb45e` at `0.95`.
- **Fill:** `0xffc58a` at `1.8` from the open side of the room.
- **Practical Spot:** `0xffc489` at `2.8`, position `(1.05, 2.75, -1.9)`, targeting the media wall.
- **Pendant:** base intensity `4.2`; bulb emissive `2.4`.
- **Voltage Sag:** Every `3.8–6.6s`, a `~210ms` dip drives practical lights and bulb emissive to roughly `32–68%` before returning to steady warm illumination. `paused` or `prefers-reduced-motion: reduce` freezes lights at full steady state.

### Camera Calibration
- **Desktop:** Position `(2.45, 1.52, 1.5)`, lookAt `(1.35, 1.06, -2.68)`, FOV `42`.
- **Tablet:** Position `(2.45, 1.62, 2.5)`, lookAt `(1.35, 1.04, -2.66)`, FOV `47`.
- **Portrait (≤390px):** Position `(2.05, 1.72, 3.15)`, lookAt `(1.35, 1.04, -2.62)`, FOV `52`.
- **Active Project:** Closer framing — desktop `(1.95, 1.36, 0.2)`, lookAt `(1.38, 1.12, -2.76)`, FOV `41`; portrait `(2.55, 1.55, 1.2)`, FOV `50`.
- **Parallax:** Subtle mouse parallax only on non-portrait, non-tablet layouts (`X × 0.07`, `Y × 0.045`). **ZERO auto-orbit.**
- **Rule:** The TV must face the viewer through geometry placement, not by rotating the camera into an awkward angle or rotating the TV's individual parts.

---

## 5. Development, Build & Verification Commands

### Start Local Development Server
```bash
npm run dev
```
*(Vite may choose 5173 or 5180 depending on availability. Custom scripts in `scripts/` assume `http://localhost:5180`; update their URLs if Vite selects another port.)*

### Build for Production
```bash
npm run build
```
*(Runs `vue-tsc --noEmit && vite build`. Must build with zero errors.)*

### Run Production Preview Server
```bash
npx vite preview --port 5174
```

### Run Official Automated Compliance Verification
```bash
node output/run-verification.cjs
```
*(Must output: `✅ ALL VERIFICATION CHECKS PASSED PERFECTLY!`)*

### Capture Visual Evidence Across Channels
```bash
node scripts/capture-all-channels.cjs
```
*(Captures desktop, channel-surfing, About Me, guide drawer, and mobile screenshots in `output/`.)*

### Capture Hero Scene at Every Viewport
```bash
node scripts/capture-scene-viewports.cjs
```
*(Captures the TV/room composition at 1440, 1024, 768, 390, and 320 in `output/after/`.)*

### Capture Final About Dossier Evidence
```bash
node scripts/capture-about-final.cjs
```
*(Captures profile, expertise, work, approach, background, services, philosophy, contact, mobile 390, and 320 screenshots in `output/after/`.)*

### Focused About Flow Verification
```bash
node scripts/verify-about-desktop.cjs
```
*(Checks direct navigation, focus trap, inert background, section scrolling, Escape return, CH 08 retention, Work → CH 01, and About → case-study handoff.)*

---

## 6. Milestones & Progress Tracker

| Milestone | Status | Description |
| :--- | :--- | :--- |
| **Milestone 1 — Baseline & Defect Audit** | ✅ Complete | Audited visual failures, fixed screen cutout spike, eliminated camera orbit loop, preloaded project UI screenshots. |
| **Milestone 2 — Remote & Channel System V2** | ✅ Complete | Built 1970s handheld remote, implemented 7-channel viewer surfing, calibrated early studio lighting & camera. |
| **Milestone 3 — New CRT TV, Live Video & Channel 08** | ✅ Complete | Integrated `crt_tv_1990.glb`, streamed live HTML5 project video on CRT, created Channel 08 About Me, added Remote Key 8 & 8-station guide. |
| **Milestone 4 — Real Living Room & Verified About Dossier** | ✅ Complete | Replaced the studio with `living-room.glb`, removed piano/bench/accessories, installed the CRT on a walnut credenza with media wall, rebuilt Channel 08 as a full CV-grounded professional dossier, and added direct About routing. |
| **CRT Orientation & Proportion Fix** | ✅ Complete | Measured the GLB's baked `+0.6 rad` yaw from the `Screen` normal, corrected it on the model wrapper, replaced the diagonal non-uniform scale with uniform `0.45`, re-centered/seated the cabinet from its corrected AABB, and reattached the coax cable. |
| **Automated Compliance Verification** | ✅ 14/14 Passed | Verified focus trapping, Escape return, motion pause, reduced motion, 5 viewport breakpoints, and NINTH compliance. |

---

## 7. Instructions for Future Collaborating Agents

1. **Do Not Introduce Overlapping Toolbars:** Keep `RetroTvRemote.vue` as the single authoritative television controller. Do not add a second floating control surface.
2. **Preserve the Accessible Rig:** The hidden accessibility rig in `App.vue` (`.sr-accessible-rig`) guarantees full screen-reader and automated test support. Never delete or break its aria labels. Note that the official suite expects only the rig's `Pause bloom animations` button while the TV is off; do not auto-power the television when a project is opened from that rig.
3. **Always Run Tests After Changes:** Run `npm run build` followed by `node output/run-verification.cjs` before declaring implementation work verified. Then run the About-focused checks and inspect real screenshots. For Wizard's Lair phases, follow the owner-approved timing in Section 8.
4. **Visually Verify with Real Renders:** Do not rely on code inspection alone. Run the capture scripts and inspect the generated images to confirm geometry, TV placement, media wall alignment, About readability, and remote placement.
5. **Channel 08 Routing:** Channel 08 opens directly from the remote's `8 ABOUT` key, the guide, the top-bar “Architecture” link, `#about`, or a CRT click on the About card. Closing the dossier returns cleanly to CH 08. Selecting “Work” returns to CH 01.
6. **Never Solve Orientation by Rotating Parts:** The TV front is `+Z`; keep the assembly rotation at `0`. Adjust the whole assembly position, credenza, media wall, and camera framing instead.
7. **Do Not Reintroduce the Piano:** `living-room.glb` is intentionally piano-free. The original archive remains in `assets/old-living-room/` for reference. Do not restore the piano, bench, metronome, SketchUp line overlays, or saved cameras.
8. **Keep About Grounded:** All About copy must be traceable to the CV or `content.ts`. Do not invent certifications, employers, dates, metrics, or credentials. NINTH copy must never use betting/gambling terminology.
9. **Preserve Focus/Inert Behavior:** About is teleported to `body` and sets `#app` inert. ProjectModal and About must not fight over `inert`, body scroll lock, or `Escape`. Opening a case study from About must leave exactly one dialog open and restore a usable focus target.
10. **Keep the Guide Deterministic:** Guide entries must open the exact project id that was clicked, not the previously tuned channel. `openGuideProject()` / `openAboutGuide()` in `RetroTvRemote.vue` are the reference implementation.

---

## 8. Pstack Workflow, Imported Skills & Wizard's Lair Transformation Plan

- **Wizard's Lair Orchestration:** Follow the model routing in the current `$task-delivery` skill (`~/.agents/skills/task-delivery/SKILL.md`), which `$project-delivery` also uses. Read it fresh for each delivery request, since it changes. It overrides model names in this repository's plans and in earlier chat messages. The independent reviewer must come from a model family that did not write the code, so a GPT model cannot approve GPT-written work. Finish all implementation subtasks in the current phase in order, then ask the owner before starting verification or independent review. Resolve accepted findings before moving to the next phase.
For substantive engineering, refactoring, verification, or review work in this repository:
- **Pstack Ruleset:** Read `.agents/skills/pstack/SKILL.md` (and `references/verification.md` / `references/review.md` as applicable). Establish affected callers and state ownership before editing, compare plausible shapes for nontrivial architecture changes, prove behavior through real verification harnesses rather than build checks alone, and separate reproduced runtime defects from static findings during adversarial review.
- **Repository Skills (`.agents/skills/` & `.gemini/skills/`):** 20 validated local and foreign skills are provisioned locally (`pstack`, `graphify`, `playwright`, `investigate-codebase`, 12 `threejs-*` r186 modules, `frontend-design`, `webapp-testing`, `vue-best-practices`, `create-adaptable-composable`). Provenance and SHA-256 hashes are recorded in `docs/vendor/skills-provenance.json`.
- **Wizard's Lair Phased Transformation (`docs/WIZARDS_LAIR_PLAN.md`):** The approved roadmap transforming the Retro TV Living Room into an interactive 3D Wizard's Lair (levitating room relics for Projects/Resume/Experience, Magic Unfurling Scroll with Enchanted Feather Quill, and Arcane Scrying Cauldron showing all works) is defined in `docs/WIZARDS_LAIR_PLAN.md`. Work proceeds strictly **phase by phase and subphase by subphase** unless the owner explicitly directs otherwise. Until a phase explicitly supersedes a Retro TV component, Sections 1–7 and the 14/14 compliance assertions remain enforced invariants. *(Note: `output/` is gitignored; Subphase 1.1 adds a self-sufficient tracked `scripts/verify-compliance.cjs` runner as the mandatory fresh-checkout gate, while `output/run-verification.cjs` also runs whenever `output/` is present locally.)*

## graphify

Windows: run these commands from the repository root. The wrapper selects .tools/graphify/Scripts/python.exe (Python 3.12). Use that interpreter for Python examples in .codex/skills/graphify/SKILL.md (and .agents/skills/graphify/SKILL.md); do not use the system Python 3.10. The default graph is code-only; graph relationships are navigation evidence, not proof of runtime behaviour. Because `--code-only` skips Markdown documents, `.\scripts\graphify.ps1 section "<heading>"` will exit nonzero for unindexed `.md` files â€” read the target Markdown file directly in that case.

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `.\scripts\graphify.ps1 query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `.\scripts\graphify.ps1 path "<A>" "<B>"` for relationships and `.\scripts\graphify.ps1 explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `.\scripts\graphify.ps1 section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `.\scripts\graphify.ps1 update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
