import fs from "node:fs";
import path from "node:path";
import { looks, scene, choreography, styles } from "./film-scenes.mjs";
const root = process.cwd();
const projects = [
  {
    id: "movn",
    title: "Movn Platform",
    accent: "#c9b5ff",
    hook: "Every move.\nOne connected system.",
    sub: "From the first enquiry to the final payment.",
    feature: "A moving business, connected.",
    points: [
      "Lead intake → quote",
      "Operations → assignments",
      "Deposits → final payments",
    ],
    flow: "New lead → Quote Sent → Move Completed",
    source:
      "Existing portfolio case study; Movn LeadStatusBadge.vue and monorepo README.",
    kind: "pipeline",
    outro: "Keep the whole move in view.",
  },
  {
    id: "shoptr",
    title: "ShopTR",
    accent: "#a8e6bd",
    hook: "Know what is in stock.",
    sub: "Inventory with a history you can follow.",
    feature: "Every movement leaves a record.",
    points: [
      "Company-level isolation",
      "Admin · Manager · Employee",
      "Immutable stock history",
    ],
    flow: "Product list → receive stock → movement log",
    source: "Existing portfolio case study in src/data/content.ts.",
    kind: "inventory",
    outro: "Stock, with a paper trail.",
  },
  {
    id: "checklist-app",
    title: "Safety Checklist",
    accent: "#e9b3ca",
    hook: "Small checks.\nEssential work.",
    sub: "A mobile checklist built for airline ground crews.",
    feature: "Built for the people on the ground.",
    points: [
      "Operational checklists",
      "Flutter mobile client",
      "EtGround API integration",
    ],
    flow: "Open checklist → complete checks → review readiness",
    source:
      "Existing portfolio case study in src/data/content.ts. Previously released; not currently on Play Store.",
    kind: "checklist",
    outro: "A clearer path through each check.",
  },
  {
    id: "power-platform",
    title: "Power Platform",
    accent: "#e7d493",
    hook: "Make the everyday\nwork better.",
    sub: "Apps, workflows, dashboards, and connected data.",
    feature: "From an input to an insight.",
    points: [
      "Canvas apps with bespoke UI",
      "Connected automation flows",
      "Operational BI dashboards",
    ],
    flow: "Canvas form → Power Automate → Power BI",
    source:
      "Existing Power Platform portfolio description. Illustrative workflow; no real client data.",
    kind: "workflow",
    outro: "Designed around real work.",
  },
  {
    id: "folder-icon-generator",
    title: "Folio",
    accent: "#edbc96",
    hook: "Your folders.\nYour visual language.",
    sub: "Turn any image into a portable folder icon.",
    feature: "Drop. Adjust. Export.",
    points: [
      "Windows + macOS shapes",
      "Live scale and rotation",
      "PNG · ZIP · portable package",
    ],
    flow: "Drop image → adjust folder preview → export",
    source: "Folder_Icon_Generator/README.md feature and export sections.",
    kind: "folder",
    outro: "Make room for a little personality.",
  },
  {
    id: "power-canvas",
    title: "PowerCanvas",
    accent: "#afddff",
    hook: "Plan it.\nThen build with confidence.",
    sub: "A compiler toolkit for Power Platform projects.",
    feature: "Make the plan explainable.",
    points: [
      "Strict schema validation",
      "Dependency + ownership checks",
      "Separate plan and apply stages",
    ],
    flow: "powercanvas.yaml → validate → review plan",
    source:
      "Power_Canvas/README.md and examples/flows-v3/powercanvas.yaml. In development. Illustrative terminal; no tenant changes.",
    kind: "terminal",
    outro: "Declarative input. Reviewable delivery.",
  },
  {
    id: "ninth",
    title: "NINTH",
    accent: "#b5e1bc",
    hook: "Every live game.\nOne pulse.",
    sub: "A sports analytics workspace built around context.",
    feature: "What the numbers say.",
    points: [
      "Live scores + play-by-play",
      "Teams, players, season form",
      "Transparent model analysis",
    ],
    flow: "Live center → matchup → inspect model drivers",
    source:
      "Diamond_MLB_Analytics README; LiveCenterView.vue and ModelDriverPanel.vue. Only sports analytics featured. Synthetic scoreboard.",
    kind: "sports",
    outro: "See the game in context.",
  },
];
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
for (const [index, p] of projects.entries()) {
  const look = looks[p.kind],
    dir = path.join(root, "brag-output", p.id),
    comp = path.join(dir, "composition");
  fs.mkdirSync(path.join(comp, "assets"), { recursive: true });
  for (const [src, name] of [
    ["public/fonts/manrope.ttf", "manrope.ttf"],
    ["public/fonts/OFL.txt", "OFL.txt"],
    ["output/tools/node_modules/gsap/dist/gsap.min.js", "gsap.min.js"],
    [`brag-output/shared/${p.id}.wav`, "score.wav"],
    ["brag-output/shared/drop.ogg", "drop.ogg"],
  ])
    fs.copyFileSync(src, path.join(comp, "assets", name));
  if (p.kind === "workflow")
    fs.copyFileSync(
      "public/showcase/power-apps-01.png",
      path.join(comp, "assets/power-apps.png"),
    );
  const plan = `# ${p.title} / revised product film\n\n## Planning rubric\n1. Product: ${p.sub}\n2. Core claim: ${p.feature}\n3. Hook: ${p.hook.replaceAll("\n", " ")}\n4. Product visual: ${p.kind === "workflow" ? "Actual portfolio screenshot of SLOT Management App with animated product connections" : `Reconstructed ${p.kind} interface, animated through ${p.flow}`}.\n5. Format: 20 seconds, landscape 1280×720, 30 fps.\n6. Tone: expressive product motion; ${look.label.toLowerCase()}.\n7. Audio: original ${look.music}; stereo synthesis with a distinct melody, harmony, percussion, and arrangement. No narration.\n8. Caption: ${p.title}. ${p.outro}\n9. User journey: ${p.flow}.\n\n## Sources and accuracy\n${p.source}\nIllustrative records, data, and code; no invented performance claims. Power Platform uses a supplied project screenshot. NINTH covers sports analytics only.\n\n## Storyboard / 20 seconds\n- 0–2.4: oversized kinetic hook; fast reveal, readable hold.\n- 2.4–5: product interface arrives with depth and staggered elements.\n- 5–11: show the meaningful interaction: ${p.flow}.\n- 11–16.5: hold the result with subtle camera motion and contextual labels.\n- 16.5–20: compact brand end card and source-backed capabilities.\n\n## Art direction\n${p.kind} gets its own layout and palette: ${look.bg}, ${look.ink}, ${look.accent}. No common browser-window template. Motion uses GSAP transforms, product state updates, progress paths, and carefully timed reveals.\n\n## Music cue guidance\n${look.music}. Score is composed by scripts/create-film-score.mjs. Arrangement repeats on four-bar patterns, with a gentle final fade. Readability is the timing priority; no claim of exact beat synchronization.\n\n## Poster\n10.8 seconds: primary product action is complete and the result is visible. Extract and bake as frame zero.\n`;
  fs.writeFileSync(path.join(dir, "brag-plan.md"), plan);
  fs.writeFileSync(
    path.join(dir, "composition-brief.md"),
    plan +
      "\nDeliver H.264/AAC with JPG poster. One seekable GSAP timeline; validate runtime, layout, and contrast.\n",
  );
  fs.writeFileSync(
    path.join(dir, "share-copy.txt"),
    `${p.title}. ${p.sub} ${p.outro}\n`,
  );
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${p.title} / Project film</title><style>
 @font-face{font-family:Manrope;src:url('assets/manrope.ttf')}*{box-sizing:border-box;margin:0}html,body{width:100%;height:100%;overflow:hidden;font-family:Manrope,sans-serif;background:${look.bg};color:${look.ink}}#root{position:relative;width:100%;height:100%;overflow:hidden;--accent:${look.accent}}.texture{position:absolute;inset:0;background:radial-gradient(ellipse at 65% 45%,${look.accent}12,transparent 60%)}.brand{position:absolute;top:35px;left:50px;font-size:23px;font-weight:700;letter-spacing:-.04em}.edition{position:absolute;right:50px;top:43px;font-size:10px;letter-spacing:.16em;color:${look.accent}}.clip{position:absolute;inset:0}.intro{position:absolute;inset:145px 55px 100px}.intro .chapter{font-size:12px;letter-spacing:.18em;color:${look.accent};margin-bottom:26px}.intro h1{font-size:85px;line-height:1.04;letter-spacing:-.065em;font-weight:700;white-space:pre-line;max-width:1110px}.intro .subtitle{font-size:23px;margin-top:24px;max-width:950px;line-height:1.5}.intro-mark{position:absolute;right:15px;bottom:0;font-size:170px;line-height:1;color:${look.accent};opacity:.15}.footer{position:absolute;left:50px;right:50px;bottom:28px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid ${look.accent}55;padding-top:15px;font-size:10px;letter-spacing:.06em}.footer span:last-child{font-size:9px}.progress{position:absolute;bottom:0;left:0;height:4px;width:100%;background:${look.accent};transform-origin:left}.outro{position:absolute;inset:160px 55px 95px}.outro small{font-size:12px;letter-spacing:.16em;color:${look.accent}}.outro h2{font-size:91px;letter-spacing:-.065em;line-height:1.08;margin-top:27px}.outro p{font-size:29px;margin-top:19px}.capabilities{display:flex;gap:12px;margin-top:45px;flex-wrap:wrap}.capabilities span{font-size:12px;border:1px solid ${look.accent}77;border-radius:24px;padding:12px 18px}.outro-arrow{position:absolute;right:15px;top:18px;font-size:100px;color:${look.accent}}${styles}
 </style></head><body><div id="root" data-composition-id="root" data-width="1280" data-height="720" data-duration="20" data-fps="30"><div class="texture"></div><div class="brand">${p.title}</div><div class="edition">${look.label}</div>
 <div class="clip" id="intro-clip" data-start="0" data-duration="2.5" data-track-index="1"><div class="intro"><p class="chapter">PROJECT ${String(index + 1).padStart(2, "0")} / HALLELUJAH ABDISSA</p><h1>${esc(p.hook)}</h1><p class="subtitle">${p.sub}</p><span class="intro-mark">${["↗", "▤", "✓", "◈", "✳", "⌘", "Ⅸ"][index]}</span></div></div>
 <div class="clip" id="product-clip" data-start="2.4" data-duration="14.1" data-track-index="2"><div class="product-stage">${scene(p)}</div></div>
 <div class="clip" id="outro-clip" data-start="16.5" data-duration="3.5" data-track-index="3"><div class="outro"><small>${["power-canvas", "ninth"].includes(p.id) ? "IN DEVELOPMENT" : "SELECTED WORK"} / HALLELUJAH ABDISSA</small><h2>${p.title}</h2><p>${p.outro}</p><div class="capabilities">${p.points.map((v) => `<span>${v}</span>`).join("")}</div><span class="outro-arrow">↗</span></div></div>
 <div class="footer"><span>${String(index + 1).padStart(2, "0")} / PRODUCT IN MOTION</span><span>${p.kind === "workflow" ? "ORIGINAL PROJECT UI / ANIMATED WALKTHROUGH" : "ILLUSTRATIVE PRODUCT UI / SAMPLE DATA"}</span></div><div class="progress"></div>
 <audio id="music" src="assets/score.wav" data-start="0" data-duration="20" data-track-index="10" data-volume="0.7" data-fade-in="0.15" data-fade-out="1"></audio><audio id="action-sfx" src="assets/drop.ogg" data-start="7.5" data-duration="0.11" data-track-index="11" data-volume="0.25"></audio>
 </div><script src="assets/gsap.min.js"></script><script>const tl=gsap.timeline({paused:true});tl.fromTo('.progress',{scaleX:0},{scaleX:1,duration:20,ease:'none'},0);tl.fromTo('.intro h1',{y:65,opacity:0,rotation:2},{y:0,opacity:1,rotation:0,duration:.65,ease:'expo.out'},0);tl.fromTo('.chapter,.subtitle',{y:15,opacity:0},{y:0,opacity:1,duration:.5,stagger:.15},.15);tl.fromTo('.intro-mark',{scale:.3,rotation:-60},{scale:1,rotation:0,duration:1.6,ease:'expo.out'},0);tl.to('.intro',{y:-40,opacity:0,duration:.25},2.15);${choreography(p)}tl.fromTo('.outro h2,.outro p,.capabilities',{opacity:0,y:35},{opacity:1,y:0,duration:.6,stagger:.12,ease:'expo.out'},16.5);tl.fromTo('.outro-arrow',{x:-50,y:50,opacity:0},{x:0,y:0,opacity:1,duration:.8,ease:'expo.out'},16.7);window.__timelines={root:tl};</script></body></html>`;
  fs.writeFileSync(path.join(comp, "index.html"), html);
  fs.writeFileSync(
    path.join(comp, "hyperframes.json"),
    JSON.stringify({ name: p.id }, null, 2),
  );
}
fs.writeFileSync(
  "brag-output/projects.json",
  JSON.stringify(
    projects.map(({ id, title }) => ({ id, title })),
    null,
    2,
  ),
);
console.log(`Rebuilt ${projects.length} distinct product films.`);
