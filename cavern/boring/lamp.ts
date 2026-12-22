import { twilight } from './dusk'
import { sign, papers } from './paper'
import { arc, clamp, ease, player } from './perform'

function lantern(link: HTMLElement, signal: AbortSignal, wake: () => void) {
  const flicker = link.querySelector<SVGElement>('.lamp-flicker')!
  const light = link.querySelector<SVGElement>('.light')!
  const depths = link.querySelector<SVGElement>('.depths')!
  const waterfall = link.querySelector<SVGElement>('.cascade')!
  const ripples = link.querySelector<SVGElement>('.ripples')!
  const flies = link.querySelector<SVGElement>('.flies')!
  let hover = false,
    focus = false,
    press = false
  function state() {
    return hover || focus || press
  }
  for (const event of [
    'pointerenter',
    'pointerleave',
    'focus',
    'blur',
    'pointerdown',
    'pointerup',
    'pointercancel',
  ]) {
    link.addEventListener(
      event,
      (e) => {
        if (event === 'pointerenter') hover = (e as PointerEvent).pointerType !== 'touch'
        if (event === 'pointerleave') hover = press = false
        if (event === 'focus') focus = link.matches(':focus-visible')
        if (event === 'blur') focus = false
        if (event.startsWith('pointer') && !event.match(/enter|leave/)) press = event === 'pointerdown'
        wake()
      },
      { signal },
    )
  }
  function point() {
    const r = light.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  function paint(time: number, fire: number, dusk: number, still: boolean) {
    const opacity = 0.54 + 0.56 * fire
    const peak = clamp(opacity + 0.142)
    const scale = 1 + fire * 1.23
    light.style.opacity = String(still ? clamp(opacity) : peak)
    light.style.transform = 'scale(' + scale + ')'
    // The wrapper modulates the same glow. Its relative opacity and scale
    // reproduce the original additive flicker, including saturated light.
    if (!still) {
      flicker.style.setProperty('--flicker-base', String(opacity / peak))
      flicker.style.setProperty('--flicker-alpha', String(1 / peak))
      flicker.style.setProperty('--flicker-scale', String(1 / scale))
    }
    depths.style.opacity = String(dusk)
    flies.style.opacity = String(dusk)
    if (dusk > 0) {
      waterfall.style.strokeDashoffset = String(still ? 0 : -(time / 100) % 8)
      ripples.setAttribute('transform', 'translate(' + (still ? 0 : Math.sin(time * 0.003) * 2.3) + ' 0)')
    }
    if (dusk > 0)
      Array.from(flies.children).forEach((fly, i) => {
        const f = still ? 0.57 : (time * 0.00035 + i * 0.37) % 1
        const x = (i % 2 ? 1 : -1) * (24 + i * 9) * f + 8 * Math.sin(12 * f + i)
        const y = -(36 + (i % 4) * 20) * f + 12 * Math.sin(6 * f + i)
        fly.setAttribute('transform', `translate(${x} ${y})`)
        fly.setAttribute('opacity', String(arc(f, 0, 1)))
      })
  }
  return { point, state, paint }
}

export function illuminate(read: () => void) {
  const controller = new AbortController()
  const { signal } = controller
  const get = (s: string) => document.querySelector<HTMLElement>(s)!
  const app = get('#app')
  const wet = get('.wet'),
    ember = get('.ember'),
    thread = get('.thread'),
    sky = get('.sky'),
    warmth = get('.warmth')
  const lamps = [...document.querySelectorAll<HTMLElement>('[data-lamp]')].map((el) =>
    lantern(el, signal, wake),
  )
  const trail = [...document.querySelectorAll<HTMLElement>('.spark-trail i')].map((el) => ({
    el,
    x: 0,
    y: 0,
  }))
  const tide = twilight(signal)
  let endingSource = false
  const page = papers(signal, wake)
  const write = sign()
  const actors = [...document.querySelectorAll<SVGSVGElement>('main .relic')].map((svg) => {
    const host = svg.closest<HTMLElement>('summary,figure')!
    const actor = { svg, host, ...player(svg), elapsed: -1, x: 0, y: 0, glow: 0, radius: 0 }
    function play() {
      if (still) return
      chosen = actor
      actor.elapsed = 0
      wake()
    }
    host.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType === 'mouse') play()
      },
      { signal },
    )
    function release() {
      if (chosen === actor && !host.matches(':focus-visible,:hover')) {
        chosen = undefined
        wake()
      }
    }
    host.addEventListener('pointerleave', release, { signal })
    host.addEventListener('blur', release, { signal })
    host.addEventListener('focus', play, { signal })
    if (host.matches('figure'))
      host.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            play()
          }
        },
        { signal },
      )
    host.addEventListener('click', play, { signal })
    return actor
  })
  let chosen: (typeof actors)[number] | undefined
  let raf = 0,
    last = 0,
    time = 0,
    dirty = true,
    still = false,
    arrival = 0,
    dusk = 0,
    near = 0
  let pointerX = -999,
    pointerY = -999,
    rail = 0,
    start = 0,
    position = 0,
    end = 0
  let active: (typeof actors)[number] | undefined
  let threadTop = 0,
    lastInk = 0,
    home = 0,
    drying = 0
  let frozen = false
  let origin = { x: 0, y: 0 }
  let destination = { x: 0, y: 0 }
  function syncFlicker() {
    app.toggleAttribute('data-lamp-motion', !still)
    app.toggleAttribute('data-lamp-paused', frozen || document.hidden)
  }
  function wake() {
    if (!raf && !document.hidden && !frozen) raf = requestAnimationFrame(frame)
  }
  function measure() {
    dirty = false
    read()
    origin = lamps[0].point()
    destination = lamps[1].point()
    for (const a of actors) {
      a.fit()
      const b = a.svg.getBoundingClientRect()
      a.radius = Math.min(98, b.height * 0.55 + 36)
      a.x = b.x + b.width / 2
      a.y = b.top + scrollY + b.height * 0.5
    }
    start = actors[0].y
    if (scrollY > 100 && !position) arrival = 1
    const box = thread.getBoundingClientRect()
    threadTop = box.top + scrollY
    rail = box.x + box.width / 2
    end = document.documentElement.scrollHeight - innerHeight
    if (!position) position = Math.max(start, scrollY + innerHeight * 0.36)
  }
  function frame(now: number) {
    raf = 0
    if (document.hidden) return
    const dt = last ? Math.min(50, now - last) : 16
    last = now
    const changed = dirty
    if (dirty) measure()
    time += dt
    const atHeader = origin.y > -55 && origin.y < innerHeight + 55
    const atEnding = destination.y < innerHeight + Math.min(innerWidth * 0.21, 248)
    const here = atHeader && lamps[0].state()
    const there = atEnding && lamps[1].state()
    const hot = here || there
    const switched = hot && there !== endingSource
    if (hot) endingSource = there
    const source = endingSource ? destination : origin
    const range = Math.hypot(
      Math.max(source.x, innerWidth - source.x),
      Math.max(source.y, innerHeight - source.y),
    )
    const approach = clamp(1 - Math.hypot(origin.x - pointerX, origin.y - pointerY) / 280)
    near += (approach - near) * (1 - Math.exp(-dt / 100))
    if (Math.abs(approach - near) < 0.001) near = approach
    const oldDusk = dusk
    const oldArrival = arrival
    dusk = still ? 0 : clamp(dusk + ((hot ? 1 : -1) * dt) / 800)
    const light = ease(dusk)
    arrival = still ? 1 : clamp(arrival + dt / 1820)
    if (changed || switched || oldArrival !== arrival || oldDusk !== dusk || still) {
      tide(dusk, source)
      sky.style.opacity = String(light)
      const angle = endingSource
        ? -90
        : source.x > innerWidth / 2
          ? 137
          : source.y > innerHeight / 2
            ? -30
            : 66
      const reach = endingSource ? 1.38 : 1
      const scale = reach * (0.32 + 0.68 * light + 0.45 * arc(arrival, 0, 0.84))
      warmth.style.transform = `translate3d(${source.x}px,${source.y}px,0) rotate(${angle}deg) scale(${scale})`
      warmth.style.opacity = String(still ? 0.32 : 0.17 + 0.83 * light + 0.74 * arc(arrival, 0, 0.85))
    }
    write(ease(arrival, 0.06, 0.99))
    const fire = still
      ? 0.9
      : 0.12 +
        near * 0.5 +
        (endingSource ? 0 : light) +
        0.8 * arc(arrival, 0, 0.46) -
        0.46 * (1 - ease(arrival, 0, 0.14))
    const headerDepth = endingSource ? 0 : light
    if (still || atHeader) lamps[0].paint(time, fire, still ? 1 : headerDepth, still)
    const travel = ease(arrival, 0.22, 0.93)
    const returnToLamp = chosen ? 0 : 1 - ease(end - scrollY, 0, Math.min(450, innerHeight * 0.57))
    home += (returnToLamp - home) * (1 - Math.exp(-dt / 155))
    if (Math.abs(home - returnToLamp) < 0.001) home = returnToLamp
    const endingDepth = Math.max(home, endingSource ? light : 0)
    if (atEnding || still) {
      const close = clamp(1 - Math.hypot(destination.x - pointerX, destination.y - pointerY) / 390)
      lamps[1].paint(
        time,
        still ? 1 : 0.18 + home + 0.4 * close + (endingSource ? light : 0),
        still ? 1 : endingDepth,
        still,
      )
    }
    const reading = Math.min(innerHeight * 0.36, start)
    // A chapter reached by its hash may start well above the reading line.
    const chapter = actors.find(
      (a) => a.host.matches('figure') && a.y - scrollY > 65 && a.y - scrollY <= reading + 30,
    )
    const goal = chosen?.y ?? chapter?.y ?? Math.max(start, scrollY + reading + home * innerHeight * 0.35)
    position += (goal - position) * (1 - Math.exp(-dt / 115))
    if (Math.abs(position - goal) < 0.3) position = goal
    const lean =
      clamp(1 - Math.abs(pointerY - position + scrollY) / 200) *
      Math.tanh((pointerX - rail) / 120) *
      Math.min(6, rail / 3)
    const across = origin.x > rail ? ease(travel, 0, 0.4) : ease(travel, 0, 0.55)
    const x =
      origin.x +
      (rail - origin.x) * across +
      Math.sin(Math.PI * travel) * Math.min(6, rail * 0.2) +
      lean * travel * (1 - home) +
      (destination.x - rail) * home
    const lag = Math.max(-innerHeight * 0.18, Math.min(innerHeight * 0.18, position - goal))
    const y =
      origin.y +
      (goal + lag - scrollY - origin.y) * ease(travel, origin.x > rail ? 0.41 : 0.33, 1) +
      (origin.x > rail ? 35 : 5) * arc(travel, 0, 0.37) +
      (destination.y - goal - lag + scrollY) * home +
      90 * Math.sin(Math.PI * home)
    const ink = Math.max(0, goal + lag - threadTop) * travel
    let trailMoving = false
    if (!still) {
      let prev = { x, y }
      for (const [i, star] of trail.entries()) {
        if (!star.x || travel === 0) {
          star.x = x
          star.y = y
        }
        const follow = 1 - Math.exp(-dt / 37)
        star.x += (prev.x - star.x) * follow
        star.y += (prev.y - star.y) * follow
        const distance = Math.hypot(star.x - x, star.y - y)
        const amount = distance < 0.25 ? 0 : clamp(distance / 34) * (1 - i * 0.117)
        trailMoving ||= amount > 0 && home < 1
        if (amount > 0.01)
          star.el.style.transform = `translate3d(${star.x + Math.sin(i * 3 + time * 0.006) * 6}px,${star.y + Math.cos(i * 5 + time * 0.006) * 6}px,0) scale(${amount})`
        star.el.style.opacity = String(amount * (1 - home))
        prev = star
      }
      ember.style.transform = `translate3d(${x}px,${y}px,0)`
      ember.style.opacity = String(ease(arrival, 0.22, 0.32) - ease(home, 0.88, 1))
      if (lastInk !== ink || changed) thread.style.clipPath = `inset(0 0 max(0px, 100% - ${ink}px) 0)`
      if (ink !== lastInk) {
        drying = 1
        wet.style.clipPath = `inset(${Math.max(0, ink - 78)}px 0 max(0px,100% - ${ink}px) 0)`
      }
      if (drying > 0) {
        drying = clamp(drying - dt / 820)
        wet.style.opacity = String(drying)
      }
      lastInk = ink
    } else {
      trail.forEach(({ el }) => (el.style.opacity = '0'))
      ember.style.opacity = '0'
      thread.style.clipPath = 'none'
      wet.style.opacity = '0'
    }
    const next = actors.find(
      (a) =>
        Math.abs(position - a.y) < a.radius &&
        travel > 0.88 &&
        Math.abs(a.y - scrollY - innerHeight / 2) < innerHeight / 2 + a.radius,
    )
    if (next !== active) {
      active = next
      if (active && active.elapsed < 0) active.elapsed = 0
    }
    let playing = drying > 0 || arrival < 1 || dusk !== oldDusk || position !== goal || home !== returnToLamp
    for (const actor of actors) {
      const visible = actor.y - scrollY > -actor.radius && actor.y - scrollY < innerHeight + actor.radius
      if (!visible && !still) {
        // Retain a finished drawing and restart on its next trip through the light.
        if (actor.elapsed >= 0) {
          if (actor.elapsed < actor.duration) actor.paint(1)
          actor.elapsed = -1
        }
        continue
      }
      const distance = Math.hypot(actor.x - source.x, actor.y - scrollY - source.y) / range
      const wave = ease(dusk, distance * 0.79, distance * 0.79 + 0.2)
      const target = still || actor === active ? 1 : wave * (1.04 - distance * 0.85)
      if (actor.elapsed >= 0 && !actor.host.classList.contains('awake')) actor.host.classList.add('awake')
      if (actor.glow !== target || changed) {
        actor.glow = still ? 1 : actor.glow + (target - actor.glow) * (1 - Math.exp(-dt / 130))
        if (Math.abs(target - actor.glow) < 0.005) actor.glow = target
        actor.host.classList.toggle('lit', actor.glow > 0.18)
        actor.host.style.setProperty('--glow', String(actor.glow))
        playing ||= actor.glow !== target
      }
      if (still) {
        actor.host.classList.add('awake')
        if (actor.elapsed !== actor.duration) actor.paint(1)
        actor.elapsed = actor.duration
      } else if (actor.elapsed >= 0 && actor.elapsed < actor.duration) {
        actor.elapsed = Math.min(actor.duration, actor.elapsed + dt)
        actor.paint(actor.elapsed / actor.duration)
        playing = true
      }
    }
    const paperMoving = page.tick(dt, position - scrollY, still)
    const depthsMoving = (atHeader && headerDepth > 0) || (atEnding && endingDepth > 0)
    if (!still && (playing || paperMoving || near !== approach || trailMoving || depthsMoving)) wake()
    else last = 0
  }
  function invalidate() {
    dirty = true
    wake()
  }
  const observer = new ResizeObserver(invalidate)
  observer.observe(get('main'))
  observer.observe(get('header'))
  window.addEventListener(
    'scroll',
    () => {
      chosen = undefined
      invalidate()
    },
    { signal, passive: true },
  )
  window.addEventListener('resize', invalidate, { signal })
  function trackPointer(e: PointerEvent) {
    if (e.pointerType === 'touch' && !e.isPrimary) return
    pointerX = e.clientX
    pointerY = e.clientY
    if (!still) wake()
  }
  function clearPointer() {
    pointerX = pointerY = -999
    if (!still) wake()
  }
  document.addEventListener('pointermove', trackPointer, { signal, passive: true })
  document.addEventListener('pointerdown', trackPointer, { signal, passive: true })
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' && e.isPrimary) clearPointer()
  }, { signal, passive: true })
  document.addEventListener('pointercancel', clearPointer, { signal })
  document.documentElement.addEventListener('pointerleave', clearPointer, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      cancelAnimationFrame(raf)
      raf = last = 0
      if (document.hidden) clearPointer()
      syncFlicker()
      invalidate()
    },
    { signal },
  )
  return {
    settle(value: boolean) {
      still = value
      if (still) arrival = 1
      if (still) page.tick(0, 0, true)
      syncFlicker()
      invalidate()
    },
    suspend(value: boolean) {
      frozen = value
      cancelAnimationFrame(raf)
      raf = last = 0
      syncFlicker()
      if (!value) invalidate()
    },
    destroy() {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(raf)
      app.removeAttribute('data-lamp-motion')
      app.removeAttribute('data-lamp-paused')
    },
  }
}
