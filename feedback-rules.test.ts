import { expect, test } from 'vitest'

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
      file: 'features/indexes/a-to-z.css',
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
  // The give: what is on a pressed control, and only where motion is welcome
  expect(gives).toEqual([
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
    "button, [role='button'], [role='tab'], summary, .pill:not(button *), [data-blume-search-open], body > a[href='#blume-content'], [data-blume-nav-tree] a, .entry-report"
  expect(listsAndRules).toEqual([
    `${list} => &:active`,
    `${list} => &, > *`,
    `${list} => &:active > *`,
  ])
})

test('text-wrap: pretty covers a paragraph, a definition, a table cell and a caption of a documentation page and of an entry page, so that none ends on a word alone', () => {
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
    '.prose': ['dd', 'figcaption', 'p', 'td'],
    '[data-entry-page]': ['dd', 'figcaption', 'li', 'p', 'td'],
  })
})
