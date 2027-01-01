import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readCustomProperty } from '../../../lib/custom-property.ts'

import { ownStyleRules } from './style-sheets.ts'

test('every :hover rule of the site’s own style sheets stands under @media (hover: hover), so that a tap on a touch screen leaves nothing lit', () => {
  // Arrange
  const standsUnderHover = (conditions: readonly string[]): boolean =>
    conditions.some(
      (condition) =>
        condition.startsWith('@media ') &&
        !/\bnot\b/u.test(condition) &&
        condition.includes('(hover: hover)'),
    )

  // Act
  const hoverRules = ownStyleRules().filter(({ selector }) =>
    selector.includes(':hover'),
  )
  const hoverRulesOutsideHover = hoverRules
    .filter(({ conditions }) => !standsUnderHover(conditions))
    .map(({ file, selector }) => `${file}: ${selector}`)

  // Assert
  // A scan that read no style sheet would pass on nothing
  expect(hoverRules.length).toBeGreaterThan(10)
  expect(hoverRulesOutsideHover).toEqual([])
})

test('a press shows for every reader: the shade of a pressed control stands outside prefers-reduced-motion: no-preference, its give inside, and both take their values from the tokens', () => {
  // Arrange
  const pressedRules = ownStyleRules().filter(({ selector }) =>
    selector.includes(':active'),
  )
  const declarationsOf = (
    property: string,
  ): { file: string; value: string; isUnderNoPreference: boolean }[] =>
    pressedRules.flatMap(({ file, conditions, declarations }) =>
      declarations
        .filter((declaration) => declaration.property === property)
        .map((declaration) => ({
          file,
          value: declaration.value,
          isUnderNoPreference: conditions.includes(
            '@media (prefers-reduced-motion: no-preference)',
          ),
        })),
    )

  // Act
  // By file: git lists a file it does not track yet apart from the others, so the order found is no fact of the styles
  const shades = declarationsOf('filter').toSorted((first, second) =>
    first.file.localeCompare(second.file),
  )
  const gives = declarationsOf('scale')

  // Assert
  // The shade: the rows and tiles of the indexes, and the theme's list of controls; never under the motion block
  expect(shades).toEqual([
    {
      file: 'features/entry/entry-decisions.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/exhibition/exhibition-page.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/galleries/PickRows.astro',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/home/home-parts.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/home/home.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/indexes/a-to-z.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/indexes/atlas.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/indexes/atlas.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/indexes/decisions-index.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/indexes/LinkRows.astro',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/system/system-page.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/system/systems-index.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'features/variants-index/variants-index.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
    {
      file: 'theme.css',
      value: 'brightness(var(--press-brightness))',
      isUnderNoPreference: false,
    },
  ])
  // The give: what is on a pressed control (the list's `> *`), and the thumb of a drawn range, which no `> *` reaches; only
  // where motion is welcome
  expect(gives).toEqual([
    {
      file: 'theme.css',
      value: 'var(--press-scale)',
      isUnderNoPreference: true,
    },
    {
      file: 'theme.css',
      value: 'var(--press-scale)',
      isUnderNoPreference: true,
    },
  ])
})

test('one list of controls answers the press: the shade, the ease and the give of theme.css are three rules nested in the same list', () => {
  // Arrange
  const rules = ownStyleRules().filter(
    ({ file, conditions }) =>
      file === 'theme.css' &&
      conditions.some((condition) => condition.includes("[role='tab']")),
  )

  // Act
  const listsAndRules = rules.map(
    ({ conditions, selector }) =>
      `${conditions[0]?.replaceAll(/^:is\(|\)$/gu, '').trim()} => ${selector}`,
  )

  // Assert
  // The list stands once, with the shade, the ease (of the controls and of what is on them) and the give inside it
  const list =
    "button, [role='button'], [role='tab'], summary, .pill:not(button *), select.drawn-select, input.drawn-range, [data-blume-search-open], body > a[href='#blume-content'], [data-blume-nav-tree] a, [data-blume-footer] a, .entry-report, [data-blume-search-dialog] [role='option'], [data-blume-search-miss] a, [data-home-parts] .home-part-name"
  expect(listsAndRules).toEqual([
    `${list} => &:active`,
    `${list} => &, > *`,
    `${list} => &:active > *, &:active:not(:has(> *), select, input)`,
  ])
})

test('the drawn select and the drawn range answer a hovering pointer under (hover: hover) with a lighter ground and a lighter thumb, and give under a press only where motion is welcome, all from the palette and the tokens', () => {
  // Arrange
  const drawnRules = ownStyleRules().filter(
    ({ file, selector }) => file === 'theme.css' && selector.includes('drawn-'),
  )
  const withCondition = (condition: string, state: string) =>
    drawnRules
      .filter(
        ({ conditions, selector }) =>
          conditions.includes(condition) && selector.includes(state),
      )
      .map(({ selector, declarations }) => ({
        selector,
        declarations: declarations.map(
          ({ property, value }) => `${property}: ${value}`,
        ),
      }))

  // Act
  const hovers = withCondition('@media (hover: hover)', ':hover')
  const gives = withCondition(
    '@media (prefers-reduced-motion: no-preference)',
    ':active',
  )

  // Assert
  // The select's ground (the colour alone, which leaves the chevron) and the thumb of the range, in each engine's pseudo-element
  expect(hovers).toEqual([
    {
      selector: 'select.drawn-select:hover',
      declarations: ['background-color: var(--s4)'],
    },
    {
      selector: '.drawn-range:hover::-webkit-slider-thumb',
      declarations: ['background: var(--fg)'],
    },
    {
      selector: '.drawn-range:hover::-moz-range-thumb',
      declarations: ['background: var(--fg)'],
    },
  ])
  // The give is the token's, on the thumb, which the list's own give (`> *`) cannot reach
  expect(gives).toEqual([
    {
      selector:
        '.drawn-range:active::-webkit-slider-thumb, .drawn-range:active::-moz-range-thumb',
      declarations: ['scale: var(--press-scale)'],
    },
  ])
})

test('a drawn select keeps the press’s shade while its picker is open, from the token and outside the motion block, since Chromium ends the select’s :active when its own picker takes the press', () => {
  // Arrange
  const openRules = ownStyleRules().filter(({ selector }) =>
    selector.includes(':open'),
  )

  // Act
  const shades = openRules.map(
    ({ file, selector, conditions, declarations }) => ({
      where: `${file}: ${selector}`,
      isUnderNoPreference: conditions.includes(
        '@media (prefers-reduced-motion: no-preference)',
      ),
      declarations: declarations.map(
        ({ property, value }) => `${property}: ${value}`,
      ),
    }),
  )

  // Assert
  expect(shades).toEqual([
    {
      where: 'theme.css: select.drawn-select:open, select.pill:open',
      isUnderNoPreference: false,
      declarations: ['filter: brightness(var(--press-brightness))'],
    },
  ])
})

test('a link of the footer rests with its line under the words drawn and clear, and shows the line as a colour under a hovering pointer, so that the line fades over the transition of the press’s list', () => {
  // Arrange
  const footerRules = ownStyleRules().filter(
    ({ file, selector }) =>
      file === 'components/SiteFooter.astro' &&
      selector.includes('footer-links a'),
  )
  const declarationsOf = (isHover: boolean): string[] =>
    footerRules
      .filter(({ selector }) => selector.includes(':hover') === isHover)
      .flatMap(({ declarations }) =>
        declarations
          .filter(({ property }) => property.startsWith('text-decoration'))
          .map(({ property, value }) => `${property}: ${value}`),
      )

  // Act
  const atRest = declarationsOf(false)
  const underPointer = declarationsOf(true)

  // Assert
  expect(atRest).toEqual([
    'text-decoration: underline',
    'text-decoration-color: transparent',
  ])
  // Only the colour of the line changes: a line that appears from `none` cannot be faded
  expect(underPointer).toEqual(['text-decoration-color: var(--fg)'])
})

test('text-wrap: pretty covers a paragraph, a list item, a definition, a table cell and a caption of a documentation page and of an entry page, so that none ends on a word alone', () => {
  // Arrange
  const prettyRules = ownStyleRules().filter(({ declarations }) =>
    declarations.some(
      ({ property, value }) => property === 'text-wrap' && value === 'pretty',
    ),
  )

  // Act
  const elementsOfScope = new Map(
    prettyRules.flatMap(({ selector }) =>
      [
        ...selector.matchAll(/(?<scope>\S+) :where\((?<elements>[^)]*)\)/gu),
      ].map((found) => [
        found.groups?.scope ?? '',
        (found.groups?.elements ?? '').split(', ').toSorted(),
      ]),
    ),
  )

  // Assert
  expect(Object.fromEntries(elementsOfScope)).toEqual({
    '.prose': ['dd', 'figcaption', 'li', 'p', 'td'],
    '[data-entry-page]': ['dd', 'figcaption', 'li', 'p', 'td'],
  })
})

test('the title of a pager card is balanced, which Firefox draws and its text-wrap: pretty it does not, so that none ends on one word alone', () => {
  // Arrange
  const pagerTitleRules = ownStyleRules().filter(({ selector }) =>
    selector.includes("a[class*='max-w-[48%]'] span.font-medium"),
  )

  // Act
  const wraps = pagerTitleRules.flatMap(({ declarations }) =>
    declarations
      .filter(({ property }) => property === 'text-wrap')
      .map(({ value }) => value),
  )

  // Assert
  expect(wraps).toEqual(['balance'])
})

test('every transition of the site’s own style sheets names the properties it moves, none is all, and the press, the hover and the arrow of a row take the time of a hint, 150ms at most', () => {
  // Arrange
  const themeStylesheet = readFileSync(
    new URL('../../../theme.css', import.meta.url),
    'utf8',
  )
  const hintMs = Number.parseFloat(
    readCustomProperty(themeStylesheet, '--dur-hint'),
  )
  /** Splits a list at its commas, but not at the ones inside a function's parentheses. */
  const partsOf = (list: string): string[] =>
    list.split(/,(?![^(]*\))/u).map((part) => part.trim())
  const transitions = ownStyleRules().flatMap(
    ({ file, selector, declarations }) =>
      declarations
        .filter(
          ({ property }) =>
            property === 'transition' || property === 'transition-property',
        )
        .flatMap(({ property, value }) =>
          partsOf(value).map((part) => ({
            where: `${file}: ${selector}`,
            property,
            part,
          })),
        ),
  )
  const feedbackFiles = /^(?:features\/indexes\/|features\/variants-index\/)/u

  // Act
  // A part of the shorthand starts with a property; the property list holds properties
  const partsThatMoveEverything = transitions
    .filter(({ property, part }) =>
      property === 'transition'
        ? !/^(?!all\b)[a-z][a-z-]*(?: |$)/u.test(part)
        : /^all$/u.test(part),
    )
    .map(({ where, part }) => `${where} { ${part} }`)
  const feedbackPartsOffTheHint = transitions
    .filter(
      ({ where, property }) =>
        property === 'transition' &&
        (feedbackFiles.test(where) || where.endsWith('&, > *')),
    )
    .filter(({ part }) => !part.includes('var(--dur-hint)'))
    .map(({ where, part }) => `${where} { ${part} }`)

  // Assert
  // A scan that read no transition would pass on nothing
  expect(transitions.length).toBeGreaterThan(15)
  expect(partsThatMoveEverything).toEqual([])
  expect(feedbackPartsOffTheHint).toEqual([])
  expect(hintMs).toBeLessThanOrEqual(150)
})

test('the lead of a front door is centred and balanced, so that no last line is a word or two under a centred headline', () => {
  // Arrange
  const openingRules = ownStyleRules().filter(
    ({ file }) => file === 'features/page-opening/page-opening.css',
  )

  // Act
  const textWrapOfTheLead = openingRules
    .filter(({ selector }) => selector === '[data-page-opening] .page-lead')
    .flatMap(({ declarations }) =>
      declarations
        .filter(({ property }) => property === 'text-wrap')
        .map(({ value }) => value),
    )
  const alignmentOfTheOpening = openingRules
    .filter(({ selector }) => selector === '[data-page-opening]')
    .flatMap(({ declarations }) =>
      declarations
        .filter(({ property }) => property === 'text-align')
        .map(({ value }) => value),
    )

  // Assert
  expect(alignmentOfTheOpening).toEqual(['center'])
  expect(textWrapOfTheLead).toEqual(['balance'])
})

test('the outline of a still’s picture rises to --image-outline-hover only where a pointer hovers, and fades over the time of a hint only where motion is welcome', () => {
  // Arrange
  const rules = ownStyleRules()
  const standsUnder = (conditions: readonly string[], query: string): boolean =>
    conditions.some(
      (condition) =>
        condition.startsWith('@media ') &&
        !/\bnot\b/u.test(condition) &&
        condition.includes(query),
    )

  // Act
  const risesOutsideHover = rules
    .filter(({ declarations }) =>
      declarations.some(
        ({ property, value }) =>
          property === 'outline-color' &&
          value === 'var(--image-outline-hover)',
      ),
    )
    .filter(({ conditions }) => !standsUnder(conditions, '(hover: hover)'))
    .map(({ file, selector }) => `${file}: ${selector}`)
  const risesAnywhere = rules.filter(({ declarations }) =>
    declarations.some(
      ({ property, value }) =>
        property === 'outline-color' && value === 'var(--image-outline-hover)',
    ),
  )
  const fades = rules.filter(({ declarations }) =>
    declarations.some(
      ({ property, value }) =>
        property === 'transition' && value.startsWith('outline-color '),
    ),
  )

  // Assert
  // A scan that found no rise would pass on nothing: the Atlas's tile and the Variants index's raise it
  // and so do the home page's worked example and a system page's rebuilt screen
  expect(risesAnywhere.length).toBe(4)
  expect(risesOutsideHover).toEqual([])
  expect(
    fades.map(({ file, selector, conditions, declarations }) => ({
      where: `${file}: ${selector}`,
      isUnderNoPreference: standsUnder(
        conditions,
        '(prefers-reduced-motion: no-preference)',
      ),
      value: declarations.find(({ property }) => property === 'transition')
        ?.value,
    })),
  ).toEqual([
    {
      where: 'theme.css: .still-picture',
      isUnderNoPreference: true,
      value: 'outline-color var(--dur-hint) ease-out',
    },
  ])
})
