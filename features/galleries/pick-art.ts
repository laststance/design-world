/** The soft gradients a pick's key art is drawn on, each named for its colour (`pick-art.css`). */
type PickArtGround =
  'iris' | 'mint' | 'sand' | 'sky' | 'rose' | 'dusk' | 'ember'

/** One shape of a drawing: an SVG element's name and its attributes, all drawn on a box of 320 by 200 units. */
interface PickArtShape {
  readonly element: 'rect' | 'circle' | 'path'
  readonly attributes: Readonly<Record<string, string | number>>
}

/** A pick's key art: the gradient under it and the shapes of its schematic drawing, in the order they are painted. */
interface PickArtDrawing {
  readonly ground: PickArtGround
  readonly shapes: readonly PickArtShape[]
}

/** White at an opacity, for the drawings' paper. */
const white = (opacity: number): string =>
  `rgb(255 255 255 / ${String(opacity)})`

/** Black at an opacity, for the drawings' ink. */
const ink = (opacity: number): string => `rgb(0 0 0 / ${String(opacity)})`

/** A rectangle with round corners. */
const box = (
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
): PickArtShape => ({
  element: 'rect',
  attributes: { x, y, width, height, rx: radius, fill },
})

/** A line of words drawn as a bar: the drawings set no text. */
const bar = (
  x: number,
  y: number,
  width: number,
  fill = ink(0.45),
): PickArtShape => box(x, y, width, 7, 3.5, fill)

/** A circle. */
const dot = (
  cx: number,
  cy: number,
  r: number,
  fill: string,
): PickArtShape => ({
  element: 'circle',
  attributes: { cx, cy, r, fill },
})

/** A path, filled or stroked. */
const line = (
  d: string,
  attributes: Readonly<Record<string, string | number>>,
): PickArtShape => ({ element: 'path', attributes: { d, ...attributes } })

/** A window of an app: its frame and its title bar with two dots. */
const appWindow = (
  x: number,
  y: number,
  width: number,
  height: number,
): PickArtShape[] => [
  box(x, y, width, height, 12, white(0.4)),
  box(x, y, width, 22, 12, white(0.35)),
  dot(x + 14, y + 11, 3.5, ink(0.3)),
  dot(x + 26, y + 11, 3.5, ink(0.2)),
]

/**
 * The key art of each pick, by the pick's slug: a schematic drawing of that kind of screen, made for the site, over a
 * soft gradient. It is never another site's screen, and it sets no text (DESIGN.md, "Key art").
 */
const PICK_ART: Readonly<Record<string, PickArtDrawing>> = {
  // A phone whose tiles of different sizes stack in one column
  'bento-layouts-on-a-phone': {
    ground: 'ember',
    shapes: [
      box(118, 14, 84, 172, 16, white(0.3)),
      box(126, 28, 68, 46, 9, white(0.92)),
      box(126, 80, 32, 40, 8, white(0.55)),
      box(162, 80, 32, 40, 8, white(0.7)),
      box(126, 126, 68, 46, 9, white(0.6)),
      dot(178, 100, 8, ink(0.55)),
      bar(134, 40, 34),
    ],
  },
  // A window dimmed under a panel with a field and a list, its first row chosen
  'command-palettes': {
    ground: 'rose',
    shapes: [
      ...appWindow(40, 20, 240, 160),
      box(40, 20, 240, 160, 12, ink(0.22)),
      box(88, 46, 144, 112, 12, '#fff'),
      box(98, 56, 124, 20, 6, ink(0.08)),
      box(98, 84, 124, 16, 5, ink(0.82)),
      bar(106, 88.5, 60, white(0.9)),
      bar(106, 110, 72, ink(0.35)),
      bar(106, 128, 84, ink(0.35)),
      bar(106, 146, 52, ink(0.35)),
    ],
  },
  // Three surfaces, each a step lighter than the one under it
  'dark-themes-that-keep-their-hierarchy': {
    ground: 'dusk',
    shapes: [
      box(52, 30, 216, 140, 14, white(0.1)),
      box(76, 52, 168, 104, 12, white(0.18)),
      box(100, 74, 120, 68, 10, white(0.3)),
      bar(114, 88, 64, white(0.9)),
      bar(114, 104, 88, white(0.55)),
      bar(114, 120, 44, white(0.55)),
    ],
  },
  // A grid of cards: a number, a line chart and a row of bars, with room between them
  'dashboards-with-calm-density': {
    ground: 'sand',
    shapes: [
      box(36, 28, 120, 64, 10, white(0.85)),
      bar(50, 44, 40),
      box(50, 62, 64, 14, 5, ink(0.7)),
      box(164, 28, 120, 64, 10, white(0.6)),
      line('M176 78 L200 62 L222 70 L246 48 L272 54', {
        fill: 'none',
        stroke: ink(0.6),
        'stroke-width': 3,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }),
      box(36, 100, 248, 72, 10, white(0.55)),
      box(56, 140, 18, 20, 3, ink(0.5)),
      box(84, 124, 18, 36, 3, ink(0.5)),
      box(112, 132, 18, 28, 3, ink(0.5)),
      box(140, 116, 18, 44, 3, ink(0.65)),
      box(168, 128, 18, 32, 3, ink(0.5)),
    ],
  },
  // A table: a header that stays, rows under it, and the arrow of the column it is sorted by
  'data-tables': {
    ground: 'sky',
    shapes: [
      ...appWindow(36, 18, 248, 164),
      box(50, 50, 220, 20, 5, white(0.88)),
      bar(60, 56.5, 44, ink(0.6)),
      line('M128 57 L134 64 L140 57 Z', { fill: ink(0.6) }),
      bar(170, 56.5, 36, ink(0.6)),
      box(50, 76, 220, 18, 5, white(0.35)),
      box(50, 100, 220, 18, 5, white(0.35)),
      box(50, 124, 220, 18, 5, white(0.35)),
      box(50, 148, 220, 18, 5, white(0.35)),
      bar(60, 81.5, 52, ink(0.3)),
      bar(60, 105.5, 40, ink(0.3)),
      bar(60, 129.5, 58, ink(0.3)),
      bar(60, 153.5, 34, ink(0.3)),
      bar(170, 81.5, 30, ink(0.25)),
      bar(170, 105.5, 44, ink(0.25)),
      bar(170, 129.5, 26, ink(0.25)),
      bar(170, 153.5, 38, ink(0.25)),
    ],
  },
  // An empty window that says what to do, with the one button that does it
  'empty-states-with-something-to-do': {
    ground: 'mint',
    shapes: [
      ...appWindow(40, 20, 240, 160),
      box(84, 48, 152, 112, 12, white(0.18)),
      line(
        'M96 60 h128 a10 10 0 0 1 10 10 v80 a10 10 0 0 1 -10 10 h-128 a10 10 0 0 1 -10 -10 v-80 a10 10 0 0 1 10 -10 z',
        {
          fill: 'none',
          stroke: white(0.85),
          'stroke-width': 2,
          'stroke-dasharray': '6 6',
        },
      ),
      dot(160, 86, 14, white(0.85)),
      bar(128, 110, 64, ink(0.45)),
      box(130, 126, 60, 20, 10, ink(0.8)),
    ],
  },
  // A thing that moves along a curve, drawn at each step, so the eye follows where it went
  'motion-that-explains-where-a-thing-went': {
    ground: 'mint',
    shapes: [
      line('M40 168 C 120 168 128 40 280 36', {
        fill: 'none',
        stroke: ink(0.45),
        'stroke-width': 2,
        'stroke-dasharray': '3 7',
        'stroke-linecap': 'round',
      }),
      dot(40, 168, 8, white(0.3)),
      dot(86, 158, 10, white(0.45)),
      dot(118, 124, 12, white(0.6)),
      dot(146, 84, 14, white(0.75)),
      dot(196, 52, 16, white(0.9)),
      box(256, 18, 44, 36, 9, '#fff'),
    ],
  },
  // Three first screens side by side, each asking one thing, with the steps under them
  'onboarding-flows': {
    ground: 'iris',
    shapes: [
      box(40, 26, 68, 128, 12, white(0.85)),
      box(126, 26, 68, 128, 12, white(0.55)),
      box(212, 26, 68, 128, 12, white(0.4)),
      dot(74, 62, 14, ink(0.55)),
      bar(54, 88, 40),
      box(52, 128, 44, 14, 7, ink(0.8)),
      bar(138, 50, 44, ink(0.4)),
      box(138, 66, 44, 14, 5, white(0.8)),
      box(138, 86, 44, 14, 5, white(0.8)),
      bar(224, 50, 36, ink(0.35)),
      box(224, 66, 44, 40, 8, white(0.7)),
      dot(146, 176, 4, '#fff'),
      dot(160, 176, 4, white(0.5)),
      dot(174, 176, 4, white(0.5)),
    ],
  },
  // Three plans in columns, the middle one raised as the one to choose
  'pricing-pages': {
    ground: 'sky',
    shapes: [
      box(40, 44, 72, 120, 12, white(0.5)),
      box(124, 28, 72, 152, 12, '#fff'),
      box(208, 44, 72, 120, 12, white(0.5)),
      bar(52, 60, 36),
      box(52, 76, 30, 12, 4, ink(0.6)),
      bar(136, 44, 40),
      box(136, 60, 36, 16, 5, ink(0.8)),
      bar(136, 92, 48, ink(0.3)),
      bar(136, 106, 40, ink(0.3)),
      bar(136, 120, 46, ink(0.3)),
      box(136, 150, 48, 16, 8, ink(0.82)),
      bar(220, 60, 36),
      box(220, 76, 30, 12, 4, ink(0.6)),
    ],
  },
  // A list of settings, each a line of words with its switch at the end, one of them on
  'settings-screens': {
    ground: 'iris',
    shapes: [
      ...appWindow(48, 18, 224, 164),
      box(62, 50, 196, 26, 7, white(0.6)),
      box(62, 82, 196, 26, 7, white(0.6)),
      box(62, 114, 196, 26, 7, white(0.6)),
      box(62, 146, 196, 26, 7, white(0.6)),
      bar(74, 59.5, 70),
      bar(74, 91.5, 54),
      bar(74, 123.5, 82),
      bar(74, 155.5, 46),
      box(218, 56, 30, 14, 7, ink(0.25)),
      dot(225, 63, 5, '#fff'),
      box(218, 88, 30, 14, 7, ink(0.82)),
      dot(241, 95, 5, '#fff'),
      box(218, 120, 30, 14, 7, ink(0.25)),
      dot(225, 127, 5, '#fff'),
      box(218, 152, 30, 14, 7, ink(0.25)),
      dot(225, 159, 5, '#fff'),
    ],
  },
}

/**
 * Finds a pick's key art by its slug (the last part of its address): the gradient it stands on and the shapes of its
 * drawing.
 *
 * `PickArt.astro` calls it while a page renders, for the tiles of the Galleries page and the band of a pick's page.
 *
 * @param slug - The pick's slug, such as `data-tables`.
 * @returns The drawing; `null` for a pick that has none yet, which then shows its gradient alone.
 *
 * @example
 * ```ts
 * pickArtOf('data-tables')?.ground // => 'sky'
 * ```
 */
export function pickArtOf(slug: string): PickArtDrawing | null {
  return PICK_ART[slug] ?? null
}

/**
 * Lists the slugs of the picks that have key art, so that a test can hold every pick of the site to having one.
 *
 * @returns The slugs, in the order they are drawn above.
 *
 * @example
 * ```ts
 * pickArtSlugs().includes('pricing-pages') // => true
 * ```
 */
export function pickArtSlugs(): string[] {
  return Object.keys(PICK_ART)
}
