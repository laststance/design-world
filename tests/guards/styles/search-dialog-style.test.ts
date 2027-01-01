import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { ownStyleRules } from './style-sheets.ts'

/**
 * Reads the declarations of the dialog's own style sheet that stand under one condition.
 *
 * @param selector - The selector of the rule, as the sheet writes it on one line.
 * @param condition - What the rule stands under (an `@media` line), or none for a rule at the top.
 * @returns The rule's declarations as `property: value`, or an empty list when no such rule is written.
 */
function dialogDeclarations(selector: string, condition?: string): string[] {
  return ownStyleRules()
    .filter(
      (rule) =>
        rule.file === 'components/search-dialog.css' &&
        rule.selector === selector &&
        (condition === undefined
          ? rule.conditions.length === 0
          : rule.conditions.includes(condition)),
    )
    .flatMap((rule) =>
      rule.declarations.map(({ property, value }) => `${property}: ${value}`),
    )
}

test('the scrim is black at 0.72 for a mouse in a wide window, and black at 0.92 below 64rem and for a finger, where the page stands under the dialog', () => {
  // Arrange
  const selector = '[data-blume-search-dialog]::backdrop'

  // Act
  const wide = dialogDeclarations(selector)
  const narrow = dialogDeclarations(
    selector,
    '@media (width < 64rem), (pointer: coarse)',
  )

  // Assert
  expect(wide).toEqual([
    'background: color-mix(in srgb, var(--bg) 72%, transparent)',
  ])
  expect(narrow).toEqual([
    'background: color-mix(in srgb, var(--bg) 92%, transparent)',
  ])
})

test('the field has the corners of a field and room at its sides, so that its double focus ring is neither a square slab nor a pill', () => {
  // Arrange
  const selector = '[data-blume-search-input]'

  // Act
  const declarations = dialogDeclarations(selector)

  // Assert
  expect(declarations).toContain('border-radius: var(--r-card)')
  expect(declarations).toContain('padding-inline: var(--space-12)')
})

test('the dialog and its scrim have no transition and no animation: they open and close in one frame, as DESIGN.md says', () => {
  // Arrange
  const motion = /^(?:transition|animation)/u

  // Act
  const moving = ownStyleRules()
    .filter(
      (rule) =>
        rule.file === 'components/search-dialog.css' &&
        rule.selector.startsWith('[data-blume-search-dialog]') &&
        !rule.selector.includes(' '),
    )
    .flatMap((rule) =>
      rule.declarations
        .filter(({ property }) => motion.test(property))
        .map(({ property }) => `${rule.selector} ${property}`),
    )

  // Assert
  expect(moving).toEqual([])
})

test('the strip of key hints goes while the miss state is shown, and for a finger', () => {
  // Arrange
  const miss =
    '[data-blume-search-dialog]:has([data-blume-search-miss]:not([hidden])) div:has(> [data-blume-search-hints])'
  const finger =
    '[data-blume-search-dialog] div:has(> [data-blume-search-hints])'

  // Act
  const missDeclarations = dialogDeclarations(miss)
  const fingerDeclarations = dialogDeclarations(
    finger,
    '@media (pointer: coarse)',
  )

  // Assert
  expect(missDeclarations).toEqual(['display: none'])
  expect(fingerDeclarations).toEqual(['display: none'])
})

test('the list takes the dialog whole width while the preview has nothing in it, and the pane is not drawn', () => {
  // Arrange
  const grid =
    '[data-blume-search-grid]:has(> [data-blume-search-preview]:empty)'

  // Act
  const columns = dialogDeclarations(grid)
  const pane = dialogDeclarations('[data-blume-search-preview]:empty')

  // Assert
  expect(columns).toEqual(['grid-template-columns: minmax(0, 1fr)'])
  expect(pane).toEqual(['display: none'])
})

// protects=the dialog's chips are one row that moves sideways under every pointer, with a fade at its end while more
// lie beyond and one at its start once it has moved, each pulled out by the row's padding to its edge, and no box of rows
// that cuts its third row (#537, pr564-mi-101, pr610-dr-101); fails_when=the row wraps into a box again, loses either
// fade, a fade sticks inside the row's padding, the row's scroll padding leaves no room for a chip's ring, or the start
// fade takes room from the chips or waits for a script; no_claim=what the browser draws, which
// tests/site/search-dialog.spec.ts measures
test('the chips are one row that moves sideways, fades out at its end and, once it has moved, at its start, 40px under a mouse and 44px under a finger', () => {
  // Arrange
  const finger = '@media (any-pointer: coarse)'

  // Act
  const row = dialogDeclarations('[data-blume-search-filters]')
  const chip = dialogDeclarations('[data-blume-search-filters] button')
  const fingerChip = dialogDeclarations(
    '[data-blume-search-filters] button',
    finger,
  )
  const fade = dialogDeclarations('[data-blume-search-filters]::after')
  const startFade = dialogDeclarations('[data-blume-search-filters]::before')
  const mouseRules = ownStyleRules().filter(
    (rule) =>
      rule.file === 'components/search-dialog.css' &&
      rule.selector.startsWith('[data-blume-search-filters]') &&
      rule.conditions.includes('@media not (any-pointer: coarse)'),
  )

  // Assert
  expect(row).toEqual([
    'flex-wrap: nowrap',
    'gap: var(--space-6)',
    'max-height: none',
    'padding-inline: var(--space-12)',
    'overflow-x: auto',
    'overflow-y: hidden',
    'scroll-padding-inline: calc(var(--space-32) + var(--space-4))',
  ])
  expect(chip).toEqual([
    'flex-shrink: 0',
    'min-height: var(--hit-mouse)',
    'padding-inline: var(--space-14)',
  ])
  expect(fingerChip).toEqual(['min-height: 44px'])
  expect(fade).toContain('position: sticky')
  expect(fade).toContain('inset-inline-end: calc(-1 * var(--space-12))')
  expect(fade).toContain(
    'background: linear-gradient(to right, transparent, var(--s2))',
  )
  expect(startFade).toEqual([
    'position: sticky',
    'flex: none',
    'align-self: stretch',
    'inset-inline-start: calc(-1 * var(--space-12))',
    'width: var(--space-32)',
    'margin-inline-end: calc(-1 * (var(--space-32) + var(--space-6)))',
    'background: linear-gradient(to left, transparent, var(--s2))',
    'opacity: 0',
    'pointer-events: none',
    "content: ''",
    'animation-name: chip-row-moved',
    'animation-timing-function: linear',
    'animation-fill-mode: both',
    'animation-timeline: scroll(nearest inline)',
    'animation-range: 0 var(--space-32)',
  ])
  // No rule of a mouse's own wraps the chips into a box again
  expect(mouseRules).toEqual([])
})

test('the field and every row of the list are 40px, the mouse’s target, and a finger’s 44px stands under any-pointer: coarse', () => {
  // Arrange
  const finger = '@media (any-pointer: coarse)'

  // Act
  const field = dialogDeclarations('[data-blume-search-input]')
  const fingerField = dialogDeclarations('[data-blume-search-input]', finger)
  const row = dialogDeclarations("[data-blume-search-results] [role='option']")
  const fingerRow = dialogDeclarations(
    "[data-blume-search-results] [role='option']",
    finger,
  )

  // Assert
  expect(field).toContain('min-height: var(--hit-mouse)')
  expect(fingerField).toEqual(['min-height: 44px'])
  expect(row).toEqual(['min-height: var(--hit-mouse)'])
  expect(fingerRow).toEqual([
    'min-height: 44px',
    'padding-block: var(--space-12)',
  ])
})

test('the dialog takes its height from the window where a mouse is the main pointer and the window is 40rem wide, and a finger keeps the height Blume gives it', () => {
  // Arrange
  const wide = '@media (pointer: fine) and (width >= 40rem)'

  // Act
  const tokens = dialogDeclarations('[data-blume-search-dialog]')
  const height = dialogDeclarations('[data-blume-search-dialog]', wide)
  const allHeights = ownStyleRules()
    .filter(
      (rule) =>
        rule.file === 'components/search-dialog.css' &&
        rule.selector === '[data-blume-search-dialog]' &&
        rule.declarations.some(({ property }) => property === 'height'),
    )
    .map((rule) => [...rule.conditions, rule.selector].join(' '))

  // Assert
  expect(tokens).toContain('--search-dialog-height: 48rem')
  expect(tokens).toContain('--search-dialog-share: 94dvh')
  expect(height).toEqual([
    'height: min(var(--search-dialog-height), var(--search-dialog-share))',
  ])
  // No other rule of the sheet sets the dialog's height: a finger's dialog stays Blume's
  expect(allHeights).toEqual([`${wide} [data-blume-search-dialog]`])
})

test('DESIGN.md lists the two sizes of the dialog with the values its style sheet declares', () => {
  // Arrange
  const designFile = readFileSync(
    new URL('../../../DESIGN.md', import.meta.url),
    'utf8',
  )

  // Act
  const documented = [
    ...designFile.matchAll(
      /^\s*\|\s*`(?<token>--search-[\w-]+)`\s*\|\s*`(?<value>[^`]+)`\s*\|/gmu,
    ),
  ].map((row) => `${row.groups?.token}: ${row.groups?.value}`)
  const declared = dialogDeclarations('[data-blume-search-dialog]')
    .filter((declaration) => declaration.startsWith('--search-'))
    .toSorted()

  // Assert
  expect(documented.toSorted()).toEqual(declared)
  expect(declared).toEqual([
    '--search-dialog-height: 48rem',
    '--search-dialog-share: 94dvh',
  ])
})

test('a box of the dialog that scrolls ends in a sticky fade of the panel ground: the list of results and the miss state', () => {
  // Arrange
  const selector =
    '[data-blume-search-results]::after, [data-blume-search-miss]::after'

  // Act
  const declarations = dialogDeclarations(selector)

  // Assert
  expect(declarations).toContain('position: sticky')
  expect(declarations).toContain('bottom: 0')
  expect(declarations).toContain(
    'background: linear-gradient(to bottom, transparent, var(--s2))',
  )
})

test('the line that stands in place of an empty list (the words of a search still loading) is centred in the panel while it has words, and the empty list is not drawn', () => {
  // Arrange
  const message = '[data-blume-search-message]:not(:empty)'

  // Act
  const line = dialogDeclarations(message)
  const list = dialogDeclarations('[data-blume-search-results]:empty')

  // Assert
  expect(line).toEqual([
    'display: grid',
    'flex: 1',
    'place-content: center',
    'color: var(--fg-3)',
    'font-size: var(--type-lead)',
  ])
  expect(list).toEqual(['display: none'])
})
