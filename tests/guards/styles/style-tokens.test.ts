import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readCustomProperty } from '../../../lib/custom-property.ts'

import { ownStyleRules } from './style-sheets.ts'

/** A length written out: a number with a unit of length, where a token of the theme's scale belongs. */
const LENGTH_WRITTEN_OUT = /(?<![\w.-])-?\d*\.?\d+(?:px|rem|em)\b/u

/** A time written out, other than no time at all (`0s`), where a token of the theme's durations belongs. */
const TIME_WRITTEN_OUT = /(?<![\w.-])(?!0m?s\b)\d*\.?\d+m?s\b/u

/** A timeline that a scroll drives: a box's own scroll (`scroll()`), or where an element stands in its box (`view()`). */
const SCROLL_DRIVEN_TIMELINE = /^(?:scroll|view)\(/u

/**
 * Tells whether a rule ties its animation to a scroll: its `animation-timeline` is a scroll or a view timeline, so the
 * animation's progress is where a box is scrolled, which the browser sets in the frame of the scroll, and not a time.
 *
 * @param declarations - The rule's declarations.
 * @returns Whether the rule's animation follows a scroll.
 */
function isDrivenByAScroll(
  declarations: readonly {
    readonly property: string
    readonly value: string
  }[],
): boolean {
  return declarations.some(
    ({ property, value }) =>
      property === 'animation-timeline' && SCROLL_DRIVEN_TIMELINE.test(value),
  )
}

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
        .filter(
          (declaration) =>
            MOTION_PROPERTY.test(declaration.property) &&
            // An animation that a scroll drives is a state of where a box stands, not a movement in time (the test below)
            !(
              declaration.property.startsWith('animation') &&
              isDrivenByAScroll(declarations)
            ),
        )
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

// protects=a part whose look follows where a box is scrolled is drawn in the frame of the scroll, for every reader, and
// moves nothing (pr564-mi-102: a script that hid the page tree's cut row answered the scroll a frame late);
// fails_when=an animation that a scroll drives changes a place, a size or a turn, the chips' start fade or the fades of
// a row of pills or tabs (the section track's, the stage's: #611) or of a line of code (#812) are gone, or a rule that a
// scroll drives names no animation and is not one of the page tree's covers, whose keyframes a script writes and whose
// unit test holds that they change only their height; no_claim=how the rows and the fade look, which
// tests/site/page-tree.spec.ts, tests/site/search-dialog.spec.ts and tests/site/code-lines.spec.ts read
test('an animation that a scroll drives changes only how much of a part is drawn and whether it takes a press, never its place, its size or its turn', () => {
  // Arrange
  const rules = ownStyleRules()

  // Act
  const names = [
    ...new Set(
      rules
        .filter(({ declarations }) => isDrivenByAScroll(declarations))
        .flatMap(({ declarations }) =>
          declarations
            .filter(({ property }) =>
              ['animation', 'animation-name'].includes(property),
            )
            // A rule may run two animations, named in a list: each name is the first word of its item
            .flatMap(({ value }) =>
              value.split(',').map((item) => item.trim().split(' ')[0]),
            ),
        ),
    ),
  ].toSorted()
  const keyframeProperties = [
    ...new Set(
      rules
        .filter(({ conditions }) =>
          conditions.some((condition) =>
            names.some((name) => condition === `@keyframes ${name}`),
          ),
        )
        .flatMap(({ declarations }) =>
          declarations.map(({ property }) => property),
        ),
    ),
  ].toSorted()

  const rulesWithoutAName = rules
    .filter(
      ({ declarations }) =>
        isDrivenByAScroll(declarations) &&
        !declarations.some(({ property }) =>
          ['animation', 'animation-name'].includes(property),
        ),
    )
    .map(({ file, selector }) => `${file}: ${selector}`)

  // Assert
  expect(names).toEqual([
    'chip-row-moved',
    'code-end-fade',
    'code-start-fade',
    'row-end-fade',
    'row-start-fade',
  ])
  // A code block's two fades are numbers that say how much of its mask's fade is drawn (#812), the rest an opacity
  expect(keyframeProperties).toEqual([
    '--code-end-fade',
    '--code-start-fade',
    'opacity',
  ])
  // The two rules whose keyframes a script writes (components/tree-covers.ts, held by tree-covers.test.ts): the covers
  // under the stuck names, and the covers the rows of the first level draw over themselves
  expect(rulesWithoutAName).toEqual([
    'components/page-tree.css: [data-blume-nav-tree] details[open] > summary.blume-nav-summary::after',
    'components/page-tree.css: [data-blume-nav-tree] > div > ul > li > a.blume-nav-link:not(:focus-visible)::after, [data-blume-nav-tree] > div > ul > li > details > summary.blume-nav-summary:not(:focus-visible)::before, [data-menu-tree] > ul > li > a.blume-nav-link:not(:focus-visible)::after, [data-menu-tree] > ul > li > details > summary.blume-nav-summary:not(:focus-visible)::before',
  ])
})

// protects=an animation that a scroll drives reaches the browser at all; fails_when=a rule sets the `animation` shorthand
// beside its `animation-timeline`, which the build's minifier folds into one shorthand that holds the timeline, where it
// is reset-only, so that every browser drops the whole declaration (found while building #584 and #585); no_claim=what
// the browser does with the longhands, which tests/site/page-tree.spec.ts and tests/site/search-dialog.spec.ts read
test('an animation that a scroll drives is written in longhands, never in the animation shorthand that the minifier would fold its timeline into', () => {
  // Arrange
  const rules = ownStyleRules()

  // Act
  const shorthandsBesideATimeline = rules
    .filter(
      ({ declarations }) =>
        isDrivenByAScroll(declarations) &&
        declarations.some(({ property }) => property === 'animation'),
    )
    .map(({ file, selector }) => `${file} ${selector}`)

  // Assert
  expect(shorthandsBesideATimeline).toEqual([])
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
    new URL('../../../theme.css', import.meta.url),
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
    new URL('../../../theme.css', import.meta.url),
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
    '[data-entry-page] .stage-tabs::before, [data-entry-page] .stage-tabs::after',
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
