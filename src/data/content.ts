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
    year: '2025',
    role: 'Lead Developer',
    timeline: 'Ongoing',
    swatch: 'var(--purple)',
    lede: 'A three-app monorepo powering lead intake, quoting, move operations, and customer payments for a moving company.',
    body: 'Movn ties together a public marketing site, an internal CRM for leads, quotes, users, assignments, and payment review, and a single Express/TypeScript API that owns all PostgreSQL access. Built as a pnpm + Turborepo workspace with shared types, Stripe for deposits and final payments, Google OAuth for CRM login, and Gmail SMTP for outbound mail. Docker Compose gets the whole stack running locally in one command.',
    stack: ['Vue 3', 'Vite', 'TypeScript', 'Express', 'PostgreSQL', 'Stripe', 'Turborepo', 'Docker'],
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
    body: 'A cross-section of low-code work I have shipped to real clients across Vision Vertex Solutions and independent consulting: canvas Power Apps with bespoke UI, Power Automate flows that wire systems together, Power BI dashboards that turn raw operational data into something a leader can act on, and SharePoint structures sized for actual usage. Open the modal to scroll through screenshots from each.',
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
    lede: 'The game, in context. Live sports data meets transparent statistical analysis.',
    body: 'NINTH brings schedules, live scores, team standings, player profiles, and matchup analysis into a responsive multi-sport workspace. MLB is its most developed implementation, with live box scores, play-by-play, pitcher workload, and season comparisons. A Python model service combines official statistics and historical features with calibrated projections. Model Lab exposes chronological evaluation and feature contributions so the reasoning behind a projection can be examined. Football, NFL, basketball, and esports workspaces extend the same approach.',
    stack: ['Vue 3', 'TypeScript', 'Express', 'Python', 'LightGBM', 'Chart.js', 'MLB StatsAPI'],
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

export const SKILLS: SkillGroup[] = [
  {
    title: 'Engineering',
    swatch: 'var(--green)',
    items: ['C# · .NET 7+', 'TypeScript · Vue · Node', 'Flutter · Dart', 'Python · SQL', 'Docker · DevOps'],
  },
  {
    title: 'Power Platform',
    swatch: 'var(--yellow)',
    items: ['Power Apps · Canvas & Model', 'Power Automate Flows', 'Power BI Dashboards', 'Dataverse Modeling', 'Copilot Studio Agents'],
  },
  {
    title: 'Delivery',
    swatch: 'var(--red)',
    items: ['Requirements Gathering', 'UI / UX Design', 'API & Integration Design', 'Documentation & READMEs', 'Client Presentations'],
  },
];

export const SOCIALS: SocialLink[] = [
  { label: 'github / Hale17OT', href: 'https://github.com/Hale17OT', color: 'var(--green)' },
  { label: 'twitter / @hale17ot', href: 'https://x.com/hale17ot', color: 'var(--red)' },
  { label: 'instagram / hale17ot', href: 'https://www.instagram.com/hale17ot/', color: 'var(--purple)' },
  { label: 'email / haleabdissa17', href: 'mailto:haleabdissa17@gmail.com', color: 'var(--yellow)' },
];

export const HERO = {
  name: 'HALLELUJAH ABDISSA',
  role: 'Independent developer & consultant',
  location: 'Addis Ababa, Ethiopia',
  statement:
    'I build software both ways — custom full-stack code in .NET, TypeScript, and Flutter, and low-code solutions on the Microsoft Power Platform. Working independently from Addis Ababa, taking on engagements across enterprise tooling, mobile apps, and AI work.',
  available: true,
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
  intro:
    "I'm a software engineer who builds the whole system, not just the screen. My work runs in two lanes that reinforce each other: production applications in C#, .NET, TypeScript, Vue, Node, Flutter, and Python, and enterprise business systems on the Microsoft Power Platform — Power Apps, Power Automate, Dataverse, and SharePoint. I'm most useful when a team has a real operational problem, a messy process, or a prototype that needs to become something people can depend on.",
  introDetail:
    "I care about the parts that don't demo well: data ownership, permissions, integration boundaries, error states, tests, and documentation. From Addis Ababa, I've shipped internal software at Ethiopian Airlines, delivered client Power Platform work at Vision Vertex Solutions, built AI-training software at Eaglepoint AI, and have built independent products including Movn and NINTH.",
  summary:
    'Dual-stack engineer working across Microsoft Power Platform and custom full-stack products. I turn operational requirements into working applications, automated workflows, and maintainable systems.',
  based: 'Addis Ababa, Ethiopia · UTC+3',
  availability: 'Open to contract, consulting, and full-time conversations.',
  languages: [
    { name: 'English', level: 'Fluent' },
    { name: 'Amharic', level: 'Fluent' },
    { name: 'Arabic', level: 'Basic' },
  ],
  quickFacts: [
    { label: 'Current', value: 'Consultant at Eaglepoint AI' },
    { label: 'Also', value: 'Junior Developer, Vision Vertex' },
    { label: 'Focus', value: 'Business apps · APIs · workflow automation' },
    { label: 'Education', value: 'BSc Software Engineering, AASTU' },
  ],
  expertise: [
    {
      title: 'Microsoft Power Platform',
      kicker: '01 / ENTERPRISE APPLICATIONS',
      items: [
        'Canvas & model-driven Power Apps',
        'Power Automate cloud flows & approvals',
        'Dataverse modeling & security roles',
        'SharePoint lists, libraries & integration',
        'Power BI dashboards & operational reporting',
        'Power FX, custom connectors & advanced formulas',
        'Copilot Studio agents & AI-assisted workflows',
      ],
      evidence: 'Client delivery at Vision Vertex Solutions and independent consulting.',
    },
    {
      title: 'Full-stack engineering',
      kicker: '02 / CUSTOM SOFTWARE',
      items: [
        'C# / .NET APIs and services',
        'TypeScript, JavaScript, Node.js & Express',
        'Vue 3 + Vite interfaces',
        'Flutter / Dart mobile clients',
        'Python services and data tooling',
        'PostgreSQL, SQL & relational data modeling',
        'Docker, DevOps & CI/CD',
      ],
      evidence: 'Movn, ShopTR, Safety Checklist, PowerCanvas, NINTH, and this portfolio.',
    },
    {
      title: 'Data, integration & automation',
      kicker: '03 / SYSTEMS THAT TALK',
      items: [
        'REST API and integration design',
        'Dataverse & SharePoint data architecture',
        'JWT, OAuth & Stripe integrations',
        'Business process automation',
        'Data migration',
        'AI model evaluation workflows & dataset preparation',
      ],
      evidence: 'Movn payments/auth, Eaglepoint AI delivery, and Power Platform client work.',
    },
    {
      title: 'Interface & interactive',
      kicker: '04 / THE PART PEOPLE TOUCH',
      items: [
        'UI/UX design for enterprise tools',
        'Responsive web and mobile interfaces',
        'Three.js / WebGL 3D experiences',
        'Web Audio API and real-time interaction',
        'Keyboard access, reduced motion & mobile fallbacks',
      ],
      evidence: 'Ethiopian Airlines UI work, bespoke Power Apps interfaces, and this 3D portfolio.',
    },
    {
      title: 'Delivery & quality',
      kicker: '05 / SHIPPING IT PROPERLY',
      items: [
        'Requirements gathering & stakeholder sessions',
        'User acceptance testing',
        'Automated test suites & validation artifacts',
        'README documentation & reproducible deliverables',
        'Client presentations and handover',
      ],
      evidence: 'Vision Vertex requirements work, Ethiopian Airlines UAT, and Eaglepoint AI delivery.',
    },
  ],
  selectedWork: [
    {
      projectId: 'movn',
      problem:
        'A moving company’s lead, quote, operations, and payment journey was spread across separate tools, and the customer experience stopped at a form.',
      decisions: [
        'One Express/TypeScript API owns all PostgreSQL access',
        'pnpm + Turborepo monorepo with shared types across three apps',
        'Stripe deposits and final payments, Google OAuth for CRM access',
        'Docker Compose brings the full stack up in one command',
      ],
    },
    {
      projectId: 'power-platform',
      problem:
        'Enterprise teams needed working business systems — not a collection of disconnected low-code demos.',
      decisions: [
        'Bespoke canvas Power Apps built around the actual workflow',
        'Power Automate flows that connect systems and approvals',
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
      role: 'Mid Level Software Consultant',
      org: 'Eaglepoint AI',
      period: 'Mar 2026 — Present',
      summary:
        'Software delivery for AI training and software development projects, with an emphasis on verifiable, reproducible outputs.',
      bullets: [
        'Designed, developed, tested, and maintained application features, APIs, Dockerized services, and supporting test suites.',
        'Contributed to AI model capability evaluation through software task execution and dataset preparation.',
        'Produced self-test reports, validation artifacts, README documentation, and reproducible project deliverables.',
        'Collaborated with team leads and reviewers to resolve implementation issues and maintain quality standards.',
      ],
      current: true,
    },
    {
      role: 'Junior Developer',
      org: 'Vision Vertex Solutions',
      period: 'Jul 2025 — Present',
      summary:
        'Client-facing Power Platform delivery: requirements, application design, workflow automation, and AI agents.',
      bullets: [
        'Developed and deployed custom Power Apps solutions for enterprise business requirements.',
        'Led or contributed to client requirement-gathering sessions and translated functional needs into application design and architecture.',
        'Designed and implemented Power Automate flows that automate tasks, integrate systems, and streamline operations.',
        'Developed interactive AI agents for customer and client needs.',
      ],
      current: true,
    },
    {
      role: 'Software Development Intern',
      org: 'Ethiopian Airlines',
      period: 'Jul 2024 — Jun 2025',
      summary:
        'Built a proprietary internal application and took it through user acceptance with a large group of stakeholders.',
      bullets: [
        'Developed a high-quality proprietary software application for internal use.',
        'Used DevOps across the project timeline and created user-facing interfaces.',
        'Garnered user acceptance in a meeting of over one hundred high-ranking employees around the world.',
      ],
    },
    {
      role: 'IT Support Intern',
      org: 'Ethiopian Shipping and Logistics',
      period: 'Sep 2022 — Dec 2022',
      summary:
        'Hands-on IT support while the organization’s data center was being implemented.',
      bullets: [
        'Worked as part of the IT support team and helped maintain smooth work orders.',
        'Diagnosed and resolved hardware, software, and network-related issues.',
        'Responded to support requests over the phone and remotely.',
      ],
    },
  ] as ExperienceItem[],
  education: [
    {
      degree: 'BSc Software Engineering',
      school: 'Addis Ababa Science and Technology University',
      period: 'Jun 2021 — Jun 2025',
      note: 'School of Engineering',
    },
  ] as EducationItem[],
  // OWNER: add verified certifications here when available. Nothing is rendered
  // in this block while the array is empty; no credentials are invented.
  credentials: [] as { title: string; issuer: string; year: string }[],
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
  contactNote:
    'If you are working on an enterprise application, a Power Platform rollout, a full-stack product, or an interactive web experience, the best first step is a short conversation about the workflow and the constraints.',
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
