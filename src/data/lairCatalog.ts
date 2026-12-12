import {
  HERO,
  PROFILE,
  PROJECTS,
  SKILLS,
  SOCIALS,
  type EducationItem,
  type ExperienceItem,
  type GalleryItem,
  type Project,
  type SelectedWorkNote,
  type ServiceItem,
  type SkillGroup,
  type SocialLink,
} from './content';

export const PROJECT_RELIC_IDS = [
  'movn',
  'shoptr',
  'checklist-app',
  'power-platform',
  'folder-icon-generator',
  'power-canvas',
  'ninth',
] as const;

export type ProjectRelicId = (typeof PROJECT_RELIC_IDS)[number];

export const RELIC_IDS = [
  ...PROJECT_RELIC_IDS,
  'resume',
  'experience',
] as const;

export type RelicId = (typeof RELIC_IDS)[number];

export const LAIR_TARGET_IDS = [
  ...RELIC_IDS,
  'cauldron',
] as const;

export type LairTargetId = (typeof LAIR_TARGET_IDS)[number];

export const SUPPORT_IDS = [
  'hearth-dais',
  'sideboard-deck',
  'sideboard-riser',
  'alchemist-workbench',
  'reagent-hutch',
  'divination-pedestal',
  'oak-lectern',
] as const;

export type SupportId = (typeof SUPPORT_IDS)[number];

export type Vec3Tuple = readonly [number, number, number];
export type Vec2Tuple = readonly [number, number];

/**
 * Superset prohibited-term guard enforced across NINTH and all Wizard's Lair copy.
 * Substring tokens remain intentionally unanchored where required by the compliance suite.
 */
export const LAIR_PROHIBITED_TERMS_REGEX = /betting|wager|sportsbook|odds|\bbet\b/i;

export function findProhibitedLairTerms(text: string): string[] {
  if (!text) return [];
  const globalMatcher = new RegExp(LAIR_PROHIBITED_TERMS_REGEX.source, 'gi');
  const seen = new Set<string>();
  let match: RegExpExecArray | null = globalMatcher.exec(text);
  while (match !== null) {
    seen.add(match[0].toLowerCase());
    match = globalMatcher.exec(text);
  }
  return Array.from(seen);
}

export function assertCleanLairCopy(text: string, context: string): void {
  const matches = findProhibitedLairTerms(text);
  if (matches.length > 0) {
    throw new Error(
      `Prohibited terminology [${matches.join(', ')}] detected in ${context}`
    );
  }
}

export function isProjectRelicId(value: string): value is ProjectRelicId {
  return (PROJECT_RELIC_IDS as readonly string[]).includes(value);
}

export function isRelicId(value: string): value is RelicId {
  return (RELIC_IDS as readonly string[]).includes(value);
}

export function isLairTargetId(value: string): value is LairTargetId {
  return (LAIR_TARGET_IDS as readonly string[]).includes(value);
}

export type CameraPresetId = 'desktop' | 'tablet' | 'mobile';

export interface CameraPreset {
  readonly id: CameraPresetId;
  readonly position: Vec3Tuple;
  readonly lookAt: Vec3Tuple;
  readonly fov: number;
  readonly pointerParallaxMeters?: number;
  readonly preserveHorizontalFovBelowAspect?: number;
  readonly maxFov?: number;
  readonly maxYawRad?: number;
}

export const LAIR_BREAKPOINT_MOBILE_MAX = 768;
export const LAIR_BREAKPOINT_TABLET_MAX = 1024;
export const LAIR_FLOOR_Y = 0.0508;

export const LAIR_FRONT_STAGE_POSES = {
  desktop: [-0.46, -0.02, -1.38],
  mobile: [0.0, 0.28, -1.52],
} as const satisfies Readonly<Record<'desktop' | 'mobile', Vec3Tuple>>;

export const LAIR_CAMERA_PRESETS = {
  desktop: {
    id: 'desktop',
    position: [0.96, 1.93, 1.66],
    lookAt: [0.65, 1.51, -2.65],
    fov: 49,
    preserveHorizontalFovBelowAspect: 1.32,
    maxFov: 63,
    pointerParallaxMeters: 0.06,
  },
  tablet: {
    id: 'tablet',
    position: [1.04, 1.87, 1.62],
    lookAt: [0.76, 1.52, -2.65],
    fov: 50,
    preserveHorizontalFovBelowAspect: 1.333,
    maxFov: 68,
    maxYawRad: 0.28,
  },
  mobile: {
    id: 'mobile',
    position: [1.34, 1.82, 1.54],
    lookAt: [1.14, 1.57, -2.65],
    fov: 58,
    maxYawRad: 0.57,
  },
} as const satisfies Readonly<Record<CameraPresetId, CameraPreset>>;

export function resolveCameraPresetFov(preset: CameraPreset, aspect: number): number {
  const safeAspect = Math.max(aspect, 0.2);
  if (
    preset.preserveHorizontalFovBelowAspect !== undefined &&
    safeAspect < preset.preserveHorizontalFovBelowAspect
  ) {
    const baseHalfRad = (preset.fov * Math.PI) / 360;
    const scaledFovDeg =
      (2 *
        Math.atan(
          Math.tan(baseHalfRad) * (preset.preserveHorizontalFovBelowAspect / safeAspect)
        ) *
        180) /
      Math.PI;
    return Math.min(preset.maxFov ?? scaledFovDeg, scaledFovDeg);
  }
  return preset.fov;
}

export interface CauldronDefinition {
  readonly id: 'cauldron';
  readonly title: string;
  readonly subtitle: string;
  readonly lede: string;
  readonly objectForm: string;
  readonly supportId: 'hearth-dais';
  readonly supportLabel: string;
  readonly baseY: number;
  readonly kettleRimY: number;
  readonly kettleRadius: number;
  readonly proxyCenter: Vec3Tuple;
  readonly proxyRadius: number;
  readonly desktopNdc: Vec2Tuple;
  readonly rearWallClearanceMeters: number;
  readonly hearthReliefClearanceMeters: number;
  readonly runeGlyph: string;
  readonly shortcutKey: 'C';
  readonly cvHref: string;
  readonly summaryCounts: {
    readonly projects: number;
    readonly roles: number;
    readonly powerPlatformScreens: number;
    readonly skillPillars: number;
  };
}

export interface ProjectShowcaseEntry {
  readonly projectId: ProjectRelicId;
  readonly source: 'selected-work' | 'project-registry';
  readonly project: Project;
  readonly selectedWorkNote: SelectedWorkNote | null;
  readonly num: string;
  readonly title: string;
  readonly tag: string;
  readonly year: string;
  readonly role: string;
  readonly timeline: string;
  readonly period: string;
  readonly status: string | null;
  readonly lede: string;
  readonly body: string;
  readonly problem: string | null;
  readonly decisions: readonly string[];
  readonly outcome: string;
  readonly stack: readonly string[];
  readonly link: string;
  readonly href: string | null;
  readonly video: string;
  readonly poster: string;
  readonly gallery: readonly GalleryItem[];
}

export interface ResumeRelicData {
  readonly cvHref: string;
  readonly name: string;
  readonly role: string;
  readonly location: string;
  readonly based: string;
  readonly availability: string;
  readonly email: string;
  readonly statement: string;
  readonly summary: string;
  readonly quickFacts: typeof PROFILE.quickFacts;
  readonly education: readonly EducationItem[];
  readonly languages: typeof PROFILE.languages;
  readonly skills: readonly SkillGroup[];
  readonly socials: readonly SocialLink[];
  readonly credentials: typeof PROFILE.credentials;
}

export interface ExperienceSectionNavItem {
  readonly id:
    | 'profile'
    | 'expertise'
    | 'work'
    | 'approach'
    | 'background'
    | 'services'
    | 'philosophy';
  readonly num: string;
  readonly label: string;
}

export const EXPERIENCE_SECTION_NAV: readonly ExperienceSectionNavItem[] = [
  { id: 'profile', num: '01', label: 'Profile' },
  { id: 'expertise', num: '02', label: 'Expertise' },
  { id: 'work', num: '03', label: 'Selected Work' },
  { id: 'approach', num: '04', label: 'Approach' },
  { id: 'background', num: '05', label: 'Background' },
  { id: 'services', num: '06', label: 'Services' },
  { id: 'philosophy', num: '07', label: 'Philosophy' },
] as const;

export interface ExperienceRelicData {
  readonly intro: string;
  readonly introDetail: string;
  readonly summary: string;
  readonly based: string;
  readonly availability: string;
  readonly contactNote: string;
  readonly cvHref: string;
  readonly email: string;
  readonly sections: readonly ExperienceSectionNavItem[];
  readonly experience: readonly ExperienceItem[];
  readonly education: readonly EducationItem[];
  readonly expertise: typeof PROFILE.expertise;
  readonly approach: typeof PROFILE.approach;
  readonly services: readonly ServiceItem[];
  readonly philosophy: typeof PROFILE.philosophy;
  readonly principles: readonly string[];
}

interface RelicDefinitionBase {
  readonly id: RelicId;
  readonly kind: 'project' | 'resume' | 'experience';
  readonly order: number;
  readonly code: string;
  readonly runeNumeral: string;
  readonly runeGlyph: string;
  readonly title: string;
  readonly subtitle: string;
  readonly lede: string;
  readonly objectForm: string;
  readonly supportId: SupportId;
  readonly supportLabel: string;
  readonly baseY: number;
  readonly proxyCenter: Vec3Tuple;
  readonly proxyRadius: 0.2;
  readonly desktopNdc: Vec2Tuple;
  readonly swatch: string;
}

export interface ProjectRelicDefinition extends RelicDefinitionBase {
  readonly id: ProjectRelicId;
  readonly kind: 'project';
  readonly project: Project;
  readonly showcase: ProjectShowcaseEntry;
}

export interface ResumeRelicDefinition extends RelicDefinitionBase {
  readonly id: 'resume';
  readonly kind: 'resume';
  readonly resumeData: ResumeRelicData;
}

export interface ExperienceRelicDefinition extends RelicDefinitionBase {
  readonly id: 'experience';
  readonly kind: 'experience';
  readonly experienceData: ExperienceRelicData;
}

export type RelicDefinition =
  | ProjectRelicDefinition
  | ResumeRelicDefinition
  | ExperienceRelicDefinition;

const PROJECTS_BY_ID = new Map<ProjectRelicId, Project>();
for (const project of PROJECTS) {
  if (!isProjectRelicId(project.id)) {
    throw new Error(`Unexpected project id "${project.id}" in PROJECTS registry`);
  }
  PROJECTS_BY_ID.set(project.id, project);
}

for (const requiredId of PROJECT_RELIC_IDS) {
  if (!PROJECTS_BY_ID.has(requiredId)) {
    throw new Error(`Missing canonical project "${requiredId}" in PROJECTS registry`);
  }
}

const SELECTED_WORK_BY_ID = new Map<ProjectRelicId, SelectedWorkNote>();
for (const note of PROFILE.selectedWork) {
  if (!isProjectRelicId(note.projectId)) {
    throw new Error(
      `Unexpected projectId "${note.projectId}" in PROFILE.selectedWork`
    );
  }
  SELECTED_WORK_BY_ID.set(note.projectId, note);
}

function buildProjectShowcaseEntry(projectId: ProjectRelicId): ProjectShowcaseEntry {
  const project = PROJECTS_BY_ID.get(projectId);
  if (!project) {
    throw new Error(`Unknown project relic id "${projectId}"`);
  }
  const selectedWorkNote = SELECTED_WORK_BY_ID.get(projectId) ?? null;
  const period = project.timeline
    ? `${project.year} · ${project.timeline}`
    : project.year;

  return {
    projectId,
    source: selectedWorkNote ? 'selected-work' : 'project-registry',
    project,
    selectedWorkNote,
    num: project.num,
    title: project.title,
    tag: project.tag,
    year: project.year,
    role: project.role,
    timeline: project.timeline,
    period,
    status: project.status ?? null,
    lede: project.lede,
    body: project.body,
    problem: selectedWorkNote ? selectedWorkNote.problem : null,
    decisions: selectedWorkNote ? [...selectedWorkNote.decisions] : [],
    outcome: project.body,
    stack: [...project.stack],
    link: project.link,
    href: project.href ?? null,
    video: project.video ?? `/videos/${project.id}.mp4`,
    poster: project.poster ?? `/videos/${project.id}.jpg`,
    gallery: project.gallery ? [...project.gallery] : [],
  };
}

export const PROJECT_SHOWCASE_BY_ID: Readonly<
  Record<ProjectRelicId, ProjectShowcaseEntry>
> = {
  movn: buildProjectShowcaseEntry('movn'),
  shoptr: buildProjectShowcaseEntry('shoptr'),
  'checklist-app': buildProjectShowcaseEntry('checklist-app'),
  'power-platform': buildProjectShowcaseEntry('power-platform'),
  'folder-icon-generator': buildProjectShowcaseEntry('folder-icon-generator'),
  'power-canvas': buildProjectShowcaseEntry('power-canvas'),
  ninth: buildProjectShowcaseEntry('ninth'),
};

export const PROJECT_SHOWCASE_ENTRIES: readonly ProjectShowcaseEntry[] =
  PROJECT_RELIC_IDS.map((id) => PROJECT_SHOWCASE_BY_ID[id]);

export function getProjectShowcaseEntry(
  projectId: ProjectRelicId
): ProjectShowcaseEntry {
  return PROJECT_SHOWCASE_BY_ID[projectId];
}

const POWER_PLATFORM_GALLERY_COUNT =
  PROJECT_SHOWCASE_BY_ID['power-platform'].gallery.length;

export const CAULDRON_DEFINITION: CauldronDefinition = {
  id: 'cauldron',
  title: 'Arcane Scrying Cauldron',
  subtitle:
    'Complete Works Showing · 7 Live Project Films, 4 Verified Roles, Power Platform Showcase & CV',
  lede:
    'Peer into the scrying basin to review Hallelujah Abdissa’s full engineering record across full-stack software, mobile clients, sports analytics, and Microsoft Power Platform delivery.',
  objectForm: 'Forged Cast-Iron Scrying Cauldron',
  supportId: 'hearth-dais',
  supportLabel: 'Stone Hearth Dais seated on interior floor y = 0.0508m',
  baseY: 0.16,
  kettleRimY: 0.88,
  kettleRadius: 0.38,
  proxyCenter: [1.18, 0.54, -2.68],
  proxyRadius: 0.36,
  desktopNdc: [0.31, -0.35],
  rearWallClearanceMeters: 0.353,
  hearthReliefClearanceMeters: 0.303,
  runeGlyph: '✦',
  shortcutKey: 'C',
  cvHref: HERO.cvHref,
  summaryCounts: {
    projects: PROJECT_RELIC_IDS.length,
    roles: PROFILE.experience.length,
    powerPlatformScreens: POWER_PLATFORM_GALLERY_COUNT,
    skillPillars: SKILLS.length,
  },
};

function createProjectRelic(config: {
  id: ProjectRelicId;
  order: number;
  runeNumeral: string;
  runeGlyph: string;
  objectForm: string;
  supportId: SupportId;
  supportLabel: string;
  baseY: number;
  proxyCenter: Vec3Tuple;
  desktopNdc: Vec2Tuple;
}): ProjectRelicDefinition {
  const showcase = PROJECT_SHOWCASE_BY_ID[config.id];
  const { project } = showcase;
  return {
    id: config.id,
    kind: 'project',
    order: config.order,
    code: project.num,
    runeNumeral: config.runeNumeral,
    runeGlyph: config.runeGlyph,
    title: project.title,
    subtitle: `${project.tag} · ${project.year}`,
    lede: project.lede,
    objectForm: config.objectForm,
    supportId: config.supportId,
    supportLabel: config.supportLabel,
    baseY: config.baseY,
    proxyCenter: config.proxyCenter,
    proxyRadius: 0.2,
    desktopNdc: config.desktopNdc,
    swatch: project.swatch,
    project,
    showcase,
  };
}

const RESUME_RELIC_DATA: ResumeRelicData = {
  cvHref: HERO.cvHref,
  name: HERO.name,
  role: HERO.role,
  location: HERO.location,
  based: PROFILE.based,
  availability: PROFILE.availability,
  email: HERO.email,
  statement: HERO.statement,
  summary: PROFILE.summary,
  quickFacts: PROFILE.quickFacts,
  education: PROFILE.education,
  languages: PROFILE.languages,
  skills: SKILLS,
  socials: SOCIALS,
  credentials: PROFILE.credentials,
};

const EXPERIENCE_RELIC_DATA: ExperienceRelicData = {
  intro: PROFILE.intro,
  introDetail: PROFILE.introDetail,
  summary: PROFILE.summary,
  based: PROFILE.based,
  availability: PROFILE.availability,
  contactNote: PROFILE.contactNote,
  cvHref: HERO.cvHref,
  email: HERO.email,
  sections: EXPERIENCE_SECTION_NAV,
  experience: PROFILE.experience,
  education: PROFILE.education,
  expertise: PROFILE.expertise,
  approach: PROFILE.approach,
  services: PROFILE.services,
  philosophy: PROFILE.philosophy,
  principles: PROFILE.philosophy.values,
};

const MOVN_RELIC = createProjectRelic({
  id: 'movn',
  order: 1,
  runeNumeral: 'I',
  runeGlyph: 'ᚱ',
  objectForm: "Wayfarer's Brass Compass & Miniature Arcane Trunk",
  supportId: 'sideboard-deck',
  supportLabel: 'Sideboard right deck (y = 1.067m)',
  baseY: 1.067,
  proxyCenter: [-0.88, 1.21, -2.98],
  desktopNdc: [-0.34, 0.11],
});

const SHOPTR_RELIC = createProjectRelic({
  id: 'shoptr',
  order: 2,
  runeNumeral: 'II',
  runeGlyph: 'ᚠ',
  objectForm: "Apothecary's Balanced Brass Scales & Sealed Ledger",
  supportId: 'alchemist-workbench',
  supportLabel: 'Alchemist Workbench right-front deck (y = 0.960m)',
  baseY: 0.96,
  proxyCenter: [2.22, 1.1, -2.42],
  desktopNdc: [0.8, -0.06],
});

const CHECKLIST_RELIC = createProjectRelic({
  id: 'checklist-app',
  order: 3,
  runeNumeral: 'III',
  runeGlyph: 'ᛏ',
  objectForm: "Sky-Navigator's Winged Astrolabe & Rune Tablet",
  supportId: 'sideboard-riser',
  supportLabel: 'Sideboard upper right riser (y = 1.329m)',
  baseY: 1.329,
  proxyCenter: [-0.97, 1.47, -3.26],
  desktopNdc: [-0.32, 0.25],
});

const POWER_PLATFORM_RELIC = createProjectRelic({
  id: 'power-platform',
  order: 4,
  runeNumeral: 'IV',
  runeGlyph: 'ᛉ',
  objectForm: 'Four-Orb Clockwork Orrery (Apps, Automate, BI, SharePoint)',
  supportId: 'alchemist-workbench',
  supportLabel: 'Alchemist Workbench left-rear deck (y = 0.960m)',
  baseY: 0.96,
  proxyCenter: [1.78, 1.1, -2.76],
  desktopNdc: [0.57, -0.01],
});

const FOLIO_RELIC = createProjectRelic({
  id: 'folder-icon-generator',
  order: 5,
  runeNumeral: 'V',
  runeGlyph: 'ᚲ',
  objectForm: 'Prismatic Transmutation Crystal & Guild Crest Stamp',
  supportId: 'reagent-hutch',
  supportLabel: 'Alchemist Workbench upper reagent hutch (y = 1.380m)',
  baseY: 1.38,
  proxyCenter: [2.04, 1.52, -2.86],
  desktopNdc: [0.69, 0.26],
});

const POWER_CANVAS_RELIC = createProjectRelic({
  id: 'power-canvas',
  order: 6,
  runeNumeral: 'VI',
  runeGlyph: 'ᛇ',
  objectForm: 'Obsidian Runic Compiler Cylinder & Orbiting Glyphs',
  supportId: 'sideboard-deck',
  supportLabel: 'Sideboard center deck (y = 1.067m)',
  baseY: 1.067,
  proxyCenter: [-1.38, 1.21, -2.98],
  desktopNdc: [-0.48, 0.12],
});

const NINTH_RELIC = createProjectRelic({
  id: 'ninth',
  order: 7,
  runeNumeral: 'VII',
  runeGlyph: 'ᛋ',
  objectForm: 'Chronos Star-Chart Scrying Sphere',
  supportId: 'divination-pedestal',
  supportLabel: 'Obsidian Divination Pedestal (y = 0.880m)',
  baseY: 0.88,
  proxyCenter: [0.58, 1.02, -2.76],
  desktopNdc: [0.09, -0.03],
});

const RESUME_RELIC: ResumeRelicDefinition = {
  id: 'resume',
  kind: 'resume',
  order: 8,
  code: '08',
  runeNumeral: 'VIII',
  runeGlyph: 'ᛗ',
  title: 'Resume & Curriculum Vitae',
  subtitle: 'BSc Software Engineering · Addis Ababa [UTC+3]',
  lede: HERO.statement,
  objectForm: 'Grand Wax-Sealed Master Scroll Case & Velvet Vita Tome',
  supportId: 'oak-lectern',
  supportLabel: 'Carved Oak Reading Lectern (y = 1.060m)',
  baseY: 1.06,
  proxyCenter: [0.36, 1.2, -1.92],
  proxyRadius: 0.2,
  desktopNdc: [-0.1, 0.02],
  swatch: 'var(--yellow)',
  resumeData: RESUME_RELIC_DATA,
};

const EXPERIENCE_RELIC: ExperienceRelicDefinition = {
  id: 'experience',
  kind: 'experience',
  order: 9,
  code: '09',
  runeNumeral: 'IX',
  runeGlyph: 'ᛟ',
  title: 'Work Experience & Profile',
  subtitle: 'Eaglepoint AI · Vision Vertex · Ethiopian Airlines · ESL',
  lede: PROFILE.summary,
  objectForm: "Guildmaster's Four-Crest Reliquary Stand",
  supportId: 'sideboard-riser',
  supportLabel: 'Sideboard upper left riser (y = 1.329m)',
  baseY: 1.329,
  proxyCenter: [-1.79, 1.47, -3.26],
  proxyRadius: 0.2,
  desktopNdc: [-0.53, 0.25],
  swatch: 'var(--green)',
  experienceData: EXPERIENCE_RELIC_DATA,
};

export const RELIC_CATALOG: readonly RelicDefinition[] = [
  MOVN_RELIC,
  SHOPTR_RELIC,
  CHECKLIST_RELIC,
  POWER_PLATFORM_RELIC,
  FOLIO_RELIC,
  POWER_CANVAS_RELIC,
  NINTH_RELIC,
  RESUME_RELIC,
  EXPERIENCE_RELIC,
] as const;

export const RELIC_BY_ID: Readonly<Record<RelicId, RelicDefinition>> = {
  movn: MOVN_RELIC,
  shoptr: SHOPTR_RELIC,
  'checklist-app': CHECKLIST_RELIC,
  'power-platform': POWER_PLATFORM_RELIC,
  'folder-icon-generator': FOLIO_RELIC,
  'power-canvas': POWER_CANVAS_RELIC,
  ninth: NINTH_RELIC,
  resume: RESUME_RELIC,
  experience: EXPERIENCE_RELIC,
};

export function getRelicById(id: RelicId): RelicDefinition {
  return RELIC_BY_ID[id];
}

function assertCleanValueTree(value: unknown, pathLabel: string): void {
  if (typeof value === 'string') {
    assertCleanLairCopy(value, pathLabel);
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertCleanValueTree(value[i], `${pathLabel}[${i}]`);
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      assertCleanValueTree(child, `${pathLabel}.${key}`);
    }
  }
}

function assertFiniteVec3(vec: Vec3Tuple, label: string): void {
  if (vec.length !== 3 || vec.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    throw new Error(`[lairCatalog] Non-finite Vec3Tuple at ${label}`);
  }
}

function assertFinitePositive(val: number, label: string): void {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
    throw new Error(`[lairCatalog] Expected positive finite number at ${label}, got ${val}`);
  }
}

export function verifyCatalogIntegrity(): void {
  if (LAIR_PROHIBITED_TERMS_REGEX.flags !== 'i') {
    throw new Error(
      `[lairCatalog] LAIR_PROHIBITED_TERMS_REGEX must use stateless flag "i", got "${LAIR_PROHIBITED_TERMS_REGEX.flags}"`
    );
  }
  assertFinitePositive(LAIR_FLOOR_Y, 'LAIR_FLOOR_Y');
  assertFinitePositive(LAIR_BREAKPOINT_MOBILE_MAX, 'LAIR_BREAKPOINT_MOBILE_MAX');
  assertFiniteVec3(LAIR_FRONT_STAGE_POSES.desktop, 'LAIR_FRONT_STAGE_POSES.desktop');
  assertFiniteVec3(LAIR_FRONT_STAGE_POSES.mobile, 'LAIR_FRONT_STAGE_POSES.mobile');

  for (const [presetKey, preset] of Object.entries(LAIR_CAMERA_PRESETS)) {
    assertFiniteVec3(preset.position, `LAIR_CAMERA_PRESETS.${presetKey}.position`);
    assertFiniteVec3(preset.lookAt, `LAIR_CAMERA_PRESETS.${presetKey}.lookAt`);
    assertFinitePositive(preset.fov, `LAIR_CAMERA_PRESETS.${presetKey}.fov`);
  }

  const wideFov = resolveCameraPresetFov(LAIR_CAMERA_PRESETS.tablet, 1440 / 900);
  const midFov = resolveCameraPresetFov(LAIR_CAMERA_PRESETS.tablet, 1024 / 900);
  const capFov = resolveCameraPresetFov(LAIR_CAMERA_PRESETS.tablet, 769 / 900);
  if (
    Math.abs(wideFov - 50) > 1e-6 ||
    !(midFov > 50 && midFov < 68) ||
    Math.abs(capFov - 68) > 1e-6
  ) {
    throw new Error('[lairCatalog] resolveCameraPresetFov failed wide/interpolated/capped invariant');
  }

  assertFinitePositive(CAULDRON_DEFINITION.baseY, 'CAULDRON_DEFINITION.baseY');
  assertFinitePositive(CAULDRON_DEFINITION.kettleRadius, 'CAULDRON_DEFINITION.kettleRadius');
  assertFinitePositive(CAULDRON_DEFINITION.proxyRadius, 'CAULDRON_DEFINITION.proxyRadius');
  assertFiniteVec3(CAULDRON_DEFINITION.proxyCenter, 'CAULDRON_DEFINITION.proxyCenter');

  for (const relic of RELIC_CATALOG) {
    assertFinitePositive(relic.baseY, `${relic.id}.baseY`);
    assertFinitePositive(relic.proxyRadius, `${relic.id}.proxyRadius`);
    assertFiniteVec3(relic.proxyCenter, `${relic.id}.proxyCenter`);
  }

  assertCleanValueTree(CAULDRON_DEFINITION, 'CAULDRON_DEFINITION');
  assertCleanValueTree(RELIC_CATALOG, 'RELIC_CATALOG');
}

verifyCatalogIntegrity();
