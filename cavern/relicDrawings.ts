import { destinationIds } from './content'
import type { Destination } from './journey'

const book = { ink: '#321d14', paper: '#f6da9f', gold: '#cc8932', wash: '#c9a368' }
let serial = 0

// One heptagonal stone for the book and the inventory. The crown and base
// share a tapered section, so rotating a face never changes the cut of the gem.
export function cutStone(turn: number) {
  const ring = [1, 0.9, 1, 0.94, 1, 0.92, 1].map((r, i) => {
    const a = turn - 0.42 + (i * 2 * Math.PI) / 7
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    return { top: [74 + 44 * x, 27 + 16 * z], toe: [68 + 49 * x, 89 + 17.8 * z] }
  })
  const cap = 'M' + ring.map((v) => v.top.join(' ')).join('L') + 'Z'
  const sides = ring.map(({ top: a, toe: d }, i) => {
    const { top: b, toe: c } = ring[(i + 1) % 7]
    const width = b[0] - a[0]
    // Back faces disappear edge-on. Hatch and bevels follow the same vertices.
    const point = (u: number, v: number) =>
      [0, 1].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v)
    const face = `M${a}L${b}L${c}L${d}Z`
    const bevel = `M${a}L${point(0.25, 0.94)}L${d}Z M${b}L${point(0.91, 0.27)}L${c}Z`
    const hatch = `M${point(0.34, 0.09)}L${point(0.36, 0.28)}M${point(0.42, 0.09)}L${point(0.43, 0.19)}M${point(0.64, 0.89)}L${point(0.85, 0.82)}`
    const mark = point(0.5, 0.42 + (i % 3) * 0.1)
    return { face, bevel, hatch, mark, width }
  })
  return { cap, sides }
}

export function relicSvg(id: Destination | 'hstack', palette = book): string {
  const { ink, paper, gold, wash } = palette
  const i = id === 'hstack' ? 9 : destinationIds.indexOf(id)
  const idx = ++serial
  // Drawn at 140 units, from the grotto and the cut profiles of the nine objects.
  const make = (n: number, f: (index: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')

  function svg(contents: string, idx: number) {
    return `<svg xmlns="http://www.w3.org/2000/svg" color="${ink}" class="relic" viewBox="0 0 140 130" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <defs><pattern id="h${idx}" patternUnits="userSpaceOnUse" width="3.3" height="7" patternTransform="rotate(32)"><path d="M1 0v7" stroke-width="1.15"/></pattern></defs>${contents}</svg>`
  }
  const p = (d: string, f = 'none', s = 1.85, c = ink) =>
    `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${s}"/>`
  const line = (d: string, s = 1) => p(d, 'none', s)
  const disc = (x: number, y: number, r: number, f = paper, s = 1.6) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke-width="${s}"/>`
  const g = (t: string, v: string) => `<g transform="${t}">${v}</g>`
  const part = (name: string, body: string, hidden = false) =>
    `<g data-part="${name}"${hidden ? ' opacity="0"' : ''}>${body}</g>`
  const hatch = 'url(#h' + idx + ')'
  const shade = (x = 69, y = 112, w = 41) =>
    g(
      'translate(' + x + ' ' + y + ') scale(' + w / 41 + ' 1)',
      p('M-46 1Q-10 -3 44 -1L18 2H-32', ink, 0.2) + line('M-50 3h23m5 2l43 -1m5 -1h12m9 -3h5m-42 6h7', 0.8),
    )
  const rivet = (x: number, y: number, r: number = 4) => disc(x, y, r, gold) + disc(x, y, r * 0.32, ink, 0.8)
  const win = (x: number, y: number) =>
    g(
      'translate(' + x + ' ' + y + ')',
      part('pane', p('M0 0v-11q4 -5 8 0V0Z', gold, 1.6)) + line('M4 -12V0M0 -6h8M-1 2h11'),
    )
  function leg(n: number, hip: number, x: number, y: number, a: number, b: number) {
    const bone = (d: string) => line(d, 5.6) + p(d, 'none', 2.2, paper)
    return part(
      'leg' + n,
      bone(`M${hip} 84L${x} ${y}`) +
        part(
          'shin' + n,
          bone(`M${x} ${y}L${a} ${b}`) + rivet(a, b, 2.1) + line(`M${a - 4} ${b + 4}l4 -4 4 4m-4 -4v5`, 1.6),
        ) +
        rivet(x, y),
    )
  }
  function stoneFaces() {
    const { cap, sides } = cutStone(0)
    return part(
      'facets',
      part('cap', p(cap, paper, 2.4)) +
        sides
          .map(({ face, bevel, hatch: marks, width, mark }, k) =>
            part(
              'side' + k,
              p(face, k % 3 === 1 ? hatch : wash, 2.3) +
                p(bevel, k % 2 ? ink : hatch, 0.9) +
                line(marks, 1.3) +
                g(`translate(${mark}) scale(${Math.max(0, width) / 40} 1)`, disc(0, 0, 3.5, gold, 1.5)),
              width <= 0,
            ),
          )
          .join(''),
    )
  }
  const art = [
    () =>
      shade(67, 119, 38) +
      leg(0, 55, 29, 94, 20, 108) +
      leg(1, 81, 108, 91, 118, 104) +
      leg(2, 60, 42, 97, 48, 114) +
      leg(3, 77, 99, 99, 93, 115) +
      part(
        'house',
        make(3, (k) =>
          part('smoke' + k, p('M81 3q-6 -3 0 -6q-1 -6 5 -4q5 -3 6 2q5 4 -4 6Z', wash, 1), true),
        ) +
          p('M35 57V39L54 9 74 40v29H36Z', paper) +
          p('M54 9L82 18 98 44 71 41Z', hatch) +
          p('M78 24L79 9 77 8V5l10 1v4l-2 1 -1 19', wash) +
          line(
            'M79 10l6 1M81 13v8M58 12l16 26 17 2M60 17l20 3M64 24l22 3M68 31l21 3M41 41L64 62M63 42L40 61',
          ) +
          p('M30 43L54 7 75 43 100 46 98 42 73 39 54 4 27 43Z', ink, 0.8) +
          p('M71 43l25 2v28H71Z', hatch) +
          win(50, 35) +
          p('M20 64L33 50 62 52 67 65 67 81 23 78Z', paper) +
          p('M14 66L30 48 63 51 71 65Z', hatch) +
          line('M16 66l16 -15 13 14M20 62l42 1M25 57h39M26 79l19 9h48l15 -8Z', 2) +
          p('M20 66h48v3H20z', ink, 1) +
          p('M63 79V63l15 -16 29 4 12 14 -4 1v13l-21 5Z', paper) +
          p('M93 63l23 1v15l-23 4Z', hatch) +
          p('M58 64L78 44 109 49 122 66 94 64 78 49 62 66Z', wash) +
          line('M80 48l26 4 11 11M85 52l21 4M90 57l21 3M68 65l9 -11 10 10', 1.15) +
          win(74, 79) +
          make(4, (k) => part('pane', p('M' + (26 + k * 9) + ' 70v7h5v-7Z', gold, 1.6))) +
          line('M19 78L91 84 118 79M37 82l9 4m46 -2 -7 5', 2.7) +
          rivet(53, 85, 6) +
          rivet(82, 86, 6) +
          rivet(67, 89, 9) +
          line('M67 77v6m0 13v5m-12 -12h6m12 0h6', 2),
      ),
    () =>
      shade() +
      g(
        'rotate(-8 70 67)',
        p('M44 41Q39 8 67 10Q100 8 98 42H90Q92 16 68 17Q47 15 52 40Z', hatch) +
          p('M38 34C20 47 8 92 37 103Q63 116 97 106C129 97 122 56 103 36Z', wash, 2.6) +
          p('M42 34Q18 57 26 90Q33 111 76 107C112 105 120 80 101 40Z', paper) +
          p('M26 75Q28 103 75 102Q95 100 110 83C97 119 20 120 19 83L23 58Z', hatch, 0.4) +
          part('pocket', p('M29 43Q64 14 106 45Q65 75 29 43Z', ink), true) +
          part(
            'flap',
            p('M26 45L44 28Q68 24 94 30L109 48 92 64 65 71 39 62Z', wash, 2.5) +
              p('M30 48Q63 63 104 49L90 63 66 70 38 61Z', hatch, 1) +
              line('M36 40Q62 29 98 41M43 33L32 46Q63 75 104 47', 1.3),
          ) +
          line('M40 70q-5 6 -4 16M51 72l-2 9M95 68l3 10M102 65l1 7M45 94q12 4 28 2', 1.3) +
          '<path d="M32 62C18 115 118 115 106 62" stroke-dasharray="3 5" stroke-width="1.6"/>' +
          rivet(36, 47, 2.4) +
          rivet(98, 48, 2.4) +
          part(
            'clasp',
            disc(66, 58, 17, ink) +
              disc(66, 56, 15, gold) +
              disc(66, 56, 11, gold, 1.2) +
              line('M62 62l8 -12', 3),
          ) +
          make(3, (k) =>
            part(
              'coin' + k,
              disc(68, 45, 10, gold, 2) + disc(68, 45, 7, 'none', 1) + line('M66 49l4 -8', 2),
              true,
            ),
          ),
      ),
    () =>
      shade(70, 106, 26) +
      part(
        'bird',
        part('farWing', p('M66 71L18 26 55 35 82 72Z', wash) + p('M18 26L50 42 70 70Z', hatch)) +
          p('M8 90L60 66 78 66 101 34 114 32 134 46 112 45 94 74 68 88Z', paper, 2.3) +
          p('M13 89L74 79 98 61 94 74 68 88Z', hatch) +
          p('M74 80L9 88 57 73Z', wash, 1) +
          part(
            'wing',
            p('M62 77L42 46 16 9 63 24 80 68Z', paper, 2) +
              p('M16 9L67 59 79 68 63 24Z', gold) +
              p('M16 9L62 39 80 68 63 24Z', hatch, 1) +
              line('M62 77L55 54 30 27M75 71L66 62 36 29', 1.1),
          ) +
          line('M80 68L90 71 103 43 114 45 114 32M98 52L84 69M49 85l-19 2', 1.1) +
          disc(108, 39, 1.9, ink, 0.4) +
          p('M114 42l17 3 -17 -11Z', ink),
      ),
    () =>
      shade(70, 101, 37) +
      [0, 1, 2]
        .map((k) =>
          g(
            `translate(${27 + 43 * k} ${k === 1 ? 54 : 68}) rotate(${(k - 1) * 19})`,
            p('M-19 -16L-14 -21H15L20 -15V19L16 24H-18Z', hatch) +
              p('M-20 -16L-15 -22H14L18 -18V14L14 19H-20Z', wash) +
              line('M-16 12v-26l3 -4H11M14 -10v20l-3 5H-11') +
              part(
                'rune' + k,
                line(['M-10 9L0 -12 8 9', 'M-10 -11L9 -4 -8 10', 'M-10 8L8 -11 8 9'][k], 3.7),
              ) +
              disc(0, -16, 1, ink, 0.5),
          ),
        )
        .join('') +
      [0, 1]
        .map((k) =>
          g(
            'translate(' + (48 + 43 * k) + ' 56) rotate(' + (k ? 21 : -21) + ')',
            line('M-9 1C-11 -11 12 -11 9 1', 6) + p('M-9 1C-11 -11 12 -11 9 1', 'none', 2.6, gold),
          ),
        )
        .join('') +
      part(
        'spark',
        disc(0, 0, 5, gold) + p('M0 -13L2 -2L10 0L2 2L0 13L-2 2L-10 0L-2 -2Z', '#fff3b0', 1),
        true,
      ),
    () =>
      shade() +
      g(
        'rotate(-5 70 65)',
        p('M21 23L87 16 117 27V102L90 113 22 104Z', hatch) +
          p('M22 25L90 31V110L22 102Z', wash) +
          p('M17 20L50 12 121 22V30L90 36 17 28Z', paper) +
          p('M17 20l73 8 31 -6 -31 8v6L17 28Z', hatch) +
          line('M95 38v64l17 -6V34ZM99 41v50M108 35l-1 43M50 15l60 8') +
          p('M18 98L89 106 120 96V103L89 114 18 106Z', paper) +
          line('M20 103L89 111 118 101M30 108v3h8m40 2v4h8M104 109v3l4 -1', 2.2) +
          make(
            4,
            (k) =>
              g(
                'translate(0 ' + k * 16 + ')',
                p('M27 33L85 39V53L27 47Z', ink) +
                  part(
                    'tray' + k,
                    p('M27 33l24 -7 55 6 -21 7v14l21 -7V32L85 39Z', wash) + line('M89 42l13 -5m-12 9 10 -4'),
                    true,
                  ) +
                  part(
                    'drawer' + k,
                    p('M27 33L85 39V53L27 47Z', paper) +
                      p('M27 44l58 6v3l-58 -6Z', ink, 0.4) +
                      p(`M${49 - k * 5} ${38 - k * 0.45}l16 1.6v6l-16 -1.6Z`, k % 2 ? gold : hatch, 1.3) +
                      rivet(74, 45, 3.4) +
                      line('M31 38v2M81 42v2'),
                  ),
              ) +
              (k === 1
                ? part(
                    'folder',
                    p('M41 59V39H53L57 43H73V59Z', gold, 2) +
                      p('M41 59l3 -12h32l-3 12Z', gold) +
                      line('M49 50h12'),
                    true,
                  )
                : ''),
          ),
      ),
    () =>
      shade(65, 113, 30) +
      part(
        'swash',
        p('M23 98C57 111 101 68 119 78Q98 67 91 75Q116 69 128 85C104 78 56 126 23 98Z', ink, 0.7) +
          line('M60 108Q88 99 114 89M84 96L108 86M27 89l-6 7M15 97h-5', 1.3) +
          disc(126, 94, 2, ink),
      ) +
      part('paint', p('M24 98Q44 114 85 91T122 81', 'none', 6, '#c24d92'), true) +
      make(3, (k) =>
        part(
          'branch' + k,
          line(['M55 102V77H32V62', 'M80 94V61', 'M106 82V56H121V39'][k], 2.5) +
            disc([32, 80, 121][k], [62, 61, 39][k], 5, gold),
          true,
        ),
      ) +
      part(
        'brush',
        g(
          'rotate(45 68 61)',
          p('M66 -11Q70 -17 73 -11L75 66H63Z', wash, 2.3) +
            p('M71 -10L74 69H69Z', hatch, 0.6) +
            p('M61 62H77V85H61Z', gold) +
            p('M70 64H76V85H70Z', hatch, 0.6) +
            line('M61 66H77M61 80H77M61 83H77M64 69V78', 1.4) +
            p('M61 85C48 105 70 108 64 119C83 104 83 96 77 85Z', ink) +
            p('M63 87Q57 95 65 107M68 87Q63 95 68 100M74 92Q75 102 68 111', 'none', 1.4, paper),
        ),
      ),
    () =>
      shade(68, 114, 41) +
      part('stone', g('rotate(-8 70 65)', stoneFaces())) +
      part(
        'stars',
        line('M32 77L51 52L78 70L97 42L106 80L78 70L54 92Z', 2) +
          [
            [32, 77],
            [51, 52],
            [78, 70],
            [97, 42],
            [106, 80],
            [54, 92],
          ]
            .map(([x, y], k) =>
              part(
                'star' + k,
                disc(x, y, 4.5, gold) +
                  g(`translate(${x} ${y})`, p('M0 -9L2 -2L8 0L2 2L0 9L-2 2L-8 0L-2 -2Z', '#fff3bf', 0.6)),
              ),
            )
            .join(''),
        true,
      ),
    () =>
      shade(68, 114, 39) +
      g(
        'rotate(16 70 65)',
        p('M24 31L97 15 111 103 37 118 29 110Z', hatch) +
          p('M27 26L99 15 108 97 35 111 26 106Z', paper) +
          line('M38 104L105 92M40 108L90 98M31 107L25 35', 1) +
          part(
            'script',
            make(6, (k) => line(`M48 ${37 + k * 9}l16 -3 5 1 12 -4 9 1`, 1.6)),
            true,
          ) +
          part(
            'cover',
            p('M23 21L96 6 111 89 35 103 26 98Z', wash, 2.4) +
              p('M24 22L34 19 46 100 35 103 26 98Z', hatch) +
              line('M42 23L90 14 102 84 53 93Z') +
              [48, 83]
                .map((x) => p('M' + x + ' ' + (x === 48 ? 16 : 9) + 'l13 82 5 -1 -13 -82Z', paper))
                .join('') +
              p('M61 67l-1 18 7 -6 8 4 -2 -20', hatch) +
              part('seal', rivet(68, 58, 15) + disc(68, 58, 10, gold, 1.2) + line('M64 64l7 -12', 2.6)) +
              rivet(90, 14, 2) +
              rivet(102, 83, 2),
          ),
      ),
    () =>
      shade(70, 118, 24) +
      part(
        'cord',
        line('M71 10C14 31 40 69 67 95C104 72 123 36 71 10Z', 6) +
          p('M71 10C14 31 40 69 67 95C104 72 123 36 71 10Z', 'none', 2.4, paper) +
          line('M70 7L62 11 73 16 79 11Z M77 90Q92 95 93 112M79 92l10 17', 2.4) +
          [6, 7, 8, 10]
            .map((n, k) =>
              g(
                'translate(' +
                  [40, 96, 87, 55][k] +
                  ' ' +
                  [54, 54, 89, 90][k] +
                  ') rotate(' +
                  [13, -18, -16, 20][k] +
                  ')',
                part(
                  'token' + k,
                  p(
                    make(
                      n,
                      (j) =>
                        (j ? 'L' : 'M') +
                        18 * Math.cos((j * 6.283) / n) +
                        ' ' +
                        18 * Math.sin((j * 6.283) / n),
                    ) + 'Z',
                    hatch,
                  ) +
                    disc(0, -2, 15, k === 1 ? paper : gold) +
                    disc(0, -2, 11, k === 1 ? wash : paper, 1.1) +
                    line(
                      ['M0 -8V4', 'M-3 -7V3M3 -7V3', 'M-6 -7V3M0 -7V3M6 -7V3', 'M-8 -7V3M-3 -7L1 3L6 -7'][k],
                      2,
                    ) +
                    line('M-5 -15q4 -15 9 0', 2),
                ),
              ),
            )
            .join(''),
      ),

    () =>
      shade(69, 119, 40) +
      p('M36 111Q42 105 59 104L64 92H76L81 104Q102 106 104 112L98 116H39Z', wash, 2) +
      p('M37 111Q69 105 103 112L99 116H41Z', hatch) +
      line('M46 108l44 1M65 97h10M68 99l-2 6') +
      p('M19 48Q21 99 70 99Q119 99 121 48H115Q108 91 70 92Q31 91 25 48Z', gold) +
      disc(70, 50, 43, 'none', 3) +
      disc(70, 50, 39, 'none', 1) +
      make(32, (k) => g(`rotate(${k * 11.25} 70 50)`, line('M70 7v' + (k % 4 ? 4 : 8), k % 4 ? 0.9 : 1.8))) +
      make(3, (k) =>
        part(
          'ring' + k,
          g(
            `rotate(${[-29, 53, 77][k]} 70 50)`,
            `<ellipse cx="70" cy="50" rx="${[19, 26, 11][k]}" ry="42" stroke-width="5"/>` +
              `<ellipse cx="70" cy="50" rx="${[19, 26, 11][k]}" ry="42" stroke="${k === 1 ? paper : gold}" stroke-width="2.5"/>` +
              rivet(70, 8, 3),
          ),
        ),
      ) +
      part('hand', p('M67 65L69 24 72 19 74 49 72 66Z', gold) + rivet(70, 50, 7)) +
      rivet(22, 49, 4) +
      rivet(118, 49, 4),
  ]
  return svg(art[i](), idx)
}
