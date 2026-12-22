import { computed, onBeforeUnmount, ref } from 'vue'
import { destinationIds, hstack, projects } from './content'

export type SceneIntent = 'room' | 'relic' | 'armillary' | 'brew' | 'book'
export const pages = ['cv','experience','about','contact'] as const
export type Page = typeof pages[number]
export type Destination = typeof destinationIds[number]
type RelicRoute = `relic/${Destination | typeof hstack.id}`
type ArchiveBrew = 'brew/cv' | 'brew/experience'
export type BookId = Destination | Page | typeof hstack.id
export type BookRoute = 'grimoire' | `grimoire/${BookId}`
export type Route = BookRoute | 'explore' | 'house' | 'cauldron' | Page | Destination | typeof hstack.id | RelicRoute | ArchiveBrew

export function relicRoute(id: Destination | typeof hstack.id): RelicRoute | 'house' {
  return id === 'movn' ? 'house' : `relic/${id}`
}

export function brewRoute(id: Destination): Destination | ArchiveBrew {
  return id === 'cv' || id === 'experience' ? `brew/${id}` : id
}

function read(): Route {
  const hash = location.hash.slice(1)
  if (hash === hstack.id || hash === relicRoute(hstack.id)) return relicRoute(hstack.id)
  if (hash==='grimoire' || [...destinationIds,...pages,hstack.id].some(id=>hash==='grimoire/'+id)) return hash as BookRoute
  if (['table','work','projects'].includes(hash)) return 'cauldron'
  if (['wayroot','watch-movn','watch-wayroot'].includes(hash)) return 'movn'
  if (hash === 'relic/movn') return 'house'
  if (['house','cauldron','brew/cv','brew/experience',...pages,...destinationIds,...destinationIds.map(id=>`relic/${id}`)].includes(hash)) return hash as Route
  return 'explore'
}

export function useJourney() {
  const route = ref<Route>(read())
  const bookPage=computed(()=>route.value.startsWith('grimoire') ? route.value.split('/')[1] || 'contents' : '')
  const selection = computed(() => bookPage.value ? -1 : destinationIds.findIndex(id => id === (route.value === 'house' ? 'movn' : route.value.split('/').pop())))
  const hstackScroll = computed(() => route.value === relicRoute(hstack.id))
  const sceneIntent = computed<SceneIntent>(() => bookPage.value ? 'book'
    : hstackScroll.value ? 'armillary'
    : selection.value >= 0 && (route.value === 'house' || route.value.startsWith('relic/')) ? 'relic'
    : route.value === 'cauldron' || route.value.startsWith('brew/') || projects.some(({id}) => id === route.value) ? 'brew'
    : 'room')
  const overlay = computed(() => route.value !== 'explore')
  const session = Math.random().toString(36)
  let closing = false
  function sync() {
    closing = false
    route.value = read()
  }
  function navigate(next: Route) {
    if (closing || next === route.value) return
    const toBrew = destinationIds.some(id => next === brewRoute(id))
    // Room inspections and the idle cauldron are both origins for a brew.
    // Replace only the active brew when someone switches ingredients.
    if (bookPage.value && !next.startsWith('grimoire')) {
      history.replaceState({...history.state,action:document.activeElement?.id},'')
      history.pushState({cavern:session},'', '#'+next)
    } else if ((sceneIntent.value === 'relic' || route.value === 'cauldron') && toBrew) {
      if (route.value==='cauldron') {
        const index=destinationIds.findIndex(id=>brewRoute(id)===next)
        history.replaceState({...history.state,returnBottle:index},'')
      }
      history.pushState({ cavern: session }, '', '#' + next)
    }
    else if (overlay.value) history.replaceState(bookPage.value ? {...history.state,action:null} : history.state, '', '#' + next)
    else history.pushState({ cavern: session }, '', '#' + next)
    sync()
  }
  function dismiss() {
    if (!overlay.value || closing) return
    if (history.state?.cavern === session) {
      closing = true
      history.back()
    } else {
      history.replaceState(null, '', '#explore')
      sync()
    }
  }
  window.addEventListener('hashchange', sync)
  window.addEventListener('popstate', sync)
  onBeforeUnmount(() => {
    window.removeEventListener('hashchange', sync)
    window.removeEventListener('popstate', sync)
  })
  return { route, bookPage, hstackScroll, selection, sceneIntent, overlay, navigate, dismiss }
}
