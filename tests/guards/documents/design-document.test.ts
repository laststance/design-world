import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { MIN_FRAME_SCALE } from '../../../features/entry/stage/frame-layout.ts'
import { readCustomProperty } from '../../../lib/custom-property.ts'
import { specimenWindowOf } from '../../../lib/specimen-window.ts'
import { ownStyleRules } from '../styles/style-sheets.ts'

/** A row of a token table in DESIGN.md: the token and its value, each in backticks, in the first two cells. */
const TOKEN_ROW = /^\|\s*`(?<token>--[\w-]+)`\s*\|\s*`(?<value>[^`]+)`\s*\|/gmu

/**
 * A row of DESIGN.md's type table: the step's token and size, each in backticks, its name, its line height, its
 * tracking and its weight.
 */
const TYPE_ROW =
  /^\|\s*`(?<token>--type-[\w-]+)`\s*\|\s*`(?<size>[^`]+)`\s*\|\s*(?<step>[^|]+?)\s*\|\s*(?<lineHeight>[^|]+?)\s*\|\s*(?<tracking>[^|]+?)\s*\|\s*(?<weight>[^|]+?)\s*\|/gmu

/** The steps of the type scale that set a heading: each has one line height and one tracking. */
const HEADING_STEP =
  /^var\((?<token>--type-(?:display|heading-2|doc-title|heading-3|doc-part|heading-4))\)$/u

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
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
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
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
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

test('DESIGN.md gives the image outline the values that theme.css declares, pure white at 10% and at 30% under a pointer, and names the rule that every still drawn as a picture has the outline', () => {
  // Arrange
  const designFile = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const designDocument = designFile.replaceAll(/\s+/gu, ' ')
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )
  const tokens = ['--image-outline', '--image-outline-hover'] as const

  // Act
  const documentedValues = new Map(
    [...designFile.matchAll(TOKEN_ROW)].map((row) => [
      row.groups?.token,
      row.groups?.value,
    ]),
  )
  const documented = tokens.map(
    (token) => `${token}: ${documentedValues.get(token)}`,
  )
  const declared = tokens.map(
    (token) => `${token}: ${readCustomProperty(themeStylesheet, token)}`,
  )

  // Assert
  expect(declared).toEqual([
    '--image-outline: oklch(1 0 0 / 0.1)',
    '--image-outline-hover: oklch(1 0 0 / 0.3)',
  ])
  expect(documented).toEqual(declared)
  expect(designDocument).toContain(
    'Every still drawn as a picture has the image outline',
  )
})

test('DESIGN.md gives the press the values that theme.css declares: a shade of 0.82 and a give of 0.96, and says that the shade shows under reduced motion too', () => {
  // Arrange
  const designFile = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const designDocument = designFile.replaceAll(/\s+/gu, ' ')
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )

  // Act
  // The table's rows are lines, which the document's one-line copy has lost
  const documentedValues = new Map(
    [...designFile.matchAll(TOKEN_ROW)].map((row) => [
      row.groups?.token,
      row.groups?.value,
    ]),
  )
  const themeValues = (['--press-brightness', '--press-scale'] as const).map(
    (token) => `${token}: ${readCustomProperty(themeStylesheet, token)}`,
  )
  const documentedFeedback = (
    ['--press-brightness', '--press-scale'] as const
  ).map((token) => `${token}: ${documentedValues.get(token)}`)

  // Assert
  expect(themeValues).toEqual([
    '--press-brightness: 0.82',
    '--press-scale: 0.96',
  ])
  expect(documentedFeedback).toEqual(themeValues)
  expect(designDocument).toContain(
    'The shade is the static cue: it stands outside the motion block and every reader sees it, under reduced motion too',
  )
  expect(designDocument).toContain(
    "every `:hover` rule of the site's own style sheets stands under `@media (hover: hover)`",
  )
})

test('DESIGN.md gives the stage the floor of its scale and the widths that entry-page.css and frame-layout.ts write: 0.85, 870.4px of a 1024px window, 1156px for the stage beside its side column, and a 60px label strip', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  ).replaceAll(/\s+/gu, ' ')
  const entryStylesheet = readFileSync(
    new URL('../../../features/entry/entry-page.css', import.meta.url),
    'utf8',
  )
  const webWindowWidthPx = specimenWindowOf('web').widthPx

  // Act
  // The width under which the stage shows its window unscaled, and the width of the first screen's frame from which the
  // stage and the side column stand beside each other
  const unscaledUnderPx = [
    ...entryStylesheet.matchAll(
      /@container entry-stage \(width < (?<px>[\d.]+)px\)/gu,
    ),
  ].map((found) => Number(found.groups?.px))
  // The side column's own two columns start at 640px; the stage and the side column stand beside each other from more
  const besideFromPx = [
    ...entryStylesheet.matchAll(
      /@container first-screen \(min-width: (?<px>[\d.]+)px\)/gu,
    ),
  ]
    .map((found) => Number(found.groups?.px))
    .filter((px) => px > 1000)
  const labelStripsPx = [
    ...entryStylesheet.matchAll(/--stage-label-strip: (?<px>\d+)px;/gu),
  ].map((found) => Number(found.groups?.px))
  const sideColumnMinPx = Number(
    /minmax\(872px, 1fr\) minmax\((?<px>\d+)px, 28%\)/u.exec(entryStylesheet)
      ?.groups?.px,
  )

  // Assert
  // The floor, the width it gives a 1024px window, and the least width of the stage and of the column beside it
  expect(MIN_FRAME_SCALE).toBe(0.85)
  expect(MIN_FRAME_SCALE * webWindowWidthPx).toBeCloseTo(870.4, 5)
  expect(unscaledUnderPx).toEqual([870.4])
  expect(
    besideFromPx.map((px) => Math.abs(px - (872 + sideColumnMinPx + 24))),
  ).toEqual(besideFromPx.map(() => expect.closeTo(0, 5)))
  expect(besideFromPx.length).toBeGreaterThan(0)
  expect(labelStripsPx).toEqual([60])
  // DESIGN.md says each of them, in the words the test reads: its lines break anywhere
  expect(designDocument).toContain('never below 0.85')
  expect(designDocument).toContain('narrower than 870.4px (0.85 of 1024px)')
  expect(designDocument).toContain(
    'at least 1156px wide: 872px for a stage that keeps 0.85 of a 1024px window (870.4px, and a little more, so that no rounding takes it under), 260px for the side column and 24px between',
  )
  expect(designDocument).toContain("the label's strip (60px)")
  // A phone's stage starts high: the view starts no lower than 560px at 390 by 844
  expect(designDocument).toContain(
    "at 390 by 844 the stage's view starts no lower than 560px for every entry",
  )
})

test("DESIGN.md gives the arrival that the style sheets draw, each block over 620ms and none later than 380ms, so that a page's last row or section is in place within the second", () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )
  const stylesheets = withTimesWrittenOut(
    [
      themeStylesheet,
      readFileSync(
        new URL('../../../features/entry/entry-page.css', import.meta.url),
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
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const styleSheets = withTimesWrittenOut(
    [
      '../../../theme.css',
      '../../../features/entry/entry-page.css',
      '../../../features/indexes/LinkRows.astro',
    ]
      .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'))
      .join('\n'),
    readFileSync(new URL('../../../theme.css', import.meta.url), 'utf8'),
  )
  const stageSwitch = readFileSync(
    new URL('../../../features/entry/stage/live-switch.ts', import.meta.url),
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
  expect(timesMs).toEqual([150, 160, 180, 200, 240, 480, 620])
  expect(unnamedTimesMs).toEqual([])
  expect(easings).toEqual(['ease-out', 'linear', 'var(--ease-out)'])
  expect(
    readCustomProperty(
      readFileSync(new URL('../../../theme.css', import.meta.url), 'utf8'),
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
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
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
  // Eleven sizes of type, fifteen steps of spacing, eight durations and five delays
  expect(declared).toHaveLength(39)
  expect(declaredButNotDocumented).toEqual([])
  expect(documentedButNotDeclared).toEqual([])
})

test('DESIGN.md gives the top bar the height that theme.css declares as --header-height, 4rem, and a single movement the shortest and the longest time of the theme', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  ).replaceAll(/\s+/gu, ' ')
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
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

test('DESIGN.md gives the measure that theme.css declares as --measure: 512px, at most 75 characters of 17px text to a line', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )

  // Act
  const declared = readCustomProperty(themeStylesheet, '--measure')
  const documented = [...designDocument.matchAll(TOKEN_ROW)].find(
    (row) => row.groups?.token === '--measure',
  )?.groups?.value

  // Assert
  expect([declared, documented]).toEqual(['512px', '512px'])
  expect(designDocument.replaceAll(/\s+/gu, ' ')).toContain(
    'A run of text to read stands at most 75 characters to a line',
  )
})

test('DESIGN.md gives the smallest target of a mouse that theme.css declares as --hit-mouse: 40px each way, which the pill, a row of the page tree and a link of the frame reach', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )

  // Act
  const declared = readCustomProperty(themeStylesheet, '--hit-mouse')
  const documented = [...designDocument.matchAll(TOKEN_ROW)].find(
    (row) => row.groups?.token === '--hit-mouse',
  )?.groups?.value

  // Assert
  expect([declared, documented]).toEqual(['40px', '40px'])
  expect(designDocument.replaceAll(/\s+/gu, ' ')).toContain(
    'With a mouse: a pill, a row of the page tree, a link of the frame, a row of the rail',
  )
})

test('DESIGN.md lists exactly the tokens that the comparisons check', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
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
    '--image-outline',
    '--image-outline-hover',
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
    '--measure',
    '--hit-mouse',
    '--r-media',
    '--r-card',
    '--r-panel',
    '--r-pill',
    '--press-brightness',
    '--press-scale',
    '--dur-hint',
    '--dur-leave',
    '--dur-answer',
    '--dur-fade',
    '--dur-switch',
    '--dur-move',
    '--dur-arrive',
    '--dur-none',
    '--delay-first',
    '--delay-step',
    '--delay-last',
    '--delay-behind',
    '--delay-title',
  ])
})

test('DESIGN.md states the browser’s own surfaces as theme.css draws them: selected text, the caret, the scrollbars, the place of an underline and numerals of one width', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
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

test('DESIGN.md describes each piece the design review added: the Used for text, the "Not the same as" line, the stacked side column, the full-screen menu, the double focus ring and the still with "Play" or "Try again"', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  ).replaceAll(/\s+/gu, ' ')
  const descriptions = [
    'What the entry is used for is set there, under its label "Used for" (14px, the second grey), at the reading step (17px) in the text colour',
    '"Not the same as" with one to three near entries, each a row (its title, which leads to the entry, and its difference in a few words; the whole row is the target)',
    'Narrower, the stage takes the whole column and Used for and the checks stand under it',
    'Nothing on the first screen is fixed to the screen.',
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

test('the type scale is the design’s: 64 px set solid at -0.03em, 48 px on a line of 1.16, 30 px on 1.2, 22 px, 17 px on 1.65 for reading and 14 px on 1.4 for the interface, each heading in weight 500', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )
  const stepsOfTheDesign = [
    '--type-display',
    '--type-heading-2',
    '--type-heading-3',
    '--type-heading-4',
    '--type-lead',
    '--type-ui',
  ] as const

  // Act
  const sizesOfTheTheme = stepsOfTheDesign.map(
    (token) => `${token}: ${readCustomProperty(themeStylesheet, token)}`,
  )
  const stepsAsDocumented = [...designDocument.matchAll(TYPE_ROW)]
    .map((row) => row.groups)
    .filter((step) => step !== undefined)
    .filter((step) => stepsOfTheDesign.some((token) => token === step.token))
    .map((step) =>
      [step.token, step.size, step.lineHeight, step.tracking, step.weight].join(
        ' | ',
      ),
    )

  // Assert
  expect(sizesOfTheTheme).toEqual([
    '--type-display: 64px',
    '--type-heading-2: 48px',
    '--type-heading-3: 30px',
    '--type-heading-4: 22px',
    '--type-lead: 17px',
    '--type-ui: 14px',
  ])
  expect(stepsAsDocumented).toEqual([
    '--type-display | 64px | 1 | -0.03em | 500',
    '--type-heading-2 | 48px | 1.16 | -0.03em | 500',
    '--type-heading-3 | 30px | 1.2 | -0.02em | 500',
    '--type-heading-4 | 22px | 1.3 | -0.015em | 500',
    '--type-lead | 17px | 1.65 for reading, 1.4 for a small heading | -0.01em on an entry page, none elsewhere | 400',
    "--type-ui | 14px | 1.4; 1.5 to 1.6 for labels and meta lines; 1 in a pill | The page's | 400",
  ])
})

test('a heading of the site’s own style sheets that is set at a step of the type scale takes that step’s line height and tracking as DESIGN.md lists them', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const typeOfStep = new Map(
    [...designDocument.matchAll(TYPE_ROW)].map((row) => [
      row.groups?.token,
      `line-height: ${row.groups?.lineHeight}; letter-spacing: ${row.groups?.tracking}`,
    ]),
  )

  // Act
  const headings = ownStyleRules().flatMap(
    ({ file, selector, declarations }) => {
      const valueOf = (property: string): string | undefined =>
        declarations.find((declaration) => declaration.property === property)
          ?.value
      const step = HEADING_STEP.exec(valueOf('font-size') ?? '')?.groups?.token
      // A rule that sets no heading step's size is no heading of the scale
      return step === undefined
        ? []
        : [
            {
              where: `${file}: ${selector} at ${step}`,
              typeAsSet: `line-height: ${valueOf('line-height')}; letter-spacing: ${valueOf('letter-spacing')}`,
              typeOfItsStep: typeOfStep.get(step),
            },
          ]
    },
  )
  const headingsOffTheirStep = headings
    .filter(({ typeAsSet, typeOfItsStep }) => typeAsSet !== typeOfItsStep)
    .map(({ where, typeAsSet }) => `${where} has ${typeAsSet}`)

  // Assert
  // By name: git lists a file it does not track yet apart from the others, so the order found is no fact of the styles
  expect(headings.map(({ where }) => where).toSorted()).toEqual([
    'components/SectionLinks.astro: .menu a at --type-heading-4',
    'features/decision/decision-page.css: [data-decision-page] .decision-choose h2 at --type-heading-4',
    'features/entry/entry-decisions.css: [data-entry-page] .entry-decision h3 at --type-heading-4',
    'features/entry/entry-page.css: [data-entry-page] .entry-section-head h2 at --type-doc-part',
    'features/entry/entry-page.css: [data-entry-page] .entry-variant h3 at --type-heading-4',
    'features/exhibition/exhibition-page.css: .exhibitions-index .exhibitions-heading at --type-doc-title',
    'features/exhibition/exhibition-page.css: :is(.exhibitions-index, .exhibition-page) .exhibition-tile-lead .exhibition-tile-title at --type-heading-3',
    'features/exhibition/exhibition-page.css: [data-exhibition-page] .exhibition-more h2 at --type-doc-part',
    'features/exhibition/exhibition-page.css: [data-exhibition-page] .exhibition-piece-title at --type-heading-4',
    'features/exhibition/exhibition-page.css: [data-exhibition-page] .exhibition-title at --type-doc-title',
    'features/exhibition/exhibition-page.css: [data-exhibition-page] .exhibition-title at --type-heading-2',
    'features/home/home-parts.css: [data-home-parts] .home-caption-name at --type-heading-4',
    'features/home/home.css: [data-home-page] .home-example-name at --type-heading-4',
    'features/indexes/a-to-z.css: [data-a-to-z-page] .a-to-z-group h2 at --type-heading-3',
    'features/indexes/atlas.css: [data-atlas-page] .atlas-tile-link at --type-heading-4',
    'features/indexes/atlas.css: [data-atlas-page] .reading-path-job at --type-heading-4',
    'features/indexes/decisions-index.css: [data-decisions-page] .decisions-title at --type-heading-4',
    'features/indexes/index-page.css: [data-index-page] .index-section-title at --type-doc-part',
    'features/page-opening/page-opening.css: [data-page-opening] .page-title at --type-display',
    'features/page-opening/page-opening.css: [data-page-opening] .page-title at --type-doc-title',
    'features/system/systems-index.css: [data-systems-index] .systems-grid h2 at --type-heading-4',
    'theme.css: .prose :where(h1) at --type-doc-title',
    'theme.css: .prose :where(h2) at --type-doc-part',
  ])
  expect(headingsOffTheirStep).toEqual([])
})

test('DESIGN.md records the terms of the two typefaces the site serves, the SIL Open Font License 1.1, as the installed font packages state them at the versions it names', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )
  const fontPackages = ['@fontsource/albert-sans', '@fontsource/geist-mono']

  // Act
  const installedPackages = fontPackages.map((name) => {
    const manifest: unknown = JSON.parse(
      readFileSync(
        new URL(`../../../node_modules/${name}/package.json`, import.meta.url),
        'utf8',
      ),
    )
    return `${name} ${String(Reflect.get(Object(manifest), 'version'))} ${String(Reflect.get(Object(manifest), 'license'))}`
  })
  const termsAsRecorded = [
    '| Text, headings | Albert Sans | 400, 400 italic, 500, 600, Latin | `@fontsource/albert-sans` 5.3.1, with `tnum` added (`fonts/albert-sans/`) |',
    '| Code           | Geist Mono  | 400, 500, Latin                  | `@fontsource/geist-mono` 5.3.1                                            |',
    '- **Albert Sans**: SIL Open Font License 1.1 (`OFL-1.1`).',
    '- **Geist Mono**: SIL Open Font License 1.1 (`OFL-1.1`).',
    'The OFL lets the site use, bundle and serve both fonts.',
  ].filter((line) => designDocument.includes(line))

  // Assert
  expect(installedPackages).toEqual([
    '@fontsource/albert-sans 5.3.1 OFL-1.1',
    '@fontsource/geist-mono 5.3.1 OFL-1.1',
  ])
  expect(termsAsRecorded).toEqual([
    '| Text, headings | Albert Sans | 400, 400 italic, 500, 600, Latin | `@fontsource/albert-sans` 5.3.1, with `tnum` added (`fonts/albert-sans/`) |',
    '| Code           | Geist Mono  | 400, 500, Latin                  | `@fontsource/geist-mono` 5.3.1                                            |',
    '- **Albert Sans**: SIL Open Font License 1.1 (`OFL-1.1`).',
    '- **Geist Mono**: SIL Open Font License 1.1 (`OFL-1.1`).',
    'The OFL lets the site use, bundle and serve both fonts.',
  ])
})

// protects=the page's main action is the one white pill, black words on the text colour, falling to the second grey only
// where a pointer hovers; fails_when=the white pill is drawn with another ground or words, or answers a hover on a touch
// screen; no_claim=the number of white controls on a page is counted in a browser (tests/site/shell.spec.ts)
test('the white pill is the text colour with the ground’s colour as its words, and answers a pointer only where one hovers', () => {
  // Arrange
  const rules = ownStyleRules().filter(({ selector }) =>
    selector.startsWith('.pill.pill-main'),
  )

  // Act
  const white = rules.find(({ selector }) => selector === '.pill.pill-main')
  const hovered = rules.find(
    ({ selector }) => selector === '.pill.pill-main:hover',
  )

  // Assert
  expect(white?.declarations).toEqual([
    { property: 'background', value: 'var(--fg)' },
    { property: 'color', value: 'var(--bg)' },
  ])
  expect(hovered?.conditions).toEqual(['@media (hover: hover)'])
  expect(hovered?.declarations).toEqual([
    { property: 'background', value: 'var(--fg-2)' },
  ])
})
