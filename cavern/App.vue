<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { startLoad, type CavernLoad } from './model'
import { HERO } from '../src/data/content'
import { asset, destinationIds, destinationNames, hstack, ingredients, projects, relicNames, studies, views } from './content'
import { brewRoute, relicRoute, type Route, useJourney } from './journey'
import { createSoundscape } from './sound'
import Grimoire from './grimoire/Reader.vue'
import WritingSheet from './WritingSheet.vue'
import ScrollCord from './ScrollCord.vue'
import Ingredients from './Ingredients.vue'
import Dossier from './Dossier.vue'
import './portfolio.css'
import './controls.css'
import { lightweight, modeHref, paused, reduced, switchMode, systemReduced } from './mode'

const props = defineProps<{ initialLoad: CavernLoad }>()
const { route, bookPage, hstackScroll, selection, sceneIntent, overlay, navigate, dismiss } = useJourney()
const project = computed(() => selection.value < 0 ? undefined : projects[selection.value])
const dossierLink = computed(() => hstackScroll.value ? hstack.href : studies[selection.value]?.href)
const ingredient = computed(() => ingredients[selection.value])
const idle = computed(() => route.value === 'cauldron')
const viewing = computed(() => sceneIntent.value === 'brew')
const inspecting = computed(() => sceneIntent.value === 'relic' || hstackScroll.value)
const filmProject = computed(() => viewing.value ? project.value : undefined)
const prepared = computed(() => viewing.value && selection.value >= 0)
const boring=computed(()=>modeHref('boring',route.value==='explore'?'':route.value))
let leavingForBoring = false
function changeMode(e:MouseEvent){
  if(e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.button)return
  e.preventDefault()
  leavingForBoring = true
  void switchMode('boring',e.currentTarget as HTMLElement)
}
const turned=ref(false), travelled=ref(false)
const homes=[1,0,4,2,2,1,3,1,1]
let restoring=false
function focusObject(id:string,place:number){
  if(restoring || !ready.value || !document.activeElement?.matches(':focus-visible'))return
  if(stop.value!==place || bearing.value || pitch.value)setStop(place)
  runtime?.highlight(id)
}
function interrupt(e:Event){
  if (e instanceof PointerEvent && e.type === 'pointerdown') {
    const outside = settings.value && e.target instanceof Element && !e.target.closest('.lamp,.plate')
    if (outside) {
      closeSettings()
      if (sceneHost.value?.contains(e.target)) {
        suppressClick = true
        e.preventDefault()
        e.stopPropagation()
      }
    }
  }
  if(canTravel.value)runtime?.highlight()
}
const captionTrack = ref<HTMLTrackElement>()
const captions = ref(false)
const cueText = ref('')
const captionFailed = ref(false)
const posterFailed = ref(false)
const bookReady=ref(false)
const stop = ref(bookPage.value ? 5 : viewing.value ? views.indexOf('Workshop') : 0)
const sceneState = ref<'loading'|'failed'|'ready'>('loading')
const ready = computed(() => sceneState.value==='ready')
const hasFox = ref(false)
const foxActive = ref(false)
const foxStatus = ref('')
const foxVisitKey = 'ink-cavern:fox-visit'
function wakeFox() {
  if (ready.value && canTravel.value && !settings.value && !foxActive.value)
    runtime?.wakeFox()
  // Keys clear the label because they usually open something. The fox stays in view.
  if (document.activeElement?.matches('#fox:focus-visible')) runtime?.highlight('fox')
}
const quiet = ref(true)
const soundFailed = ref(false)
const sceneHost = ref<HTMLElement>()
const dialog = ref<HTMLDialogElement>()
const reader = ref<HTMLElement>()
const skipControl = ref<HTMLButtonElement>()
const player = ref<HTMLVideoElement>()
const settings=ref(false)
const lamp=ref<HTMLButtonElement>()
function leaveSettings(event:FocusEvent){
  const next=event.relatedTarget
  if(!(next instanceof Element) || !next.closest('.lamp,.plate'))settings.value=false
}
function closeSettings(){
  settings.value=false
  lamp.value?.focus({preventScroll:true})
}
const writing = ref(false)
const lifting = ref(false)
const pouring = ref(false)
const playing = ref(false)
const activeFilm = ref(false)
const problem = ref('')
const position = ref(0)
const duration = ref(0)
const bearing = ref(0)
const pitch = ref(0)
const roaming = ref(false)
const resume = ref<HTMLButtonElement>()
const canTravel = computed(() => !overlay.value || roaming.value)
function explore() {
  if (!ready.value || roaming.value || !overlay.value) return
  roaming.value = true
  finishPour()
  skip()
  hover(-1)
  applyScene()
  nextTick(() => resume.value?.focus({preventScroll:true}))
}
async function returnToScroll() {
  roaming.value = false
  await nextTick()
  applyScene()
  reader.value?.focus({preventScroll:true})
}
watch(ready, available => {
  if (!available) finishPour()
  if (!available && inspecting.value) skip()
  if (!available && roaming.value) void returnToScroll()
})
const profileOnly = computed(() => overlay.value && !viewing.value && !inspecting.value && !bookPage.value)
const title = computed(() => bookPage.value ? "Grimoire" : (hstackScroll.value ? hstack.name : destinationNames[selection.value]) ?? (idle.value ? 'Cauldron' : route.value==='contact' ? 'Get in touch' : 'Hallelujah Abdissa'))
let runtime: import('./scene').CavernScene | undefined
let sceneModuleReady = false
let generation = 0
let loadAbort: AbortController | undefined
let sound: ReturnType<typeof createSoundscape> | undefined
let inView = true
let visibilityObserver: IntersectionObserver | undefined
let returnId = viewing.value ? 'cauldron' : ''
let liftTimer = 0
let mediaVersion = 0
let frameId = 0
let wheelAt = -Infinity
let wheelTotal = 0
let drag: { id:number; x:number; y:number; start:number; tilt:number; axis?:'travel'|'turn' } | undefined
let suppressClick = false
let rotation = { yaw:0, pitch:0 }
let inspectionDrag: { id:number; x:number; y:number } | undefined

function rotate(yaw:number, pitch:number) {
  rotation.yaw = (rotation.yaw + yaw) % (Math.PI * 2)
  rotation.pitch = Math.max(-1.25,Math.min(1.25,rotation.pitch+pitch))
  runtime?.rotateRelic(rotation.yaw,rotation.pitch)
}
function beginInspection(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button')) return
  event.stopPropagation()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  inspectionDrag={id:event.pointerId,x:event.clientX,y:event.clientY}
}
function moveInspection(event: PointerEvent) {
  if (inspectionDrag?.id !== event.pointerId) return
  rotate((event.clientX-inspectionDrag.x)*.013,(event.clientY-inspectionDrag.y)*.013)
  inspectionDrag.x=event.clientX
  inspectionDrag.y=event.clientY
}
function inspectKeys(event: KeyboardEvent) {
  const steps: Record<string,[number,number]> = {ArrowLeft:[-.36,0],ArrowRight:[.36,0],ArrowUp:[0,-.28],ArrowDown:[0,.28]}
  const step=steps[event.key]
  if (!step) return
  event.preventDefault()
  rotate(...step)
}

function syncSound() {
  if (!sound) return
  void sound.setAudible(!quiet.value && !document.hidden && inView).catch(() => {
    quiet.value = true
    soundFailed.value = true
    void sound?.close()
    sound = undefined
  })
}
function toggleSound() {
  try {
    sound ??= createSoundscape()
    soundFailed.value = false
    quiet.value = !quiet.value
    syncSound()
  } catch {
    quiet.value = true
    soundFailed.value = true
  }
}

function open(next:Route, from?:string) {
  if(!overlay.value){
    returnId=from || (document.activeElement as HTMLElement)?.id || 'stop-'+stop.value
    history.replaceState({...history.state,returnId,stop:stop.value,bearing:bearing.value,pitch:pitch.value},'')
  }
  settings.value=false
  navigate(next)
  sound?.cue('bell')
}
function choose(i:number) {
  if (viewing.value && selection.value===i) return
  open(brewRoute(destinationIds[i]),'bottle-'+i)
}
function watchSelected() {
  const id=destinationIds[selection.value]
  if (id) open(brewRoute(id))
}
function hover(i:number) { runtime?.hoverBottle(i) }
function setStop(i:number) {
  if (!canTravel.value) return
  if (i < 0 || i >= views.length) return
  if(stop.value!==i)travelled.value=true
  if (stop.value === i) face(0)
  pitch.value = bearing.value = 0
  drag = undefined
  stop.value = i
}
function face(degrees:number, tilt=0) {
  if (!canTravel.value || !ready.value) return
  pitch.value = Math.max(-17, Math.min(17, tilt))
  bearing.value = ((degrees % 360) + 360) % 360
  if(bearing.value || pitch.value)turned.value=true
  runtime?.face(bearing.value,pitch.value)
}
function wheel(e:WheelEvent) {
  if (bookPage.value || e.ctrlKey || settings.value || !ready.value) return
  if (e.target instanceof Element && e.target.closest('.parchment, .film-controls, .problem')) return
  e.preventDefault()
  if (!canTravel.value) {
    explore()
    wheelTotal = 0
    wheelAt = performance.now()
    return
  }
  if (Math.abs(e.deltaX)>Math.abs(e.deltaY)) {
    face(bearing.value + e.deltaX * (e.deltaMode ? 5 : .16), pitch.value)
    return
  }
  if (performance.now()-wheelAt<760) return
  wheelTotal += (e.deltaMode ? 36 : 1) * e.deltaY
  if (Math.abs(wheelTotal)<28) return
  setStop(stop.value+Math.sign(wheelTotal))
  wheelTotal=0
  wheelAt=performance.now()
}
function beginDrag(e:PointerEvent) {
  drag = undefined
  suppressClick = false
  if (bookPage.value || !ready.value || !e.isPrimary || e.button !== 0) return
  if (!(e.target instanceof Element) || !e.target.closest('.scene-host, dialog')) return
  if (e.target.closest('.parchment, .film-controls, .problem, .roam-tools, video')) return
  e.target.setPointerCapture(e.pointerId)
  drag = { id:e.pointerId, x:e.clientX, y:e.clientY, start:bearing.value, tilt:pitch.value }
}
function moveDrag(e:PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const dx=drag.x-e.clientX, dy=drag.y-e.clientY
  if (!drag.axis && Math.hypot(dx,dy)>9) {
    drag.axis = e.pointerType==='mouse' || Math.abs(dx)>Math.abs(dy) ? 'turn' : 'travel'
    if (overlay.value) {
      dialog.value?.setPointerCapture(e.pointerId)
      explore()
    }
    suppressClick = true
  }
  if (drag.axis==='turn') face(drag.start + dx * 180 / Math.min(innerWidth,1100), drag.tilt - dy*65/innerHeight)
}
function endDrag(e:PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  moveDrag(e)
  const dy=drag.y-e.clientY
  if (drag.axis==='travel' && Math.abs(dy)>38) setStop(stop.value+Math.sign(dy))
  drag=undefined
}
function guardClick(e:MouseEvent) {
  if (suppressClick && e.detail) {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  suppressClick = false
}
function backdrop(event:MouseEvent) {
  if (roaming.value) runtime?.pick(event)
  else dismiss()
}
function exitFilmFullscreen() {
  if (!player.value || document.fullscreenElement !== player.value) return false
  void document.exitFullscreen().catch(() => {
    problem.value='Use the video controls to leave fullscreen.'
  })
  return true
}
function cancelDialog() {
  if (exitFilmFullscreen()) return
  if (roaming.value) void returnToScroll()
  else dismiss()
}
function shortcuts(e:KeyboardEvent) {
  if (e.key==='Escape' && exitFilmFullscreen()) {
    e.preventDefault()
    return
  }
  if (e.key==='Escape' && settings.value){closeSettings();return}
  if (!canTravel.value || settings.value || e.metaKey || e.altKey || e.ctrlKey) return
  if (['ArrowLeft','ArrowRight','Home'].includes(e.key)) {
    e.preventDefault()
    if (e.key==='Home') face(0)
    else face(bearing.value + (e.key==='ArrowRight' ? 15 : -15), pitch.value)
  } else if (['ArrowDown','ArrowUp'].includes(e.key)) {
    e.preventDefault()
    setStop(stop.value+(e.key==='ArrowDown'?1:-1))
  }
}

function skipWriting() {
  skip()
  reader.value?.focus({preventScroll:true})
}
function skip() {
  clearTimeout(liftTimer)
  if (document.activeElement === skipControl.value) reader.value?.focus({preventScroll:true})
  lifting.value = writing.value = false
}
function beginWriting() {
  skip()
  if (bookPage.value || !overlay.value || route.value === 'cauldron' || paused.value || !ready.value) return
  const delay = inspecting.value ? 650 : 0
  lifting.value = delay>0
  const start = () => {
    lifting.value = false
    writing.value = true
    sound?.cue('nib')
  }
  if (delay) liftTimer = window.setTimeout(start,delay)
  else start()
}
function trap(e:KeyboardEvent) {
  const items = [...(dialog.value?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input') || [])]
    .filter(el => !el.closest('[inert]') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
  const index = items.indexOf(document.activeElement as HTMLElement)
  if (e.shiftKey && index<=0) { e.preventDefault(); items[items.length-1]?.focus() }
  else if (!e.shiftKey && index===items.length-1) { e.preventDefault(); items[0]?.focus() }
}
let waitTimer = 0
const buffering = ref(false)
function clearWait() {
  clearTimeout(waitTimer)
  buffering.value = false
}
function waitForFilm() {
  clearWait()
  if (!filmProject.value) return
  waitTimer = window.setTimeout(() => {
    if (player.value && player.value.readyState < 3 && !problem.value) buffering.value=true
  }, 1800)
}
function resetVideo() {
  clearWait()
  mediaVersion++
  runtime?.setFilm(null)
  const v=player.value
  if (v) {
    if (frameId) v.cancelVideoFrameCallback?.(frameId)
    v.pause()
    v.removeAttribute('src')
    v.load()
  }
  activeFilm.value=false
  playing.value=false
  problem.value=''
  cueText.value=''
  captionFailed.value=false
  posterFailed.value=false
  duration.value=position.value=0
}
async function play() {
  const v=player.value
  if (!v) return
  const version=mediaVersion
  try {
    await v.play()
    if (version===mediaVersion) problem.value=''
  } catch (error) {
    if (version!==mediaVersion || (error as DOMException).name==='AbortError') return
    problem.value=v.error?'Film unavailable. The project notes are still here.':'Press Play to start the film.'
  }
}
function updateCues() {
  const track=captionTrack.value?.track
  if (!captions.value || !track?.activeCues) { cueText.value=''; return }
  cueText.value=Array.from(track.activeCues).map(cue=>(cue as VTTCue).text).join('\n')
}
function syncNativeControls() {
  const video = player.value
  if (video) video.controls = document.fullscreenElement === video
  const track=captionTrack.value?.track
  if (track) track.mode=captions.value ? (video?.controls ? 'showing' : 'hidden') : 'disabled'
  updateCues()
}
function toggleCaptions() { captions.value=!captions.value; syncNativeControls() }
async function expandFilm() {
  const video = player.value as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | undefined
  if (!video) return
  try {
    if (video.requestFullscreen) await video.requestFullscreen()
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen()
    else throw new Error()
  } catch {
    problem.value='Fullscreen is unavailable in this browser.'
  }
}
function filmReady() {
  const v=player.value
  if (!v || !filmProject.value || v.readyState<2 || activeFilm.value || pouring.value) return
  clearWait()
  activeFilm.value=true
  duration.value=v.duration
  runtime?.setFilm(v)
  const version=mediaVersion
  const repaint = () => {
    if (mediaVersion!==version) return
    runtime?.repaint()
    if (v.requestVideoFrameCallback) frameId=v.requestVideoFrameCallback(repaint)
  }
  repaint()
}
function startFilm() {
  resetVideo()
  const v=player.value
  const selected = filmProject.value
  if (!selected || !v) return
  v.muted=true
  v.src=asset('films/'+selected.id+'.mp4')
  v.load()
  waitForFilm()
  nextTick(syncNativeControls)
  if (!paused.value && !pouring.value) void play()
}
function finishPour() {
  if (!pouring.value) return
  pouring.value = false
  filmReady()
  if (!paused.value && !document.hidden && inView && !problem.value) void play()
  if (roaming.value) return
  const restore = reader.value?.contains(document.activeElement)
  beginWriting()
  if (restore) nextTick(() => reader.value?.focus({preventScroll:true}))
}
function applyScene(onImpact?: () => void) {
  runtime?.setView(roaming.value ? 'room' : sceneIntent.value,paused.value,lightweight.value,stop.value,selection.value,prepared.value,onImpact)
}
watch(route, async (next, previous) => {
  if(bookPage.value && previous.startsWith('grimoire'))return
  bookReady.value=false
  roaming.value = false
  drag = undefined
  inspectionDrag=undefined
  rotation={yaw:0,pitch:0}
  const focused = document.activeElement as HTMLElement
  const keep = focused?.id.startsWith('bottle-') && previous!=='explore' && viewing.value && next!=='cauldron'
  skip()
  // A direct link or a selection without live 3D must never wait on a frame.
  pouring.value = prepared.value && ready.value && !paused.value
  const hadPlayer = !!player.value
  if (hadPlayer) startFilm()
  await nextTick()
  if (route.value !== next) return
  if (!hadPlayer && filmProject.value) startFilm()
  if (overlay.value) {
    if (!dialog.value?.open) dialog.value?.showModal()
    if (dialog.value) dialog.value.scrollTop = 0
    if (!keep) reader.value?.focus({preventScroll:true})
    if (next==='cauldron' && typeof history.state?.returnBottle==='number') {
      document.getElementById(`bottle-${history.state.returnBottle}`)?.focus({preventScroll:true})
    }
    reader.value?.scrollTo(0,0)
    // Measure the ink only after showModal gives the manuscript its real width.
    if (!pouring.value) beginWriting()
  } else {
    dialog.value?.close()
    const state=history.state
    if(typeof state?.stop==='number'){
      stop.value=state.stop
      bearing.value=state.bearing
      pitch.value=state.pitch
      runtime?.face(bearing.value,pitch.value)
    }
    const target=document.getElementById(state?.returnId || returnId)
    const fallback=document.getElementById('stop-'+stop.value) || document.getElementById('fallback-book')
    restoring=true
    ;(target?.getClientRects().length ? target : fallback)?.focus({preventScroll:true})
    restoring=false
  }
  document.title = overlay.value ? `${title.value} · The Ink Cavern` : 'The Ink Cavern · Hallelujah Abdissa'
  hover(-1)
  applyScene(pouring.value ? finishPour : undefined)
}, {flush:'pre'})
watch([paused,lightweight,stop], async () => {
  if (paused.value) { finishPour(); skip(); player.value?.pause() }
  await nextTick()
  applyScene()
})
function retryScene() {
  // A document reuses a pending or failed import for the same module URL.
  // Only a user-requested module retry needs a fresh document and module map.
  if (!sceneModuleReady) location.reload()
  else void loadScene()
}

async function loadScene(load = startLoad()) {
  const host = sceneHost.value
  if (!host) return load.controller.abort()
  const current = ++generation
  loadAbort?.abort()
  const { controller } = load
  loadAbort = controller
  function expireLoad() {
    if (current !== generation) return
    generation++
    controller.abort()
    sceneState.value = 'failed'
  }
  let timeout = window.setTimeout(expireLoad, 15000)
  controller.signal.addEventListener('abort', () => window.clearTimeout(timeout), { once: true })
  runtime?.dispose()
  runtime = undefined
  hasFox.value = foxActive.value = false
  foxStatus.value = ''
  sceneState.value = 'loading'
  try {
    const { createCavernScene } = await load.scene
    if (current !== generation) return
    sceneModuleReady = true
    // Expire stalled connections, allowing slow transfers to finish.
    function noteProgress() {
      if (current !== generation) return
      window.clearTimeout(timeout)
      timeout = window.setTimeout(expireLoad, 90000)
    }
    load.transfer.noteProgress = noteProgress
    noteProgress()
    const result = await createCavernScene(host, load, target => {
      if (!canTravel.value) return
      if (target === 'fox') return wakeFox()
      const next = typeof target === 'object' ? ('ingredient' in target ? brewRoute(destinationIds[target.ingredient]) : relicRoute(destinationIds[target.relic]))
        : target === 'armillary' ? relicRoute(hstack.id)
        : target === 'cauldron' && roaming.value && viewing.value ? route.value : target
      if (roaming.value && next === route.value) void returnToScroll()
      else open(next,typeof target==='string'?target:'relic' in target?'entry-'+target.relic:'flask-'+target.ingredient)
    }, () => {
      if (current !== generation) return
      controller.abort()
      sceneState.value = 'failed'
      runtime?.dispose()
      runtime = undefined
    }, noteProgress, () => profileOnly.value && !roaming.value, cue => sound?.cue(cue),
    settled => {bookReady.value=settled}, visit => {
      if (current !== generation) return
      foxActive.value = !!visit
      foxStatus.value = visit ? (visit.short ? 'The fox is awake' : 'The fox is taking a walk') : ''
    })
    if (current !== generation || sceneState.value !== 'loading') {
      result.dispose()
      return
    }

    runtime = result
    hasFox.value = result.hasFox
    try {
      const saved = sessionStorage.getItem(foxVisitKey)
      if (saved) {
        sessionStorage.removeItem(foxVisitKey)
        const visit = JSON.parse(saved)
        // With motion off, a saved walk ends asleep instead of resuming.
        if (visit.short || !paused.value) result.restoreFox(visit)
      }
    } catch {
      // Storage is optional. The room remains usable when it is disabled.
    }
    runtime.face(bearing.value,pitch.value)
    sceneState.value = 'ready'
    await nextTick()
    applyScene()
    if (player.value && player.value.readyState>=2) runtime?.setFilm(player.value)
  } catch (error) {
    controller.abort()
    if(import.meta.env.DEV && current === generation)console.warn(error)
    if (current === generation) sceneState.value = 'failed'
  } finally {
    window.clearTimeout(timeout)
  }
}


// A mode switch navigates the document. Vue need not unmount on pagehide,
// and Back can restore the same document from the browser cache.
function suspendLoad() {
  if (leavingForBoring) {
    const visit = runtime?.foxVisit()
    if (visit) {
      try { sessionStorage.setItem(foxVisitKey, JSON.stringify(visit)) }
      catch { /* Back can still resume a cached document. */ }
    }
  }
  if (sceneState.value !== 'loading') return
  generation++
  loadAbort?.abort()
}
function resumeLoad(event: PageTransitionEvent) {
  if (event.persisted && leavingForBoring) {
    leavingForBoring = false
    try { sessionStorage.removeItem(foxVisitKey) } catch { /* Storage is optional. */ }
  }
  if (event.persisted && sceneState.value === 'loading' && loadAbort?.signal.aborted) void loadScene()
}

function visibility() {
  syncSound()
  if (document.hidden) player.value?.pause()
}
onMounted(() => {
  if (overlay.value) document.title = `${title.value} · The Ink Cavern`
  visibilityObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    syncSound()
    if (!inView) player.value?.pause()
  })
  if (sceneHost.value) visibilityObserver.observe(sceneHost.value)
  document.addEventListener('visibilitychange',visibility)
  for(const t of ['pointerdown','keydown','wheel'])window.addEventListener(t,interrupt,true)
  window.addEventListener('keydown',shortcuts)
  if (overlay.value) {
    dialog.value?.showModal()
    reader.value?.focus()
    beginWriting()
    startFilm()
  }
  window.addEventListener('pagehide', suspendLoad)
  window.addEventListener('pageshow', resumeLoad)
  void loadScene(props.initialLoad)
})
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', suspendLoad)
  window.removeEventListener('pageshow', resumeLoad)
  skip()
  resetVideo()
  visibilityObserver?.disconnect()
  document.removeEventListener('visibilitychange',visibility)
  for(const t of ['pointerdown','keydown','wheel'])window.removeEventListener(t,interrupt,true)
  window.removeEventListener('keydown',shortcuts)
  generation++
  loadAbort?.abort()
  runtime?.dispose()
  void sound?.close()
})
</script>

<template>
  <main :class="{ 'is-open':overlay }" @wheel="wheel"
    @pointerdown="beginDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="drag=undefined" @click.capture="guardClick">
    <div ref="sceneHost" class="scene-host" :data-scene-state="sceneState" aria-hidden="true"></div>
    <div class="shade"></div>
    <header class="masthead">
      <div class="identity">
        <svg viewBox="0 0 48 56" width="40" height="48" aria-hidden="true" fill="none" stroke="currentColor">
          <path d="M24 1 45 28 24 55 3 28Z M24 9 38 28 24 47 10 28Z M24 1V55 M3 28H45"/>
          <circle cx="24" cy="28" r="10"/><path d="m24 11 3 14 8 3-8 3-3 14-3-14-8-3 8-3Z" fill="currentColor"/>
        </svg>
        <div><h1>{{ HERO.name }}</h1><p>{{ HERO.role }}</p></div>
      </div>
      <aside class="tools" :class="{still:paused,dim:lightweight}" @focusout="leaveSettings">
        <a class="boring" :href="boring" @click="changeMode"><span>Boring mode</span></a>
        <button ref="lamp" class="lamp" aria-label="Settings" aria-controls="switches" :aria-expanded="settings" @click="settings=!settings">
          <svg viewBox="0 0 90 146" fill="none" stroke="#180e09" stroke-linejoin="round" aria-hidden="true">
<defs>
<linearGradient id="metal"><stop stop-color="#120e0c"/><stop offset=".12" stop-color="#654431"/><stop offset=".19" stop-color="#b78548"/><stop offset=".27" stop-color="#352219"/><stop offset=".44" stop-color="#553626"/><stop offset=".73" stop-color="#281711"/><stop offset=".88" stop-color="#543121"/><stop offset=".96" stop-color="#a96c33"/><stop offset="1" stop-color="#27150e"/></linearGradient>
<radialGradient id="glass" cy=".67"><stop stop-color="#fffee5"/><stop offset=".28" stop-color="#ffda78"/><stop offset=".64" stop-color="#ff9330"/><stop offset="1" stop-color="#713715"/></radialGradient>
<radialGradient id="shine"><stop stop-color="#ffb52c" stop-opacity=".9"/><stop offset="1" stop-color="#ff7311" stop-opacity="0"/></radialGradient>
</defs>
<g stroke-width="3" stroke="#986e43"><rect x="41" y="-7" width="8" height="19" rx="4"/><rect x="41" y="20" width="8" height="16" rx="4"/><path d="M45 8V24" stroke="#b89163"/><path d="M38 55C13 4 77 4 52 55" stroke="#644329"/><path d="M36 50Q19 14 46 18" stroke="#c79458" stroke-width="1"/></g>
<path d="M30 58L33 44H57L60 58 77 69V74H13V69Z" fill="url(#metal)"/>
<path d="M34 47H56M14 69H75M29 59H61" stroke="#dba661"/>
<path d="M36 50H54" stroke="#160e0a" stroke-width="6" stroke-dasharray="3 3"/>
<path d="M21 72Q18 93 25 117H65Q73 91 69 72Z" fill="url(#glass)" stroke="#fbc174" stroke-width="2"/>
<path d="M27 77Q24 96 29 103M60 77L63 89" stroke="#fff2ba" stroke-linecap="round" stroke-opacity=".7" stroke-width="2"/>
<path fill="url(#metal)" d="M37 107H53L56 113 66 115 72 122V127L51 130 45 138 39 130 18 127V122L24 115 34 113Z"/>
<path d="M22 118H67M18 123L42 125 72 123M35 112H55" stroke="#d29854"/>
<g class="flame" stroke="none"><ellipse cx="45" cy="94" rx="46" ry="51" fill="url(#shine)"/><path fill="#fff9be" d="M45 108C28 102 48 93 43 79Q60 104 45 108"/></g>
<path d="M20 74L26 117M70 74L64 117M34 74L36 115M56 74L54 115" stroke-width="4"/>
<path d="M22 74L28 114M68 74L63 114M36 75V113M54 75V113M20 74H70" stroke="#be7b34" stroke-width="1.4"/>
<path d="M20 82L55 110 69 82M20 85L36 110 70 82" stroke="#653112" stroke-width="1.6"/>
</svg>
        </button>
        <section v-if="settings" class="plate" id="switches" aria-label="Settings">
          <button role="switch" :aria-checked="!quiet" aria-label="Sound" @click="toggleSound">Sound</button>
          <p v-if="soundFailed" role="status">Sound is unavailable.</p>
          <button role="switch" :aria-checked="reduced || systemReduced" :disabled="systemReduced" aria-label="Reduce motion" @click="reduced=!reduced">Reduce motion</button>
          <button role="switch" :aria-checked="lightweight" aria-label="Lightweight graphics" @click="lightweight=!lightweight">Lightweight graphics</button>
        </section>
      </aside>
    </header>

    <template v-if="!overlay">
      <p v-if="sceneState==='loading'" class="scene-status" role="status">Opening the cavern…</p>
      <div v-if="sceneState==='failed'" class="scene-fallback">
        <p role="status">3D unavailable.</p>
        <div class="fallback-actions">
          <button @click="retryScene">Retry 3D</button>
          <button id="fallback-book" @click="open('grimoire','fallback-book')">Open grimoire</button>
          <a :href="boring" @click="changeMode">Boring mode</a>
        </div>
        <Ingredients :selected="-1" fallback @hover="hover" @choose="choose"/>
      </div>
      <section class="bearings" aria-label="Cave views" v-if="ready" aria-describedby="directions">
        <span id="directions" class="directions">Left and right turn. Up and down travel. Home recenters the view.</span>
        <button class="stop" :aria-label="'Face the front of the '+views[stop]" @click="face(0)">
          <span :style="{transform:'rotate('+(-bearing)+'deg)'}"><svg width="16" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1L15 12H5Z" fill="currentColor"/><path d="M10 23L15 12H5Z" fill="none" stroke="currentColor"/></svg></span>{{views[stop]}}
        </button>
        <div class="marks steps">
          <button v-for="(v,i) in views" :id="'stop-'+i" :key="v" :aria-label="'View '+v" :aria-current="stop===i?'step':undefined" @click="setStop(i)">
            <template v-if="i===5"><svg viewBox="0 0 32 24" width="28" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linejoin="round" aria-hidden="true"><path d="M16 6Q9 1 3 3V17Q10 16 16 21Q21 17 29 17V3Q22 1 16 6V21ZM1 5V20Q9 19 15 22H17Q23 19 31 20V5"/></svg></template>
          </button>
        </div>
        <p :class="{learnt:turned && travelled}">Drag to turn · Scroll or swipe to travel</p>
      </section>
      <div class="objects">
        <template v-for="(id,i) in destinationIds" :key="id">
          <button :id="i?'entry-'+i:'house'" :data-object="i?'relic'+i:'house'"
            @focus="focusObject(i?'relic'+i:'house',homes[i])" @blur="runtime?.highlight()"
            @click="open(relicRoute(id),i?'entry-'+i:'house')">{{relicNames[i]}} · {{destinationNames[i]}}</button>
          <!-- The fox sleeps beside the purse. Both are reached from the first view. -->
          <button v-if="i===1 && ready && hasFox" id="fox" data-object="fox" :aria-disabled="foxActive || undefined"
            @focus="focusObject('fox',0)" @blur="runtime?.highlight()" @click="wakeFox">Wake the fox</button>
        </template>
        <button id="armillary" data-object="armillary" @focus="focusObject('armillary',1)" @blur="runtime?.highlight()"
          @click="open(relicRoute(hstack.id),'armillary')">{{hstack.object}} · {{hstack.name}}</button>
        <button id="cauldron" data-object="cauldron" @focus="focusObject('cauldron',4)" @blur="runtime?.highlight()" @click="open('cauldron','cauldron')">Cauldron · Projects</button>
        <button id="grimoire" data-object="grimoire" @focus="focusObject('grimoire',5)" @blur="runtime?.highlight()" @click="open('grimoire','grimoire')">Grimoire · Contents</button>
        <span v-if="ready && hasFox" class="brew-status" role="status">
          {{ foxStatus }}
        </span>
        <button v-for="(item,i) in ingredients" :key="item.name" :id="'flask-'+i" :data-object="'ingredient'+i" @focus="focusObject('ingredient'+i,4)"
          @blur="runtime?.highlight()" @click="open(brewRoute(destinationIds[i]),'flask-'+i)">{{item.name}} · {{destinationNames[i]}}</button>
      </div>
    </template>
  </main>

  <dialog ref="dialog" @wheel="wheel" @pointerdown="beginDrag" @pointermove="moveDrag"
    @pointerup="endDrag" @pointercancel="drag=undefined" @click.capture="guardClick"
    :class="{book:!!bookPage,roaming, idle, pouring, brewing:viewing, stacked:inspecting, profile:profileOnly, offline:!ready}"
    :aria-label="bookPage ? 'Grimoire' : roaming ? views[stop] : idle || pouring ? title : undefined" :aria-labelledby="bookPage || roaming || idle || pouring ? undefined : 'scroll-title'" @cancel.prevent="cancelDialog" @click.self="backdrop" @keydown.tab="trap">
    <Grimoire v-if="bookPage" :page="bookPage" :settled="bookReady" :paused="paused" :failed="sceneState==='failed'"
      @navigate="navigate" @drag-page="active=>runtime?.dragPage(active)" @curl="state=>runtime?.turn(state)" @cue="sound?.cue('page')" @close="dismiss"><a :href="boring" @click="changeMode">Boring mode</a></Grimoire>
    <div v-if="roaming" class="roam-tools">
      <button ref="resume" @click="returnToScroll">{{ viewing ? 'Return to cauldron' : 'Return to scroll' }}</button>
      <a :href="boring" @click="changeMode">Boring mode</a>
      <button @click="dismiss">Close</button>
    </div>
    <span class="brew-status" role="status">{{ prepared && !roaming && !pouring ? title+' scroll ready' : '' }}</span>
    <div v-if="viewing" v-show="!roaming" class="alchemy">
      <div id="pool-frame">
        <img v-if="filmProject && ready && !activeFilm && !pouring && !posterFailed" class="film-poster" :src="asset(`films/${filmProject.id}.jpg`)" alt="" @error="posterFailed=true">
        <video v-if="filmProject" ref="player" muted playsinline loop preload="auto" :aria-label="filmProject.name+' project film'"
          :poster="asset(`films/${filmProject.id}.jpg`)"
          @fullscreenchange="syncNativeControls"
          @waiting="waitForFilm" @canplay="clearWait"
          @loadeddata="filmReady" @playing="clearWait();playing=true" @pause="playing=false"
          @timeupdate="position=player?.currentTime || 0; runtime?.repaint()" @seeked="runtime?.repaint()"
          @error="problem='Film unavailable. The project notes are still here.'">
          <track :key="filmProject.id" ref="captionTrack" kind="captions" srclang="en" label="English"
            :src="asset(`films/${filmProject.id}.vtt`)" @cuechange="updateCues" @load="updateCues" @error="captionFailed=true">
        </video>
        <p v-if="captions && cueText && !pouring" class="film-captions">{{cueText}}</p>
        <div v-if="buffering && !problem" class="problem" role="status">
          Waiting for the film. <button @click="startFilm">Retry film</button>
        </div>
        <div v-if="problem" class="problem" role="status">{{problem}} <button v-if="!activeFilm" @click="startFilm">Retry film</button></div>
      </div>
      <p v-if="captions && captionFailed" class="caption-problem" role="status">Captions unavailable. Project notes are on the scroll.</p>
      <div class="film-controls" v-if="filmProject && (activeFilm || !problem)">
        <button :aria-label="playing?'Pause film':'Play film'" @click="playing?player?.pause():play()"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
            <path :d="playing ? 'M3 2h3v12H3zm7 0h3v12h-3z' : 'M4 2l10 6-10 6z'"/>
          </svg></button>
        <input type="range" aria-label="Film position" min="0" :max="duration||1" step="0.05" :value="position" :disabled="!activeFilm"
          @input="player && (player.currentTime=Number(($event.target as HTMLInputElement).value))"/>
        <button @click="expandFilm" aria-label="View film fullscreen"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor"><path d="M6 2H2v4m8-4h4v4M2 10v4h4m8-4v4h-4"/></svg></button>
        <button @click="toggleCaptions" :aria-pressed="captions" :disabled="captionFailed" aria-label="English captions">Captions</button>
      </div>
      <Ingredients v-if="viewing" :selected="selection" :pouring="pouring" :fallback="!ready" @hover="hover" @choose="choose"/>
    </div>

    <section v-if="sceneIntent === 'relic' && ready && !roaming" class="inspection" aria-label="Relic rotation" @keydown="inspectKeys"
      @pointerdown="beginInspection" @pointermove="moveInspection" @lostpointercapture="inspectionDrag=undefined" @click.stop @wheel.stop>
      <span class="rotate-hint">Drag to turn it</span>
      <div class="rotation-tools">
        <button aria-label="Rotate left" @click="rotate(-.36,0)"><svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor"><path d="M2 3v5h5M2 8a6 6 0 0 1 12 2"/></svg></button>
        <button aria-label="Tilt up" @click="rotate(0,-.28)">↑</button>
        <button aria-label="Tilt down" @click="rotate(0,.28)">↓</button>
        <button aria-label="Rotate right" @click="rotate(.36,0)"><svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor"><path d="M14 3v5H9m5 0a6 6 0 0 0-12 2"/></svg></button>
      </div>
    </section>

    <div v-if="(idle || pouring) && !roaming" class="roam-tools" tabindex="-1" ref="reader">
      <button v-if="ready" @click="explore">Look around</button>
      <a :href="boring" @click="changeMode">Boring mode</a>
      <button @click="dismiss">Close</button>
    </div>
    <article v-else-if="overlay && !idle && !bookPage" v-show="!roaming" class="parchment" :class="{lifting, armillary:hstackScroll}">
      <div class="vellum" aria-hidden="true"></div>
      <div class="scroll-body" tabindex="-1" ref="reader" role="document" @scroll="(writing || lifting) && skip()" aria-labelledby="scroll-title">
        <div class="parchment-tools">
          <button v-if="writing || lifting" ref="skipControl" class="skip-writing" @click="skipWriting"><span>Skip writing</span></button>
          <a :href="boring" @click="changeMode">Boring mode</a>
          <button v-if="!quiet" @click="toggleSound(); reader?.focus()">Mute</button>
          <button v-if="sceneIntent === 'relic'" @click="watchSelected">{{project ? 'Watch in the cauldron' : 'Add to cauldron'}}</button>
          <button v-if="ready" class="explore-action" @click="explore">Look around</button>
        </div>
        <WritingSheet :key="route" :active="writing" :waiting="lifting" @finished="skip">
          <Dossier :route="route" :selection="selection" :inspecting="inspecting" :brewed="viewing"/>
          <p v-if="viewing && ingredient" class="lore">{{ingredient.lore}}</p>
        </WritingSheet>
        <div class="paper-actions">
          <a v-if="dossierLink" :href="dossierLink" target="_blank" rel="noopener">{{selection===0 ? 'Visit Movn' : 'Source code'}}</a>
          <button v-if="destinationIds[selection]==='cv'" @click="open('experience')">Work experience</button>
          <button v-if="route==='about'" @click="open('cv')">Curriculum vitae</button>
          <button v-if="route==='about'" @click="open('contact')">Services and contact</button>
          <a v-if="route==='contact' || route==='about'" href="https://github.com/Hale17OT">GitHub</a>
          <a v-if="route==='contact' || route==='about'" href="mailto:haleabdissa17@gmail.com">haleabdissa17@gmail.com</a>
        </div>
      </div>
      <ScrollCord v-if="!roaming" :key="route" :still="paused" @close="dismiss"/>
    </article>
  </dialog>
</template>

<style>
.scene-host canvas { cursor:grab }
.scene-host canvas:active { cursor:grabbing }
.directions { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%) }
.masthead button { -webkit-tap-highlight-color:transparent }
.masthead button:active { color:var(--gold) }
</style>
