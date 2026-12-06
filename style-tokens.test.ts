import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readCustomProperty } from './lib/custom-property.ts'
import { ownStyleRules } from './style-sheets.ts'

/** A length written out: a number with a unit of length, where a token of the theme's scale belongs. */
const LENGTH_WRITTEN_OUT = /(?<![\w.-])-?\d*\.?\d+(?:px|rem|em)\b/u

/** A time written out, other than no time at all (`0s`), where a token of the theme's durations belongs. */
const TIME_WRITTEN_OUT = /(?<![\w.-])(?!0m?s\b)\d*\.?\d+m?s\b/u

/**
 * Lists the declarations of the site's own style sheets whose property a pattern matches, each with where it stands.
 *
 * @param property - The pattern of the properties to list.
 * @returns The declarations, each as `file selector { property: value }` with its value apart.
 */
function declarationsOf(
  property: RegExp,
): { readonly where: string; readonly value: string }[] {
  return ownStyleRules().flatMap(({ file, selector, declarations }) =>
    declarations
      .filter((declaration) => property.test(declaration.property))
      .map((declaration) => ({
        where: `${file} ${selector} { ${declaration.property}: ${declaration.value} }`,
        value: declaration.value,
      })),
  )
}

test('every margin, padding and gap of the site’s own style sheets takes its lengths from the spacing scale of theme.css: none is written out', () => {
  // Arrange
  const spacings = declarationsOf(
    /^(?:margin|padding|gap|row-gap|column-gap)(?:-|$)/u,
  )

  // Act
  const lengthsWrittenOut = spacings
    .filter(({ value }) =>
      LENGTH_WRITTEN_OUT.test(value.replaceAll(/var\(--space-\d+\)/gu, '')),
    )
    .map(({ where }) => where)

  // Assert
  // A scan that read no style sheet would pass on nothing
  expect(spacings.length).toBeGreaterThan(100)
  expect(lengthsWrittenOut).toEqual([])
})

test('every font size of the site’s own style sheets is a step of the type scale of theme.css: none is written out, in a font shorthand either', () => {
  // Arrange
  const fontSizes = declarationsOf(/^font-size$/u)
  const fontShorthands = declarationsOf(/^font$/u)

  // Act
  const sizesWrittenOut = fontSizes
    .filter(({ value }) => !/^(?:var\(--type-[\w-]+\)|inherit)$/u.test(value))
    .map(({ where }) => where)
  const shorthandsWithASize = fontShorthands
    .filter(({ value }) => value !== 'inherit')
    .map(({ where }) => where)

  // Assert
  expect(fontSizes.length).toBeGreaterThan(30)
  expect(sizesWrittenOut).toEqual([])
  expect(shorthandsWithASize).toEqual([])
})

test('every time of a transition or an animation of the site’s own style sheets is a duration or a delay of theme.css: none is written out', () => {
  // Arrange
  const motions = declarationsOf(
    /^(?:transition|animation)(?:-duration|-delay)?$/u,
  )

  // Act
  const timesWrittenOut = motions
    .filter(({ value }) =>
      TIME_WRITTEN_OUT.test(
        value.replaceAll(/var\(--(?:dur|delay)-[\w-]+\)/gu, ''),
      ),
    )
    .map(({ where }) => where)

  // Assert
  expect(motions.length).toBeGreaterThan(20)
  expect(timesWrittenOut).toEqual([])
})

test('every transition and animation of the site’s own style sheets stands under prefers-reduced-motion: no-preference, and the block for a reader who asked for less only stops them', () => {
  // Arrange
  const MOTION_PROPERTY = /^(?:transition|animation)(?:-|$)/u
  const standsUnderNoPreference = (conditions: readonly string[]): boolean =>
    conditions.some(
      (condition) =>
        condition.startsWith('@media ') &&
        !/\bnot\b/u.test(condition) &&
        // Each query of a list lets the rule in on its own, so each has to ask for no preference
        condition
          .split(',')
          .every((query) =>
            query.includes('(prefers-reduced-motion: no-preference)'),
          ),
    )

  // Act
  const motions = ownStyleRules().flatMap(
    ({ file, selector, conditions, declarations }) =>
      declarations
        .filter((declaration) => MOTION_PROPERTY.test(declaration.property))
        .map((declaration) => ({
          where: `${file}: ${[...conditions, selector].join(' ')} { ${declaration.property}: ${declaration.value} }`,
          isUnderNoPreference: standsUnderNoPreference(conditions),
        })),
  )
  const motionsOutsideNoPreference = motions
    .filter(({ isUnderNoPreference }) => !isUnderNoPreference)
    .map(({ where }) => where)

  // Assert
  expect(motions.length).toBeGreaterThan(25)
  expect(motionsOutsideNoPreference).toEqual([
    'theme.css: @media (prefers-reduced-motion: reduce) ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important }',
    'theme.css: @media (prefers-reduced-motion: reduce) *, *::before, *::after { animation-duration: var(--dur-none) !important }',
    'theme.css: @media (prefers-reduced-motion: reduce) *, *::before, *::after { animation-iteration-count: 1 !important }',
    'theme.css: @media (prefers-reduced-motion: reduce) *, *::before, *::after { transition-duration: 0s !important }',
    'theme.css: @media (prefers-reduced-motion: reduce) *, *::before, *::after { transition-delay: 0s !important }',
  ])
})

test('the pill is drawn by one rule: only the pill’s rule in theme.css gives a control the pill’s radius, and the capsule that holds the stage’s tabs is the one other part with it', () => {
  // Arrange
  const rules = ownStyleRules()

  // Act
  const rulesWithThePillsRadius = rules
    .filter(({ declarations }) =>
      declarations.some(
        ({ property, value }) =>
          property === 'border-radius' &&
          (value === 'var(--r-pill)' || value.includes('999px')),
      ),
    )
    .map(({ file, selector }) => `${file}: ${selector}`)

  // Assert
  expect(rulesWithThePillsRadius).toEqual([
    'features/entry/entry-page.css: [data-entry-page] .stage-tabs-frame',
    "theme.css: .pill, [data-blume-search-open], [data-entry-page] .entry-actions [data-blume-copy-page], body > a[href='#blume-content']",
  ])
})

test('the pill is as high as a mouse’s target: its rule takes its height from --hit-mouse, so that the control is its own 40px target', () => {
  // Arrange
  const rules = ownStyleRules()

  // Act
  const heightsOfThePill = rules
    .filter(
      ({ file, selector }) =>
        file === 'theme.css' && selector.startsWith('.pill, '),
    )
    .flatMap(({ declarations }) =>
      declarations
        .filter(({ property }) => property === 'height')
        .map(({ value }) => value),
    )

  // Assert
  expect(heightsOfThePill).toEqual(['var(--hit-mouse)'])
})

test('the theme rounds a corner by its role: 8 px for a picture, 14 px for a card, 22 px for a panel, and a control is a pill', () => {
  // Arrange
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )

  // Act
  const radii = (
    ['--r-media', '--r-card', '--r-panel', '--r-pill'] as const
  ).map((token) => `${token}: ${readCustomProperty(themeStylesheet, token)}`)

  // Assert
  expect(radii).toEqual([
    '--r-media: 8px',
    '--r-card: 14px',
    '--r-panel: 22px',
    '--r-pill: 999px',
  ])
})

test('the stage’s tabs keep room for a step as wide as the fade and the margin that a tab brought into view keeps: 56 px, the --space-56 step', () => {
  // Arrange
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )
  const rules = ownStyleRules().filter(({ file }) =>
    file.endsWith('entry-page.css'),
  )
  const valueOf = (selector: string, property: string): string | undefined =>
    rules
      .filter((rule) => rule.selector === selector)
      .flatMap(({ declarations }) => declarations)
      .find((declaration) => declaration.property === property)?.value

  // Act
  const step = readCustomProperty(themeStylesheet, '--space-56')
  const scrollPadding = valueOf(
    '[data-entry-page] .stage-tabs',
    'scroll-padding-inline',
  )
  const fadeWidth = valueOf(
    '[data-entry-page] .stage-tabs-frame::before, [data-entry-page] .stage-tabs-frame::after',
    'width',
  )

  // Assert
  // The sign (`TAB_REVEAL_MARGIN_PX` in `features/entry/stage/tab-scroll.ts`) is 56 px, which the two rules read as a step
  expect([step, scrollPadding, fadeWidth]).toEqual([
    '56px',
    'var(--space-56)',
    'var(--space-56)',
  ])
})

test('the image outline is drawn by one rule: only the still picture’s rule in theme.css sets an outline of --image-outline, and no style sheet gives an image an outline of its own', () => {
  // Arrange
  const rules = ownStyleRules()

  // Act
  const rulesThatDrawTheOutline = rules
    .filter(({ declarations }) =>
      declarations.some(
        ({ property, value }) =>
          property === 'outline' && value.includes('var(--image-outline'),
      ),
    )
    .map(({ file, selector }) => `${file}: ${selector}`)
  const outlinesOnImages = rules
    .filter(
      ({ selector, declarations }) =>
        /(?:^|[\s>+~,(])img\b/u.test(selector) &&
        declarations.some(({ property }) => property.startsWith('outline')),
    )
    .map(({ file, selector }) => `${file}: ${selector}`)

  // Assert
  expect(rulesThatDrawTheOutline).toEqual(['theme.css: .still-picture'])
  expect(outlinesOnImages).toEqual([])
})
