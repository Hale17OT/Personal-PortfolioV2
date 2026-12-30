export type ShapeKind = 'circle' | 'wave' | 'triangle' | 'grid' | 'sun' | 'spark';
export type ProjectSpan = 'tall' | 'half' | 'wide';
export type GalleryGroup = 'Power Apps' | 'Power Automate' | 'Power BI' | 'SharePoint';

export interface GalleryItem {
  src: string;
  caption?: string;
  group: GalleryGroup;
}

export interface Project {
  id: string;
  num: string;
  title: string;
  tag: string;
  year: string;
  role: string;
  timeline: string;
  swatch: string;
  lede: string;
  body: string;
  stack: string[];
  span: ProjectSpan;
  shape: ShapeKind;
  link: string;
  href?: string;
  gallery?: GalleryItem[];
  status?: string;
  video?: string;
  poster?: string;
}

export interface SkillGroup {
  title: string;
  swatch: string;
  items: string[];
}

export interface SocialLink {
  label: string;
  href: string;
  color: string;
}

function range(prefix: string, count: number, ext: 'png' | 'jpg', group: GalleryGroup): GalleryItem[] {
  return Array.from({ length: count }, (_, i) => ({
    src: `/showcase/${prefix}-${String(i + 1).padStart(2, '0')}.${ext}`,
    group,
  }));
}

const POWER_PLATFORM_GALLERY: GalleryItem[] = [
  ...range('power-apps', 16, 'png', 'Power Apps'),
  ...range('power-automate', 2, 'jpg', 'Power Automate'),
  ...range('power-bi', 3, 'png', 'Power BI'),
  ...range('sharepoint', 4, 'png', 'SharePoint'),
];

export const PROJECTS: Project[] = [
  {
    id: 'movn',
    num: '01',
    title: 'Movn Platform',
    tag: 'Monorepo · Web · CRM · API',
    year: '2026',
    role: 'Sole developer',
    timeline: 'Ongoing',
    swatch: 'var(--purple)',
    lede: 'The website, CRM, booking system and mobile app of a US moving company.',
    body: 'Movn has served over 100 customers since launching in mid 2026. Its Vue 3 website and CRM share a TypeScript and Express API with more than 180 endpoints on PostgreSQL. Of about 150 AI price quotes so far, most are used unchanged and the rest usually land within 14% of the final price. Stripe has processed about 200 deposits and final payments. Over 100 automated tests back the platform, including Playwright tests that follow a quote from the website to the CRM.',
    stack: ['Vue 3', 'TypeScript', 'Express', 'PostgreSQL', 'OpenAI API', 'Stripe API'],
    span: 'tall',
    shape: 'circle',
    link: 'movnbids.com',
    href: 'https://movnbids.com/',
  },
  {
    id: 'shoptr',
    num: '02',
    title: 'ShopTR',
    tag: 'Mobile · Inventory',
    year: '2025',
    role: 'Developer',
    timeline: '3 months',
    swatch: 'var(--green)',
    lede: 'A multi-tenant inventory app with role-based access, immutable stock logs, and low-stock alerts.',
    body: 'Cross-platform Flutter app on the front, Express + TypeScript on the back, PostgreSQL underneath. Multi-tenant company isolation, JWT auth, three permission roles (Admin / Manager / Employee), and immutable inventory logs so movement history is never edited in place. CRUD for products, categories, and suppliers.',
    stack: ['Flutter', 'Dart', 'Riverpod', 'Express', 'TypeScript', 'PostgreSQL', 'JWT'],
    span: 'half',
    shape: 'grid',
    link: 'github.com/Hale17OT/ShopTR',
    href: 'https://github.com/Hale17OT/ShopTR',
  },
  {
    id: 'checklist-app',
    num: '03',
    title: 'Safety Checklist',
    tag: 'Mobile · Aviation',
    year: '2024',
    role: 'Developer',
    timeline: 'Lived on Play Store · 8 months',
    swatch: 'var(--maroon)',
    lede: 'A Flutter checklist app built for Ethiopian Airlines — live on the Play Store for eight months before the company took it down.',
    body: 'Cross-platform Flutter client backed by the EtGround .NET API. Designed for ground crews running through pre-flight and operational checklists, with offline tolerance and Firebase integration for sign-in and reporting. Shipped to the Play Store and used by airline staff for eight months before being pulled internally by the company.',
    stack: ['Flutter', 'Dart', 'Firebase', 'EtGround API'],
    span: 'half',
    shape: 'triangle',
    link: 'github.com/Hale17OT/checklist_app',
    href: 'https://github.com/Hale17OT/checklist_app',
  },
  {
    id: 'power-platform',
    num: '04',
    title: 'Power Platform Portfolio',
    tag: 'Power Apps · Automate · BI · SharePoint',
    year: '2024–2026',
    role: 'Developer & Designer',
    timeline: 'Client work across multiple engagements',
    swatch: 'var(--yellow)',
    lede: 'Production Power Apps, automation flows, BI dashboards, and SharePoint structures — built end-to-end for enterprise clients.',
    body: 'At Vision Vertex Solutions I developed most of ROUTE, a document approval system, and contributed to Spend Plan Tracker for budget requests. Both are in active use in an office of more than 60 employees. I automated approval order, SharePoint permissions and meeting scheduling, and designed the Power Apps screens and the Dataverse database behind ROUTE.',
    stack: ['Power Apps', 'Power Automate', 'Power BI', 'SharePoint', 'Power FX', 'Dataverse'],
    span: 'wide',
    shape: 'sun',
    link: 'Client work',
    gallery: POWER_PLATFORM_GALLERY,
  },
  {
    id: 'folder-icon-generator',
    num: '05',
    title: 'Folder Icon Generator',
    tag: 'Web · Image Tool',
    year: '2025',
    role: 'Designer & Engineer',
    timeline: 'Side project',
    swatch: 'var(--red)',
    lede: 'A browser-based tool that turns any image into a Windows or macOS folder icon — drag, drop, export.',
    body: "Folio takes a PNG / JPG / WebP up to 8 MB and lets you live-edit placement with scale, rotation, opacity, and blend modes against two folder shapes and four visual styles. Three export modes: single PNG, dual-orientation ZIP, or a portable Windows folder package with embedded icons and a desktop.ini that survives the folder being moved. All client-side — no backend, no accounts. IndexedDB-backed project history, 50 levels of undo / redo, full keyboard shortcuts.",
    stack: ['TypeScript', 'Expo SDK 54', 'React Native Web', 'Expo Router', 'Zustand', 'IndexedDB', 'JSZip', 'png2icons'],
    span: 'half',
    shape: 'wave',
    link: 'github.com/Hale17OT/Folder-Icon-Generator',
    href: 'https://github.com/Hale17OT/Folder-Icon-Generator',
  },
  {
    id: 'power-canvas',
    num: '06',
    title: 'PowerCanvas',
    tag: 'Developer tooling · Power Platform',
    year: '2026',
    role: 'Creator & Engineer',
    timeline: 'Ongoing',
    swatch: 'var(--purple)',
    lede: 'From declarative project files to explainable Power Platform delivery plans.',
    body: 'PowerCanvas is a TypeScript CLI and compiler toolkit for planning and validating Power Platform solutions. It connects Canvas design systems, typed Power Automate workflows, Dataverse resources, and persona security through a unified solution compiler. Schema validation, dependency graphs, ownership checks, and separate plan and apply stages make changes reviewable before delivery. Agent skills support design exploration and diagnostics. Active development continues on provider integrations; live delivery depends on configured environments and explicit deployment gates.',
    stack: ['TypeScript', 'CLI', 'Power Apps', 'Power Automate', 'Dataverse', 'JSON Schema'],
    span: 'half',
    shape: 'spark',
    link: 'Independent project · In development',
    status: 'In development',
  },
  {
    id: 'ninth',
    num: '07',
    title: 'NINTH',
    tag: 'Sports analytics · Data science',
    year: '2026',
    role: 'Creator & Engineer',
    timeline: 'Ongoing',
    swatch: '#58b9a0',
    lede: 'A baseball forecasting application with models trained on over 19,000 games, served through a Python service and an Express API.',
    body: 'A baseball forecasting application with models trained on over 19,000 games, served through a Python service and an Express API. More than 300 automated tests cover it, and GitHub Actions runs the build and core checks on every pull request. NINTH brings schedules, live scores, team standings, player profiles, and matchup analysis into a responsive multi-sport workspace. MLB is its most developed implementation, with live box scores, play-by-play, pitcher workload, and season comparisons. A Python model service combines official statistics and historical features with calibrated projections. Model Lab exposes chronological evaluation and feature contributions so the reasoning behind a projection can be examined. Football, NFL, basketball, and esports workspaces extend the same approach.',
    stack: ['Vue 3', 'TypeScript', 'Express', 'PostgreSQL', 'Python', 'scikit-learn', 'LightGBM', 'Chart.js', 'MLB StatsAPI'],
    span: 'wide',
    shape: 'circle',
    link: 'Independent project · Sports analytics',
    status: 'In development',
  },
];

for (const project of PROJECTS) {
  project.video = `/videos/${project.id}.mp4`;
  project.poster = `/videos/${project.id}.jpg`;
}

const cvSkills = [
  { title: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'C#', 'SQL'] },
  { title: 'Frontend and mobile', items: ['Vue 3', 'React', 'Next.js', 'Tailwind CSS', 'Flutter'] },
  { title: 'Backend', items: ['Node.js', 'Express', '.NET', 'REST APIs', 'Stripe API', 'Google Calendar API'] },
  { title: 'Databases', items: ['PostgreSQL', 'Microsoft Dataverse'] },
  { title: 'AI and automation', items: ['OpenAI API', 'structured outputs', 'image and document extraction', 'scikit-learn', 'LightGBM', 'Power Automate', 'Power Apps'] },
  { title: 'Testing and tools', items: ['Playwright', 'Git', 'GitHub Actions', 'Docker', 'Vercel', 'Railway'] },
];

export const SKILLS: SkillGroup[] = cvSkills.map(group => ({ ...group, swatch: 'var(--green)' }));

export const hstack = {
  id: 'hstack',
  name: 'Hstack',
  object: 'Brass armillary',
  role: 'Developer',
  detail: 'A workflow system for coordinating AI coding agents.',
  problem: 'When several agents work on one task, I need to keep track of their work and decide what to accept.',
  decisions: [
    'It splits a task into steps and assigns a model to each one.',
    'It requires a second review before work is accepted.',
    'It also requires human approval.',
  ],
  delivery: 'A dashboard replays each run and shows where it failed.',
  stack: ['React', 'Node.js', 'SQLite'],
  href: 'https://github.com/Hale17OT/Hstack',
} as const;

const cvProfile = 'Full-stack software engineer with over two and a half years of experience building web and mobile applications in TypeScript, Vue, Node.js and PostgreSQL. Takes products from first requirements to launch and support, builds AI features into live software, and automates business processes with Power Automate.';
const cvLocation = 'Addis Ababa, Ethiopia (UTC+3)';

export const SOCIALS: SocialLink[] = [
  { label: 'github / Hale17OT', href: 'https://github.com/Hale17OT', color: 'var(--green)' },
  { label: 'twitter / @hale17ot', href: 'https://x.com/hale17ot', color: 'var(--red)' },
  { label: 'instagram / hale17ot', href: 'https://www.instagram.com/hale17ot/', color: 'var(--purple)' },
  { label: 'email / haleabdissa17', href: 'mailto:haleabdissa17@gmail.com', color: 'var(--yellow)' },
];

export const HERO = {
  name: 'Hallelujah Abdissa',
  role: 'Full-Stack Software Engineer',
  focus: 'AI Integration & Automation',
  location: cvLocation,
  statement: cvProfile,
  email: 'haleabdissa17@gmail.com',
  cvHref: '/Hallelujah-Abdissa-CV.pdf',
} as const;

// ---------------------------------------------------------------------------
// CHANNEL 08 — VERIFIED PROFESSIONAL PROFILE
// Sources: public/Hallelujah-Abdissa-CV.pdf and the project registry above.
// Do not add employment dates, clients, certifications, or metrics that are
// not present in those sources.
// ---------------------------------------------------------------------------

export interface ExpertiseGroup {
  title: string;
  kicker: string;
  items: string[];
  evidence: string;
}

export interface ExperienceItem {
  role: string;
  org: string;
  period: string;
  location?: string;
  summary: string;
  bullets: string[];
  current?: boolean;
}

export interface EducationItem {
  degree: string;
  school: string;
  period: string;
  note?: string;
}

export interface SelectedWorkNote {
  projectId: string;
  problem: string;
  decisions: string[];
}

export interface ApproachItem {
  title: string;
  body: string;
  proof: string;
}

export interface ServiceItem {
  title: string;
  description: string;
  tags: string[];
}

export const PROFILE = {
  intro: cvProfile,
  summary: cvProfile,
  based: cvLocation,
  languages: [{ name: 'English', level: 'Fluent' }],
  quickFacts: [
    { label: 'Current', value: 'Sole developer, MOVN' },
    { label: 'Focus', value: 'TypeScript, Vue, Node.js and PostgreSQL' },
    { label: 'Education', value: 'BSc in Software Engineering, AASTU' },
  ],
  expertise: cvSkills.map(group => ({ ...group, kicker: '', evidence: '' })) as ExpertiseGroup[],
  selectedWork: [
    {
      projectId: 'movn',
      problem: 'A US moving company needed a website, CRM, booking system and mobile app to handle quotes, customer intake and move operations.',
      decisions: [
        'Built the customer site and staff CRM in Vue 3, on a TypeScript and Express API with more than 180 endpoints and PostgreSQL.',
        'Engineered AI price quotes that use similar completed jobs as a reference. When the AI is unavailable, a backup engine takes the middle price of up to three of the closest completed moves.',
        'Used the OpenAI API to list furniture from photos and fill in delivery forms from uploaded documents.',
        'Added Stripe deposits and final payments, online contract signing, Google Calendar sync and role-based access.',
      ],
    },
    {
      projectId: 'power-platform',
      problem:
        'Enterprise teams needed working business systems — not a collection of disconnected low-code demos.',
      decisions: [
        'Developed most of ROUTE for document approvals and contributed to Spend Plan Tracker for budget requests',
        'Power Automate flows for approval order, SharePoint permissions and meeting scheduling',
        'Dataverse and SharePoint structures sized for real usage',
        'Power BI dashboards that make operational data actionable',
      ],
    },
    {
      projectId: 'ninth',
      problem:
        'Sports coverage often presents conclusions without showing the evidence, uncertainty, or reasoning behind them.',
      decisions: [
        'Python model service with calibrated projections',
        'Chronological evaluation and feature contributions in Model Lab',
        'Multi-sport workspace on Vue 3, TypeScript, and Express',
        'Official statistics and historical features kept inspectable',
      ],
    },
    {
      projectId: 'shoptr',
      problem:
        'Multi-tenant inventory systems need strict tenant isolation and an audit trail that cannot be quietly rewritten.',
      decisions: [
        'JWT authentication with Admin / Manager / Employee roles',
        'Immutable stock logs instead of edited movement history',
        'Flutter + Riverpod client for cross-platform use',
        'Express/TypeScript API over PostgreSQL',
      ],
    },
    {
      projectId: 'checklist-app',
      problem:
        'Ground crews needed a reliable digital checklist that could survive real operational conditions.',
      decisions: [
        'Flutter client backed by the EtGround .NET API',
        'Offline tolerance and Firebase sign-in/reporting',
        'Shipped to the Play Store and used for eight months',
        'Designed around pre-flight and operational checklists',
      ],
    },
  ] as SelectedWorkNote[],
  approach: [
    {
      title: 'Requirements before implementation',
      body:
        'At Vision Vertex Solutions I led and contributed to client requirement-gathering sessions, then translated functional needs into Power Apps design and architecture. The useful output is not a document — it is a shared decision about what the system must do.',
      proof: 'Vision Vertex Solutions · client Power Apps delivery',
    },
    {
      title: 'Build the whole workflow',
      body:
        'Movn is a public site, an internal CRM, and one API that owns PostgreSQL. The Power Platform work connects apps, flows, data, and reporting. I try to close the loop instead of stopping at the first screen that looks finished.',
      proof: 'Movn · Power Platform portfolio',
    },
    {
      title: 'Design data and permissions first',
      body:
        'ShopTR isolates tenants and roles, and its stock history is append-only. Dataverse and SharePoint work starts with the security model, because the form layout is the easy part to change later.',
      proof: 'ShopTR · Dataverse & SharePoint solutions',
    },
    {
      title: 'Make the work verifiable',
      body:
        'At Eaglepoint AI I produce test suites, validation artifacts, self-test reports, and reproducible deliverables. PowerCanvas separates plan and apply stages. This portfolio runs an automated Playwright compliance suite before release.',
      proof: 'Eaglepoint AI · PowerCanvas · this repository',
    },
    {
      title: 'Balance interface and engineering',
      body:
        'I designed user interfaces at Ethiopian Airlines and bespoke Power Apps interfaces for clients. This 3D portfolio is the same idea in another medium: a strong visual direction with keyboard access, reduced-motion behavior, and mobile fallbacks.',
      proof: 'Ethiopian Airlines · Power Apps · this portfolio',
    },
    {
      title: 'Leave it maintainable',
      body:
        'Shared types, documented APIs, READMEs, and one-command local environments are part of the delivery. The next engineer should not need me on a call to understand how to run the system.',
      proof: 'Movn monorepo · Eaglepoint AI documentation · project READMEs',
    },
  ],
  experience: [
    {
      role: 'Freelance Software Engineer',
      org: 'MOVN (movnbids.com)',
      period: 'Freelance · April 2026 to Present',
      summary: 'Full-stack development for a US moving company.',
      bullets: [
        'Independently developed and launched a full-stack platform for a US moving company: customer website, staff CRM, booking system and mobile app. It has served over 100 customers since launching in mid 2026.',
        'Designed and built a TypeScript and Express API with more than 180 endpoints on PostgreSQL, and its Vue 3 interfaces.',
        'Engineered AI price quotes that use similar completed jobs as a reference. Of about 150 quotes so far, most are used unchanged and the rest usually land within 14% of the final price.',
        'Built a backup quote engine for when the AI is unavailable. It takes the middle price of up to three of the closest completed moves, matched on item count, move size and local or long-distance route.',
        'Integrated Stripe for deposits and final payments, with about 200 payments processed to date.',
        "Developed two intake tools with the OpenAI API: one lists the furniture in a customer's photo, the other fills in a delivery form from an uploaded document.",
        'Implemented online contract signing, Google Calendar sync and role-based access. Backed the platform with over 100 automated tests, including Playwright tests that follow a quote from the website to the CRM.',
      ],
      current: true,
    },
    {
      role: 'Junior Developer',
      org: 'Vision Vertex Solutions',
      period: 'Full-time · July 2025 to December 2026',
      summary: 'Power Platform development for document approvals and budget requests.',
      bullets: [
        'Developed most of ROUTE, a document approval system, and contributed to Spend Plan Tracker for budget requests. Both are in active use in an office of more than 60 employees.',
        'Automated approval order, SharePoint permissions and meeting scheduling with Power Automate, and designed the Power Apps screens and the Dataverse database behind ROUTE.',
        'Led client meetings to define what each system needed to do. Joined as an intern and was promoted in November 2025.',
      ],
    },
    {
      role: 'Software Consultant',
      org: 'Eaglepoint AI',
      period: 'Contract · March 2026 to Present',
      summary: 'Evaluation of AI coding agents and review of AI-written code.',
      bullets: [
        'Completed over 150 evaluation tasks on AI coding agents, writing the tests they were scored against and explaining where their code failed. Now reviews AI-written code to decide whether a repository is eligible for use.',
      ],
      current: true,
    },
    {
      role: 'Software Development Intern',
      org: 'Ethiopian Airlines',
      period: 'Internship · July 2024 to June 2025',
      summary: 'Flutter and .NET development for ground-crew checks.',
      bullets: [
        'Developed Flutter screens and C# .NET backend features for a system that tracks the checks ground crews must finish before an aircraft can land or take off. Presented it to more than 100 senior employees.',
      ],
    },
  ] as ExperienceItem[],
  education: [
    {
      degree: 'BSc in Software Engineering',
      school: 'Addis Ababa Science and Technology University',
      period: '2025',
    },
  ] as EducationItem[],
  credentials: [
    { title: 'Microsoft Certified: Power Platform Functional Consultant Associate (PL-200)', issuer: 'Microsoft', year: '2026', id: 'FB7DBB252DD8EB82' },
  ],
  services: [
    {
      title: 'Power Apps & business applications',
      description:
        'Canvas and model-driven apps, Dataverse and SharePoint data models, custom connectors, Power FX, and security roles — built around the workflow people actually use.',
      tags: ['Power Apps', 'Dataverse', 'SharePoint', 'Power FX'],
    },
    {
      title: 'Workflow automation & Microsoft 365',
      description:
        'Power Automate flows, approvals, system integrations, handoffs, and AI agents that remove manual steps instead of adding another dashboard.',
      tags: ['Power Automate', 'Microsoft 365', 'Copilot Studio'],
    },
    {
      title: 'Full-stack web apps & APIs',
      description:
        'Vue and TypeScript frontends, Node/Express and .NET APIs, PostgreSQL data models, authentication, payments, and Docker-based environments.',
      tags: ['Vue 3', 'TypeScript', 'Node / Express', '.NET / C#', 'PostgreSQL'],
    },
    {
      title: 'Mobile applications',
      description:
        'Flutter/Dart clients with API integration, offline tolerance, Firebase, and the practical details that make a field application usable.',
      tags: ['Flutter', 'Dart', 'Firebase', 'Offline-first'],
    },
    {
      title: 'Interactive 3D & specialized frontend',
      description:
        'Three.js and WebGL scenes, Web Audio interaction, motion direction, and responsive 3D experiences with accessible fallbacks.',
      tags: ['Three.js', 'WebGL', 'Web Audio', 'UI/UX'],
    },
    {
      title: 'Data & reporting',
      description:
        'Power BI dashboards, SQL, data migration, and operational reporting that gives a team a clear view of what is actually happening.',
      tags: ['Power BI', 'SQL', 'Data migration'],
    },
  ] as ServiceItem[],
  philosophy: {
    title: 'Software that survives the demo.',
    body:
      'The demo is the easy part. The work I care about is what happens when real users, real data, and real permissions arrive: whether the workflow still makes sense, whether the audit trail is intact, whether the next developer can run it. I like small, legible systems, direct communication, and interfaces that respect the person using them. I work from Addis Ababa (UTC+3) and collaborate remotely with teams and clients across time zones.',
    values: [
      'Understand the workflow before choosing the tool.',
      'Keep data ownership and permissions explicit.',
      'Show the evidence behind an automated result.',
      'Leave documentation that makes the system reproducible.',
    ],
  },
} as const;


export const MARQUEE_TOP = [
  'RUNTIME: .NET 8 / C#',
  'TYPESCRIPT & VUE',
  'ENTERPRISE POWER APPS',
  'POWER AUTOMATE FLOWS',
  'FLUTTER OFFLINE-FIRST',
  'DATAVERSE ARCHITECTURE',
  'POWER BI ANALYTICS',
  'DOCKER & CI/CD',
];
export const MARQUEE_BOTTOM = [
  'SYSTEM STATUS: OPERATIONAL',
  'SELECTED WORK // 2024—2026',
  'LOCATION: ADDIS ABABA [UTC+3]',
  'PRODUCTION DEPLOYMENTS',
  'DUAL-STACK ARCHITECTURE',
  'OPEN FOR CONTRACT',
];
