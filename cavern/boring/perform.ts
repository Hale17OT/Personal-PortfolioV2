import { cutStone } from '../relicDrawings'
// Coordinates are in the drawings' own 140 × 130 paper space.
export const clamp = (n: number) => Math.max(0, Math.min(1, n))
export function ease(t: number, a = 0, b = 1) {
  const x = clamp((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export const arc = (t: number, a: number, b: number) => Math.sin(Math.PI * clamp((t - a) / (b - a)))
const { sin, cos, PI } = Math

export function player(svg: SVGSVGElement) {
  const parts = new Map<string, SVGElement>()
  svg.querySelectorAll<SVGElement>('[data-part]').forEach((el) => parts.set(el.dataset.part!, el))
  const panes = [...svg.querySelectorAll<SVGGElement>('[data-part=pane] path')]
  const move = (part: string, transform: string, alpha?: number) => {
    const el = parts.get(part)!
    el.setAttribute('transform', transform)
    if (alpha !== undefined) el.style.opacity = String(alpha)
  }
  const shift = (x: number, y: number) => `translate(${x} ${y})`
  const pivot = (x: number, y: number, a: number, sx = 1, sy = 1) =>
    shift(x, y) + ` rotate(${a}) scale(${sx} ${sy})` + shift(-x, -y)
  // Map one rigid ink stroke onto its two animated pins. The feet have a
  // separate contact phase so a rising shoulder cannot drag a planted toe.
  function bone(x: number, y: number, a: number, b: number, u: number, v: number, h: number, k: number) {
    const angle = Math.atan2(k - v, h - u) - Math.atan2(b - y, a - x)
    return (
      shift(u, v) +
      ` rotate(${(angle * 180) / PI}) scale(${Math.hypot(h - u, k - v) / Math.hypot(a - x, b - y)})` +
      shift(-x, -y)
    )
  }
  const legs = [
    [55, 29, 94, 20, 108],
    [81, 108, 91, 118, 104],
    [60, 42, 97, 48, 114],
    [77, 99, 99, 93, 115],
  ]
  function house(t: number) {
    const stride = clamp((t - 0.29) / 0.52)
    const lift = ease(t, 0.18, 0.32) - ease(t, 0.81, 0.94)
    const x = lift * (-6 + 12 * stride) - 5 * arc(t, 0.12, 0.25)
    const y = -10 * lift + 4 * arc(t, 0.12, 0.21) + 2 * sin(8 * PI * stride) + 2.8 * arc(t, 0.92, 1)
    const tilt = 4 * sin(4 * PI * stride) - 3 * arc(t, 0.13, 0.25) + 2 * arc(t, 0.84, 0.97)
    move('house', shift(x, y) + pivot(68, 84, tilt))
    panes.forEach((el, i) => (el.style.fill = t < 0.025 + i * 0.041 ? 'var(--wash)' : '#ffbc32'))
    legs.forEach(([hip, a, b, c, d], i) => {
      const cycle = (stride * 2 + (i === 0 || i === 3 ? 0 : 0.5)) % 1
      const step = sin(PI * clamp(cycle * 2))
      const foot = c + lift * (cycle < 0.5 ? -5 * cos(2 * PI * cycle) : 5 * cos(2 * PI * (cycle - 0.5)))
      const kneeX = a + x * 0.4 + (foot - c) * 0.43 + (i % 2 ? 1 : -1) * (step * 4 - 5 * lift)
      const kneeY = b + y * 0.46 - step * 7
      const shoulder = 84 + y + (hip - 68) * sin((tilt * PI) / 180)
      const thigh = bone(hip, 84, a, b, hip + x, shoulder, kneeX, kneeY)
      move('leg' + i, thigh)
      // Cancel the inherited thigh transform, keeping the knee coincident.
      const inv = bone(hip + x, shoulder, kneeX, kneeY, hip, 84, a, b)
      move('shin' + i, inv + ' ' + bone(a, b, c, d, kneeX, kneeY, foot, d - step * 8))
    })
    for (let i = 0; i < 3; i++) {
      const p = (Math.max(0, t - 0.21) * 3 + i / 3) % 1
      move(
        'smoke' + i,
        shift(23 * p + sin(p * 6) * 5, -22 * p) + pivot(83, 1, 22 * p, 0.4 + p, 0.4 + p),
        ease(t, 0.21, 0.3) * sin(p * PI) * 0.78,
      )
    }
  }

  function purse(t: number) {
    const open = ease(t, 0.08, 0.22) - ease(t, 0.8, 0.94)
    const snap = arc(t, 0.05, 0.23) - 0.4 * arc(t, 0.88, 1)
    move('pocket', '', open)
    move('flap', pivot(66, 34, 0, 1, 1 - 0.92 * open - 0.22 * snap))
    move('clasp', shift(0, -25 * open - 8 * snap) + pivot(66, 56, 90 * open + 24 * snap, 1, 1 - 0.61 * open))
    for (let i = 0; i < 3; i++) {
      const p = clamp((t - 0.18 - i * 0.122) / 0.385)
      const hop = 4 * p * (1 - p)
      move(
        'coin' + i,
        shift((i - 1) * 36 * hop, (-44 - 9 * (i % 2)) * hop) +
          pivot(68, 45, 200 * p, 0.13 + 0.87 * Math.abs(cos(p * PI * 3)), 1),
        ease(hop, 0, 0.27),
      )
    }
  }
  let distance = 0,
    rise = 0
  function fit() {
    if (!parts.has('bird')) return
    const b = svg.getBoundingClientRect(),
      r = svg.closest('summary')!.getBoundingClientRect()
    distance = ((r.right - b.right - 8) * 140) / b.width
    rise = ((r.height / 2 - 2) * 140) / b.width
  }
  function bird(t: number) {
    const p = clamp((t - 0.12) / 0.75)
    const flight = arc(p, 0, 1)
    const beat = sin(p * PI * 14)
    const size = 1 - 0.63 * (ease(p, 0, 0.2) - ease(p, 0.8, 1))
    const x = distance * sin(PI * p) ** 2
    const y = -rise * sin(PI * 2 * p) + 4 * beat * flight + 7 * arc(t, 0.04, 0.15) + 6 * arc(t, 0.84, 0.94)
    const turn = 1 - 2 * (ease(p, 0.45, 0.54) - ease(p, 0.89, 1))
    move('bird', shift(x, y) + pivot(70, 67, flight * (22 * beat + 8), turn * size, size))
    const fold = arc(t, 0, 0.17) + 0.5 * arc(t, 0.86, 1)
    move('wing', pivot(70, 72, -27 * fold, 1, 1 - 0.9 * fold - (0.72 - 0.91 * beat) * ease(flight, 0, 0.45)))
    move('farWing', pivot(70, 68, -14 * fold, 1, 1 - 0.82 * fold - (0.5 + beat) * ease(flight, 0, 0.4)))
  }
  function runes(t: number) {
    const p = ease(t, 0.025, 0.9) * 2
    const y = 68 - 14 * (1 - Math.abs(p - 1)) - 16 * Math.abs(sin(PI * p))
    move('spark', shift(27 + 43 * p, y) + pivot(0, 0, 180 * p), ease(t, 0, 0.08) - ease(t, 0.88, 1))
    for (let i = 0; i < 3; i++) {
      const el = parts.get('rune' + i)!
      const glow = ease(p, i - 0.15, i + 0.01)
      const pulse = 1 + 0.45 * arc(p, i - 0.1, i + 0.32)
      move('rune' + i, pivot(0, 0, 0, pulse, pulse))
      el.style.color = 'var(--art)'
      el.firstElementChild!.setAttribute('stroke', glow > 0.5 ? '#cf7506' : 'currentColor')
    }
  }
  function cabinet(t: number) {
    for (let i = 0; i < 4; i++) {
      const a = t - i * 0.115
      const slide = ease(a, 0, 0.13) - ease(a, 0.25, 0.4)
      const peek = i === 1 ? ease(t, 0.23, 0.39) - ease(t, 0.77, 0.91) : 0
      const d = Math.max(peek, slide) + 0.09 * arc(a, 0.1, 0.18)
      const tr = shift(-21 * d, 7 * d)
      move('drawer' + i, tr)
      move('tray' + i, tr, d)
      if (i === 1) move('folder', tr + shift(0, -10 * peek) + pivot(55, 58, -8 * peek, 1, peek), peek)
    }
  }
  function trace(part: string, f: number) {
    const line = parts.get(part)!.querySelector('path')!
    line.setAttribute('pathLength', '1')
    line.style.strokeDasharray = '1'
    line.style.strokeDashoffset = String(1 - f)
  }
  function brush(t: number) {
    const draw = ease(t, 0.18, 0.6)
    const lift = ease(t, 0.5, 0.68) - ease(t, 0.72, 1)
    const bend = arc(t, 0.08, 0.24)
    move('swash', '', 1 - ease(t, 0, 0.12) + 0.22 * draw)
    move('paint', '', ease(t, 0.12, 0.19))
    trace('paint', draw)
    const along = draw * (1 - ease(t, 0.65, 1))
    const scale = 1 - 0.28 * draw * (1 - ease(t, 0.76, 1)) - 0.21 * lift
    move(
      'brush',
      shift(
        97 * along,
        -17 * along + 8 * sin(draw * PI * 1.6) * (1 - ease(t, 0.63, 1)) - 17 * lift + 5 * bend,
      ) + pivot(24, 99, -12 * bend - 76 * along, scale, scale - 0.1 * bend),
    )
    for (let i = 0; i < 3; i++) {
      const f = ease(t, 0.29 + i * 0.117, 0.57 + i * 0.117)
      move('branch' + i, '', f)
      trace('branch' + i, f)
      parts.get('branch' + i)!.lastElementChild!.setAttribute('opacity', String(ease(f, 0.8, 1)))
    }
  }
  function stone(t: number) {
    const spin = ease(t, 0.08, 0.85)
    const { cap, sides } = cutStone(2 * PI * spin - 0.12 * arc(t, 0, 0.14) + 0.08 * arc(t, 0.8, 0.96))
    move('stone', shift(0, -5 * arc(t, 0.05, 0.89)) + pivot(70, 65, 8 * arc(t, 0.09, 0.8)))
    parts.get('cap')!.firstElementChild!.setAttribute('d', cap)
    sides.forEach(({ face, bevel, hatch, mark, width }, i) => {
      const side = parts.get('side' + i)!
      side.setAttribute('opacity', width > 0 ? '1' : '0')
      if (width <= 0) return
      const [plane, edges, lines, pip] = side.children
      plane.setAttribute('d', face)
      edges.setAttribute('d', bevel)
      lines.setAttribute('d', hatch)
      pip.setAttribute('transform', `translate(${mark}) scale(${width / 40} 1)`)
    })
    const stars = ease(t, 0.38, 0.96)
    move('stars', '', ease(t, 0.28, 0.45))
    trace('stars', stars)
    for (let i = 0; i < 6; i++) move('star' + i, '', ease(stars, i * 0.16, i * 0.16 + 0.1))
  }
  function rings(t: number) {
    const p = ease(t, 0.04, 0.94)
    for (let i = 0; i < 3; i++) {
      const spin = (i === 1 ? -1 : 1) * (i + 1) * 360 * p
      const align = ease(t, 0.67, 0.98)
      const turn = spin - [-29, 53, 77][i] * align + 9 * arc(t, 0.87, 1)
      move('ring' + i, pivot(70, 50, turn, 0.19 + 0.81 * Math.abs(cos((i + 1) * PI * p)), 1))
    }
    move('hand', pivot(70, 50, 360 * p - 18 * arc(t, 0, 0.16)))
  }
  function folio(t: number) {
    const open = ease(t, 0.15, 0.4) - ease(t, 0.6, 0.84)
    const press = arc(t, 0.82, 0.99)
    const melt = arc(t, 0, 0.26)
    move(
      'seal',
      shift(0, 8 * melt) + pivot(68, 58, 15 * melt, 1 + 0.42 * melt + 0.22 * press, 1 - 0.38 * press),
      1 - ease(t, 0.12, 0.2) + ease(t, 0.81, 0.89),
    )
    move('script', '', ease(open, 0, 0.5))
    move(
      'cover',
      shift(30, 60) +
        'rotate(-9)' +
        pivot(0, 0, 0, 1 - 1.47 * open, 1 - 0.04 * open) +
        'rotate(9)' +
        shift(-30, -60),
    )
  }
  function tokens(t: number) {
    const oscillate = (delay: number, freq: number) => {
      const p = clamp((t - delay) / (1 - delay))
      return sin(PI * freq * p) * Math.pow(1 - p, 1.7)
    }
    move('cord', pivot(71, 10, 21 * oscillate(0, 5)))
    for (let i = 0; i < 4; i++)
      move('token' + i, pivot(0, -20, -38 * oscillate(0.045 + i * 0.025, 7 + i * 0.65)))
  }
  const scenes: Record<string, [number, (t: number) => void]> = {
    house: [3200, house],
    clasp: [2450, purse],
    bird: [3750, bird],
    spark: [2050, runes],
    drawer0: [2600, cabinet],
    brush: [2700, brush],
    stone: [3150, stone],
    hand: [3300, rings],
    seal: [2800, folio],
    cord: [3500, tokens],
  }
  const [duration, paint] = scenes[Array.from(parts.keys()).find((key) => key in scenes)!]
  return { duration, paint, fit }
}
