import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readCustomProperty } from './lib/custom-property.ts'
import { specimenWindowOf } from './lib/specimen-window.ts'
import { ownStyleRules } from './style-sheets.ts'

/** A row of a token table in DESIGN.md: the token and its value, each in backticks, in the first two cells. */
const TOKEN_ROW = /^\|\s*`(?<token>--[\w-]+)`\s*\|\s*`(?<value>[^`]+)`\s*\|/gmu

/** A time a style sheet takes from the theme: one of its durations or delays, by its token. */
const TIME_TOKEN = /var\((--(?:dur|delay)-[\w-]+)\)/gu

/**
 * Writes the theme's durations and delays out in style sheets that take them by their tokens, so that a time can be
 * read where a declaration uses it.
 *
 * @param styleSheets - The text of the style sheets to read.
 * @param themeStylesheet - The text of theme.css, which declares the tokens.
 * @returns The style sheets, each `var(--dur-…)` and `var(--delay-…)` replaced by its value.
 */
function withTimesWrittenOut(
  styleSheets: string,
  themeStylesheet: string,
): string {
  return styleSheets.replaceAll(TIME_TOKEN, (_reference, token: string) =>
    readCustomProperty(themeStylesheet, `--${token.slice(2)}`),
  )
}

test('DESIGN.md lists the colour values that theme.css declares', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )
  const colourTokens = [
    '--bg',
    '--fg',
    '--fg-2',
    '--fg-3',
    '--line',
    '--line-2',
    '--s1',
    '--s2',
    '--s3',
    '--s4',
    '--ok',
    '--no',
  ] as const

  // Act
  const documentedValues = new Map(
    [...designDocument.matchAll(TOKEN_ROW)].map((row) => [
      row.groups?.token,
      row.groups?.value,
    ]),
  )
  const documentedColours = colourTokens.map((token) => [
    token,
    documentedValues.get(token),
  ])
  const themeColours = colourTokens.map((token) => [
    token,
    readCustomProperty(themeStylesheet, token),
  ])

  // Assert
  expect(documentedColours).toEqual(themeColours)
})

test('DESIGN.md lists the radii that theme.css declares', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )
  const radiusTokens = [
    '--r-media',
    '--r-card',
    '--r-panel',
    '--r-pill',
  ] as const

  // Act
  const documentedValues = new Map(
    [...designDocument.matchAll(TOKEN_ROW)].map((row) => [
      row.groups?.token,
      row.groups?.value,
    ]),
  )
  const documentedRadii = radiusTokens.map((token) => [
    token,
    documentedValues.get(token),
  ])
  const themeRadii = radiusTokens.map((token) => [
    token,
    readCustomProperty(themeStylesheet, token),
  ])

  // Assert
  expect(documentedRadii).toEqual(themeRadii)
})

test('DESIGN.md gives the heights from which the whole stage is in the first screen that entry-page.css budgets for it, for each window a variant runs in, without a touch screen, on a laptop with one and on a tablet', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const entryStylesheet = readFileSync(
    new URL('./features/entry/entry-page.css', import.meta.url),
    'utf8',
  )

  // Act
  const stageTopsPx = [
    ...entryStylesheet.matchAll(/--first-screen-top: (?<px>\d+)px;/gu),
  ].map((found) => Number(found.groups?.px))
  const labelStripsPx = [
    ...entryStylesheet.matchAll(/--stage-label-strip: (?<px>\d+)px;/gu),
  ].map((found) => Number(found.groups?.px))
  // The heights of the two windows a variant runs in: a web or desktop one, and a mobile one
  const windowHeightsPx = [
    specimenWindowOf('web').heightPx,
    specimenWindowOf('mobile').heightPx,
  ]
  // The document's lines break anywhere: any run of white space stands between two words
  const documentedHeightsPx = [
    ...designDocument.matchAll(
      /\b[Aa]t\s+1280\s+by\s+(?<px>\d+)\s+and\s+above/gu,
    ),
    ...designDocument.matchAll(
      /the\s+whole\s+stage\s+is\s+in\s+the\s+first\s+screen\s+from\s+(?<px>\d+)px\s+high/gu,
    ),
  ].map((found) => Number(found.groups?.px))
  const documentedViewsUnderStripPx = [
    ...designDocument.matchAll(
      /the\s+view\s+is\s+(?<view>\d+)px\s+high\s+\(the\s+(?<window>\d+)px\s+window\s+under\s+the\s+label's\s+strip\)/gu,
    ),
  ].map((found) => [Number(found.groups?.view), Number(found.groups?.window)])

  // Assert
  // The stage's top without a touch screen and with one, whose targets above the stage are taller, the label's strip,
  // and the windows' heights
  expect([stageTopsPx, labelStripsPx, windowHeightsPx]).toEqual([
    [374, 431],
    [60],
    [576, 844],
  ])
  // Each the stage's top, the strip where there is one, and the window: the 1024 by 576 one scaled to the narrowest
  // stage beside the Prompt (615px wide, 346px high) under a fine primary pointer, at its own height under a coarse
  // one; the 390 by 844 one, narrower than any stage beside the Prompt, at its own height under both
  expect(documentedHeightsPx).toEqual([
    374 + 346,
    431 + 60 + 346,
    431 + 60 + 576,
    374 + 844,
    431 + 60 + 844,
  ])
  // The view under the label's strip of a touch screen, for each window
  expect(documentedViewsUnderStripPx).toEqual([
    [60 + 576, 576],
    [60 + 844, 844],
  ])
})

test("DESIGN.md gives the arrival that the style sheets draw, each block over 620ms and none later than 380ms, so that a page's last row or section is in place within the second", () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )
  const stylesheets = withTimesWrittenOut(
    [
      themeStylesheet,
      readFileSync(
        new URL('./features/entry/entry-page.css', import.meta.url),
        'utf8',
      ),
    ].join('\n'),
    themeStylesheet,
  )

  // Act
  // Each arrival the style sheets draw, its duration and its delay, which may run over several lines
  const arrivals = [
    ...stylesheets.matchAll(
      /animation:\s*(?<duration>\d+)ms\s+var\(--ease-out\)\s+(?<delay>[^;]+?)\s+backwards\s+site-arrive;/gu,
    ),
  ]
  const arrivalsMs = arrivals.map((found) => Number(found.groups?.duration))
  const delays = [
    ...arrivals.map((found) => found.groups?.delay ?? ''),
    ...[...stylesheets.matchAll(/animation-delay:\s*(?<delay>[^;]+);/gu)].map(
      (found) => found.groups?.delay ?? '',
    ),
  ]
  // The latest a delay lets a block start: a time, or the time a min() starts with; any other delay has no latest
  const latestStartMs = Math.max(
    ...delays.map((delay) => {
      const latest =
        /^(?<ms>\d+)ms$/u.exec(delay) ??
        /^min\(\s*(?<ms>\d+)ms\s*,/u.exec(delay)
      return Number(latest?.groups?.ms ?? Infinity)
    }),
  )
  // The document's lines break anywhere: any run of white space stands between two words
  const documentedArrivalMs = Number(
    /each\s+over\s+(?<ms>\d+)ms/u.exec(designDocument)?.groups?.ms,
  )
  const documentedLatestStartMs = Number(
    /none\s+starts\s+later\s+than\s+(?<ms>\d+)ms/u.exec(designDocument)?.groups
      ?.ms,
  )
  const givesTheSecond = /a\s+page\s+has\s+arrived\s+within\s+a\s+second/u.test(
    designDocument,
  )

  // Assert
  // Every arrival takes 620ms and starts by 380ms at the latest, as the document says
  expect([arrivalsMs, latestStartMs]).toEqual([[620, 620, 620], 380])
  expect([documentedArrivalMs, documentedLatestStartMs]).toEqual([
    arrivalsMs[0],
    latestStartMs,
  ])
  // Together they end within the second the document gives a page
  expect([givesTheSecond, latestStartMs + 620 <= 1000]).toEqual([true, true])
})

test("DESIGN.md names every time the site's own motion takes and the easings it runs on, as the style sheets and the stage's switch declare them", () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const styleSheets = withTimesWrittenOut(
    [
      './theme.css',
      './features/entry/entry-page.css',
      './features/indexes/LinkRows.astro',
    ]
      .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'))
      .join('\n'),
    readFileSync(new URL('./theme.css', import.meta.url), 'utf8'),
  )
  const stageSwitch = readFileSync(
    new URL('./features/entry/stage/live-switch.ts', import.meta.url),
    'utf8',
  )

  // Act
  // Each movement a style sheet declares: an animation is one, a transition one for each property it names
  const movements = [
    ...styleSheets.matchAll(
      /(?<![\w-])(?<kind>animation|animation-duration|transition):\s*(?<value>[^;]+);/gu,
    ),
  ].flatMap((found) =>
    found.groups?.kind === 'transition'
      ? (found.groups.value?.split(',') ?? [])
      : [found.groups?.value ?? ''],
  )
  // The first time a movement gives is how long it takes; one of no length (a switch, or reduced motion) is none
  const styleSheetTimesMs = movements.flatMap((movement) => {
    const time = /(?<![\w.-])(?<amount>\d*\.?\d+)(?<unit>ms|s)\b/u.exec(
      movement,
    )
    const timeMs =
      Number(time?.groups?.amount) * (time?.groups?.unit === 's' ? 1000 : 1)
    return timeMs >= 1 ? [timeMs] : []
  })
  const switchTimesMs = [
    ...stageSwitch.matchAll(/(?:_DURATION_MS = |duration: )(?<ms>\d+)/gu),
  ].map((found) => Number(found.groups?.ms))
  const timesMs = [
    ...new Set([...styleSheetTimesMs, ...switchTimesMs]),
  ].toSorted((earlier, later) => earlier - later)
  const easings = [
    ...new Set(
      movements.flatMap(
        (movement) =>
          /var\(--ease-out\)|cubic-bezier\([^)]*\)|(?<![\w-])(?:ease-in-out|ease-out|ease-in|ease|linear)(?![\w-])/u.exec(
            movement,
          ) ?? [],
      ),
    ),
  ].toSorted()
  // The section on motion and the principle that leads to it: the document's lines break anywhere
  const motionText = designDocument.replaceAll(/\s+/gu, ' ')
  const unnamedTimesMs = timesMs.filter(
    (timeMs) => !motionText.includes(`${timeMs}ms`),
  )

  // Assert
  expect(timesMs).toEqual([
    150, 160, 180, 200, 240, 260, 320, 360, 440, 460, 480, 620,
  ])
  expect(unnamedTimesMs).toEqual([])
  expect(easings).toEqual(['ease-out', 'linear', 'var(--ease-out)'])
  expect(
    readCustomProperty(
      readFileSync(new URL('./theme.css', import.meta.url), 'utf8'),
      '--ease-out',
    ),
  ).toBe('cubic-bezier(0.16, 1, 0.3, 1)')
  expect(motionText).toContain(
    "A movement runs on `--ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`; a fade of opacity or colour on the browser's `ease-out`",
  )
})

test('DESIGN.md lists each size of type, each step of the spacing scale and each time that theme.css declares, with its value, and none that theme.css lacks', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  ).replaceAll(/\/\*[\s\S]*?\*\//gu, '')
  const tokenOfAScale = /^--(?:type|space|dur|delay)-/u

  // Act
  const declared = [
    ...themeStylesheet.matchAll(
      /^\s*(?<token>--[\w-]+):\s*(?<value>[^;]+);/gmu,
    ),
  ]
    .filter((declaration) =>
      tokenOfAScale.test(declaration.groups?.token ?? ''),
    )
    .map(
      (declaration) =>
        `${declaration.groups?.token}: ${declaration.groups?.value}`,
    )
  const documented = [...designDocument.matchAll(TOKEN_ROW)]
    .filter((row) => tokenOfAScale.test(row.groups?.token ?? ''))
    .map((row) => `${row.groups?.token}: ${row.groups?.value}`)
  const declaredButNotDocumented = declared.filter(
    (token) => !documented.includes(token),
  )
  const documentedButNotDeclared = documented.filter(
    (token) => !declared.includes(token),
  )

  // Assert
  // Eleven sizes of type, sixteen steps of spacing, eleven durations and five delays
  expect(declared).toHaveLength(43)
  expect(declaredButNotDocumented).toEqual([])
  expect(documentedButNotDeclared).toEqual([])
})

test('DESIGN.md gives the top bar the height that theme.css declares as --header-height, 4rem, and a single movement the shortest and the longest time of the theme', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  ).replaceAll(/\s+/gu, ' ')
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )

  // Act
  const headerHeight = readCustomProperty(themeStylesheet, '--header-height')
  const shortest = readCustomProperty(themeStylesheet, '--dur-hint')
  const longest = readCustomProperty(themeStylesheet, '--dur-arrive')

  // Assert
  expect([headerHeight, shortest, longest]).toEqual(['4rem', '150ms', '620ms'])
  expect(designDocument).toContain(
    'as high as `--header-height` says: 4rem, 64px',
  )
  expect(designDocument).toContain('a single movement takes 150 to 620ms')
})

test('DESIGN.md lists exactly the tokens that the comparisons check', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )

  // Act
  const documentedTokens = [...designDocument.matchAll(TOKEN_ROW)].map(
    (row) => row.groups?.token,
  )

  // Assert
  expect(documentedTokens).toEqual([
    '--bg',
    '--fg',
    '--fg-2',
    '--fg-3',
    '--line',
    '--line-2',
    '--s1',
    '--s2',
    '--s3',
    '--s4',
    '--ok',
    '--no',
    '--type-display',
    '--type-heading-2',
    '--type-doc-title',
    '--type-heading-3',
    '--type-doc-part',
    '--type-heading-4',
    '--type-site-name',
    '--type-lead',
    '--type-compact',
    '--type-ui',
    '--type-label',
    '--space-2',
    '--space-4',
    '--space-6',
    '--space-8',
    '--space-10',
    '--space-12',
    '--space-14',
    '--space-16',
    '--space-20',
    '--space-24',
    '--space-32',
    '--space-40',
    '--space-48',
    '--space-56',
    '--space-64',
    '--space-96',
    '--r-media',
    '--r-card',
    '--r-panel',
    '--r-pill',
    '--dur-hint',
    '--dur-leave',
    '--dur-answer',
    '--dur-fade',
    '--dur-slide',
    '--dur-draw',
    '--dur-pulse',
    '--dur-switch',
    '--dur-move',
    '--dur-arrive',
    '--dur-none',
    '--delay-first',
    '--delay-step',
    '--delay-last',
    '--delay-behind',
    '--delay-tick',
  ])
})

test('DESIGN.md states the browser’s own surfaces as theme.css draws them: selected text, the caret, the scrollbars, the place of an underline and numerals of one width', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  ).replaceAll(/\s+/gu, ' ')
  const surfaceProperties = [
    'background',
    'color',
    'caret-color',
    'scrollbar-color',
    'text-underline-offset',
    'font-variant-numeric',
  ]
  const surfaceSelectors = [
    '::selection',
    ':root',
    ':root, .prose :where(a)',
    ':where(table, time, kbd, [data-numerals])',
  ]

  // Act
  const surfaces = ownStyleRules()
    .filter(
      ({ file, selector }) =>
        file === 'theme.css' && surfaceSelectors.includes(selector),
    )
    .flatMap(({ selector, declarations }) =>
      declarations
        .filter(({ property }) => surfaceProperties.includes(property))
        .map(({ property, value }) => `${selector} { ${property}: ${value} }`),
    )

  // Assert
  expect(surfaces).toEqual([
    ':root { caret-color: var(--fg) }',
    ':root { scrollbar-color: var(--line-2) transparent }',
    ':root, .prose :where(a) { text-underline-offset: 3px }',
    ':where(table, time, kbd, [data-numerals]) { font-variant-numeric: tabular-nums }',
    '::selection { background: var(--fg) }',
    '::selection { color: var(--bg) }',
  ])
  expect(designDocument).toContain(
    '**Selected text**: black on white (`--bg` on `--fg`)',
  )
  expect(designDocument).toContain('**The caret** of a field: white (`--fg`)')
  expect(designDocument).toContain(
    '**Scrollbars**: a thumb of `--line-2` on no track',
  )
  expect(designDocument).toContain('**Underlines** stand 3px under their words')
  expect(designDocument).toContain(
    '**Numerals** have one width (tabular) where numbers stand under one another or change in place',
  )
})

test('DESIGN.md describes each piece the design review added: the Prompt block, the "Not the same as" line, the fixed copy control, the full-screen menu, the double focus ring and the still with "Play" or "Try again"', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  ).replaceAll(/\s+/gu, ' ')
  const descriptions = [
    'A Prompt is set in Geist Mono at 16px in a block of its own, with a small dark "Copy"',
    '"Not the same as" with one to three near entries, each linked with its difference in a few words',
    'the copy control is fixed 16px above the bottom of the screen, never wider than 448px',
    'which opens the full-screen menu: it covers the whole window under the top bar, edge to edge',
    'The focus mark is a double ring: 2px of black against the element, then 2px of white.',
    'The still shows first, and the whole pattern is in it at every screen, never cropped',
    'a variant that moves by itself waits for "Play"',
    '"Could not load", "Try again", "Open in a new tab"',
  ]

  // Act
  const missingDescriptions = descriptions.filter(
    (description) => !designDocument.includes(description),
  )

  // Assert
  expect(missingDescriptions).toEqual([])
})
