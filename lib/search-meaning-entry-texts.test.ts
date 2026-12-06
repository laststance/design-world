import { expect, test } from 'vitest'

import { entryBagTexts } from './search-meaning-entry-texts.ts'

/** An entry as the three bags read it. */
const TOOLTIP = {
  definition: 'A tooltip is a short label.',
  describedAs: ['small label on hover', 'hint beside a control'],
  describedAsJa: ['ホバーで出る小さな札', '操作のそばの手がかり'],
  otherNames: ['Tool tip'],
  title: 'Tooltip',
  usedFor: 'It names an icon button.',
}

test('gives the names with the definition and use, the English phrases under the title, and the Japanese phrases', () => {
  // Arrange
  const entry = TOOLTIP

  // Act
  const bags = entryBagTexts(entry)

  // Assert
  expect(bags).toEqual([
    'Tooltip, Tool tip. A tooltip is a short label. It names an icon button.',
    'Tooltip. small label on hover hint beside a control',
    'ホバーで出る小さな札 操作のそばの手がかり',
  ])
})

test('falls back on the title for an entry with no Japanese phrase, so that its third vector is never empty', () => {
  // Arrange
  const entry = { ...TOOLTIP, describedAsJa: [] }

  // Act
  const bags = entryBagTexts(entry)

  // Assert
  expect(bags[2]).toBe('Tooltip')
})
