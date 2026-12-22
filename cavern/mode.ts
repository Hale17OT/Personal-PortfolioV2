import { hstack, projects } from './content'
import { cover, clearInk } from './inkTransition'
import { computed, ref, watch } from 'vue'

export type Mode = 'cavern' | 'boring'

const preferenceKey = 'ink-cavern:preferences'
const media = matchMedia('(prefers-reduced-motion: reduce)')
export const systemReduced = ref(media.matches)
export const reduced = ref(false)
export const lightweight = ref(false)
export const paused = computed(() => systemReduced.value || reduced.value || lightweight.value)

function restorePreferences() {
  systemReduced.value = media.matches
  try {
    const saved = JSON.parse(sessionStorage.getItem(preferenceKey) || '{}')
    reduced.value = saved?.reduced === true
    lightweight.value = saved?.lightweight === true
  } catch {
    // Keep this document's settings when storage is blocked.
  }
}
restorePreferences()
media.addEventListener('change', () => { systemReduced.value = media.matches })
watch([reduced, lightweight], ([reduced, lightweight]) => {
  try {
    sessionStorage.setItem(preferenceKey, JSON.stringify({ reduced, lightweight }))
  } catch {
    // The switches still work in memory.
  }
})

export function inventorySection(hash: string): string {
  const id = hash.replace(/^#/, '').replace(/^(relic|brew|grimoire|pour)\//, '')
  if (['house', 'wayroot', 'watch-movn', 'watch-wayroot'].includes(id)) return 'movn'
  if (['grimoire', 'contents', 'cauldron', 'table', 'work', 'projects'].includes(id)) return 'projects'
  if (id === 'cv') return 'education'
  if (
    id === hstack.id ||
    projects.some((project) => project.id === id) ||
    ['experience', 'education', 'expertise', 'services', 'contact'].includes(id)
  )
    return id
  return 'top'
}

export function modeHref(to: Mode, hash: string): string {
  const url = new URL(location.href)
  if (to === 'boring') {
    url.searchParams.set('mode', 'boring')
    url.hash = inventorySection(hash)
  } else {
    url.searchParams.delete('mode')
    const id = hash.replace(/^#/, '')
    url.hash =
      id === 'projects'
        ? 'cauldron'
        : id === 'top'
          ? ''
          : id === 'education' || id === 'expertise'
            ? 'cv'
            : id === 'services'
              ? 'contact'
              : id
  }
  return url.href
}

let pending = false
function resetSwitch() {
  pending = false
  clearInk()
}
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    restorePreferences()
    resetSwitch()
  }
})
window.addEventListener('pagehide', resetSwitch)
window.addEventListener('popstate', () => {
  if (pending) resetSwitch()
})

export async function switchMode(to: Mode, origin: HTMLElement): Promise<void> {
  if (pending) return
  pending = true
  // The inventory anchor tracks the reading position, independent of the last fragment.
  const href =
    to === 'cavern' && origin instanceof HTMLAnchorElement ? origin.href : modeHref(to, location.hash)
  const lamp = origin.querySelector('.light') ?? origin
  try {
    await cover(to, lamp.getBoundingClientRect(), paused.value, href)
    if (pending) {
      location.assign(href)
      window.setTimeout(() => {
        pending = false
      }, 1000)
    }
  } catch {
    pending = false
    clearInk()
  }
}
