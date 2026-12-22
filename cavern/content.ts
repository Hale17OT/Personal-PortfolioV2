import { hstack, PROFILE, PROJECTS } from '../src/data/content'

export { hstack }

export const movn = {
  name: 'Movn Platform',
  role: 'Sole developer',
  summary: 'A moving company needed a single workflow from the first quote to the final payment.',
  body: 'I built the website, CRM and booking system of a US moving company. It has served over 100 customers since launching in mid 2026.',
  url: 'https://movnbids.com/',
} as const

export const projects = [
  { id: 'movn', name: movn.name, detail: 'Lead intake, quotes, move operations, and customer payments.' },
  { id: 'shoptr', name: 'ShopTR', detail: 'Multi-tenant inventory with role-based access, immutable stock logs, and low-stock alerts.', url: 'https://github.com/Hale17OT/ShopTR' },
  { id: 'checklist-app', name: 'Safety Checklist', detail: 'A Flutter checklist application built for Ethiopian Airlines.', url: 'https://github.com/Hale17OT/checklist_app' },
  { id: 'power-platform', name: 'Power Platform Portfolio', detail: 'Power Apps, automation flows, Power BI dashboards, and SharePoint for enterprise clients.' },
  { id: 'folder-icon-generator', name: 'Folder Icon Generator', detail: 'Export images as Windows and macOS folder icons in the browser.', url: 'https://github.com/Hale17OT/Folder-Icon-Generator' },
  { id: 'power-canvas', name: 'PowerCanvas', detail: 'Turn declarative project files into explainable Power Platform delivery plans.' },
  { id: 'ninth', name: 'NINTH', detail: 'A baseball forecasting app with a Python model service, an Express API and a Vue interface.' },
] as const

export const destinationIds = [...projects.map(project=>project.id),'cv','experience'] as const
export const destinationNames = [...projects.map(project=>project.name),'Curriculum vitae','Experience']
export const bookEntries = [
  ...projects.map(({id, name}) => ({id, name})),
  hstack,
  { id: 'cv', name: 'Curriculum vitae' },
  { id: 'experience', name: 'Experience' },
  { id: 'about', name: 'About' },
  { id: 'contact', name: 'Contact' },
] as const

export const relicNames = ['Walking house','Coin-clasp purse','Folded brass bird','Linked rune tiles',
  'Enamel-tab cabinet','Pigment brush','Nine-faced stone','Wax-sealed folio','Guild tokens'] as const

const independentProjects = {
  'folder-icon-generator': {
    problem:'Give users a quick way to make a folder icon from an image and keep their editing history in the browser.',
    decisions:['Client-side editor for PNG, JPG and WebP with scale, rotation, opacity and blend controls.',
      'PNG and ZIP exports plus a portable Windows folder package with an embedded icon and desktop.ini.',
      'Local project history in IndexedDB, undo and redo, and keyboard shortcuts.'],
  },
  'power-canvas': {
    problem:'Make complex Power Platform changes inspectable before they enter a configured environment.',
    decisions:['A TypeScript compiler connects Canvas design systems, typed flows, Dataverse resources and persona security.',
      'Validate schemas, dependency order and resource ownership before generating a plan.',
      'Keep plan and apply as distinct commands. Provider integrations are in active development.'],
  },
}
const recordings = new Set(['movn','folder-icon-generator','power-canvas'])

export const studies = projects.map(({id,name,detail})=>{
  const source=PROJECTS.find(project=>project.id===id)!
  const {problem,decisions}=id in independentProjects ? independentProjects[id as keyof typeof independentProjects]
    : PROFILE.selectedWork.find(project=>project.projectId===id)!
  return {id,name,detail,problem,decisions,role:source.role,stack:source.stack,status:source.status,
    href:source.href, recording:recordings.has(id),
    delivery:source.body}
})

export { PROFILE as profile }

export const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`

export const ingredients = [
  { name: 'Wayroot', color: '#ffa334', lore: 'Cut across the grain, this root bleeds amber. A drop traces the road between two doorsteps.' },
  { name: 'Merchant’s Mint', color: '#34e799', lore: 'Jade veins spread from the stem. One leaf darkens for every jar taken from the shelf.' },
  { name: 'Skyfeather', color: '#52cfff', lore: 'Gathered above the cloud line, its blue barbs turn silver when the last inspection is complete.' },
  { name: 'Conflux Salt', color: '#a36bff', lore: 'Violet crystals grow where underground rivers meet. Each grain binds a dozen separate currents.' },
  { name: 'Prism Flakes', color: '#ff6544', lore: 'These coral scales hold the last image they touched. Crush one to stamp a tiny likeness in wax.' },
  { name: 'Living Pigment', color: '#ff45a3', lore: 'A thread of magenta ink divides into branches, sketching a plan before the nib reaches the page.' },
  { name: 'Ninth Star Dust', color: '#666cff', lore: 'Indigo sparks settle into constellations. With every passing moment, a new pattern comes into view.' },
  { name: 'Archive Bark', color: '#edca61', lore: 'The gold shavings preserve the strokes of an archivist’s seal.' },
  { name: 'Memory Resin', color: '#c48362', lore: 'The copper sap holds a trace of every token threaded onto the archivist’s cord.' },
] as const

export const ingredientMarks = [
  'M8 1q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7z',
  'M3 13Q2 4 14 2q-1 11-11 11zm0 0L11 5',
  'M1 12l5-8 4 7 5-8',
  'M8 1l7 7-7 7-7-7z',
  'M5 4h10l-4 8H1z',
  'M13 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0z',
  'M8 1v14M2 4l12 8M2 12l12-8',
  'M2 3h12v10H2zm2 3h8M4 9h8',
  'M8 8C0-3-2 19 8 8c8-11 10 11 0 0z',
] as const

export const views = ['Grotto', 'Writing desk', 'Stone arch', 'Hidden spring', 'Workshop', 'Grimoire']

