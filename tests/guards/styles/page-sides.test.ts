import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { ownStyleRules } from './style-sheets.ts'

/** A side of a box, by any property that sets one: `padding` itself, which sets the sides with the rest. */
const SIDE_PROPERTY = /^padding(?:-inline(?:-start|-end)?|-left|-right)?$/u

test('the page’s sides come from one place: the top bar, the page and the footer take --page-side, the page tree’s words start at it, and no other rule of the site sets a side of them', () => {
  // Arrange
  const rules = ownStyleRules()
  const partsWithSides = [
    '.site-header',
    '#blume-content',
    '[data-blume-footer]',
    '[data-blume-nav-drawer]',
  ]

  // Act
  const sidesAsSet = rules.flatMap(({ file, selector, declarations }) =>
    selector
      .split(', ')
      .filter((part) => partsWithSides.includes(part))
      .flatMap((part) =>
        declarations
          .filter(({ property }) => SIDE_PROPERTY.test(property))
          .map(
            ({ property, value }) =>
              `${file}: ${part} { ${property}: ${value} }`,
          ),
      ),
  )
  const pageSides = rules
    .filter(({ declarations }) =>
      declarations.some(({ property }) => property === '--page-side'),
    )
    .map(({ file, conditions, declarations }) =>
      [file, ...conditions, ...declarations.map(({ value }) => value)].join(
        ' | ',
      ),
    )

  // Assert
  expect(sidesAsSet.toSorted()).toEqual([
    'components/SiteHeader.astro: .site-header { padding-inline: var(--page-side) }',
    'theme.css: #blume-content { padding-inline: var(--page-side) }',
    'theme.css: [data-blume-footer] { padding-inline: var(--page-side) }',
    'theme.css: [data-blume-nav-drawer] { padding-inline: calc(var(--page-side) - var(--space-10)) }',
  ])
  expect(pageSides).toEqual([
    'theme.css | var(--space-24)',
    'theme.css | @media (width < 375px) | var(--space-16)',
    'theme.css | @media (min-width: 640px) | var(--space-32)',
  ])
})

test('DESIGN.md gives the page’s sides that theme.css draws: 16px under 375px, 24px from there, 32px from 640px', () => {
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
  const documentedSides = [
    ...designDocument.matchAll(
      /^\|\s*(?<window>[^|`]+?)\s*\|\s*(?<side>\d+px)\s*\|\s*`(?<step>--space-\d+)`\s*\|$/gmu,
    ),
  ].map(({ groups }) => `${groups?.window}: ${groups?.side} ${groups?.step}`)
  const spaceSteps = new Map(
    [...themeStylesheet.matchAll(/(?<step>--space-\d+): (?<px>\d+px);/gu)].map(
      ({ groups }) => [groups?.step, groups?.px],
    ),
  )
  const stepsOfTheTheme = [
    ...themeStylesheet.matchAll(/--page-side: var\((?<step>--space-\d+)\);/gu),
  ].map(({ groups }) => `${groups?.step} ${spaceSteps.get(groups?.step)}`)

  // Assert
  expect(documentedSides).toEqual([
    'Under 375px: 16px --space-16',
    '375px to 639px: 24px --space-24',
    '640px and above: 32px --space-32',
  ])
  // In the theme's order: the phone's, the narrow phone's, the wider window's
  expect(stepsOfTheTheme).toEqual([
    '--space-24 24px',
    '--space-16 16px',
    '--space-32 32px',
  ])
})
