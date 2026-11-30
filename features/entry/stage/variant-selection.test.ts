import { expect, test } from 'vitest'

import { variantSelectionStyles } from './variant-selection.ts'

/** The window of a web variant. */
const WIDE_WINDOW = { widthPx: 1024, heightPx: 576 }

test('shows the first variant, its tab and its window while the address names none of the variants', () => {
  // Arrange
  const variants = [
    { id: 'drawer--overlay', window: WIDE_WINDOW },
    { id: 'drawer--push', window: WIDE_WINDOW },
  ]

  // Act
  const rules = variantSelectionStyles(variants).split('\n').slice(0, 4)

  // Assert
  expect(rules).toEqual([
    ':root:not([data-entry-variant="drawer--overlay"], [data-entry-variant="drawer--push"]) [data-variant-part]:not([data-variant-part="drawer--overlay"]) { display: none; }',
    ':root:not([data-entry-variant="drawer--overlay"], [data-entry-variant="drawer--push"]) [data-variant-tab="drawer--overlay"] { color: var(--fg); text-decoration: underline 2px var(--fg); text-underline-offset: 5px; }',
    ':root:not([data-entry-variant="drawer--overlay"], [data-entry-variant="drawer--push"]) [data-variant-tab="drawer--overlay"]::before { background: var(--s4); box-shadow: inset 0 0 0 1px var(--line-2); }',
    ':root:not([data-entry-variant="drawer--overlay"], [data-entry-variant="drawer--push"]) [data-entry-stage] { --window-width: 1024; --window-height: 576; }',
  ])
})

test('shows only the parts, the tab and the window of the variant the address names', () => {
  // Arrange
  const variants = [
    { id: 'drawer--overlay', window: WIDE_WINDOW },
    { id: 'drawer--push', window: { widthPx: 390, heightPx: 844 } },
  ]

  // Act
  const rules = variantSelectionStyles(variants).split('\n').slice(8)

  // Assert
  expect(rules).toEqual([
    ':root[data-entry-variant="drawer--push"] [data-variant-part]:not([data-variant-part="drawer--push"]) { display: none; }',
    ':root[data-entry-variant="drawer--push"] [data-variant-tab="drawer--push"] { color: var(--fg); text-decoration: underline 2px var(--fg); text-underline-offset: 5px; }',
    ':root[data-entry-variant="drawer--push"] [data-variant-tab="drawer--push"]::before { background: var(--s4); box-shadow: inset 0 0 0 1px var(--line-2); }',
    ':root[data-entry-variant="drawer--push"] [data-entry-stage] { --window-width: 390; --window-height: 844; }',
  ])
})

test('writes no rule for a first screen without variants', () => {
  // Arrange
  const variants: never[] = []

  // Act
  const css = variantSelectionStyles(variants)

  // Assert
  expect(css).toBe('')
})
