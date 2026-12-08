import { expect, test } from 'vitest'

import { loadCatalog, shownPages } from './catalog.ts'
import {
  catalogTexts,
  entryBagTexts,
  pageBagTexts,
} from './search-meaning-entry-texts.ts'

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

test('builds three non-empty bags for every kind of non-entry page, enriching decisions, systems, exhibitions, picks and galleries in the second bag', () => {
  // Arrange
  const catalog = loadCatalog()
  const pageAt = (address: string) => {
    const found = shownPages(catalog).find((page) => page.address === address)
    // Every address exercised here is a live non-entry page of the site
    if (found === undefined) {
      throw new Error(`missing page ${address}`)
    }
    return found
  }

  // Act
  const decisionBags = pageBagTexts(
    catalog,
    pageAt('/decisions/drawer-over-or-beside'),
  )
  const systemBags = pageBagTexts(catalog, pageAt('/systems/liquid-glass'))
  const exhibitionBags = pageBagTexts(
    catalog,
    pageAt('/exhibitions/five-ways-to-wait'),
  )
  const pickBags = pageBagTexts(catalog, pageAt('/galleries/picks/data-tables'))
  const galleriesBags = pageBagTexts(catalog, pageAt('/galleries'))
  const aboutBags = pageBagTexts(catalog, pageAt('/about'))
  const titleOnlyBags = pageBagTexts(catalog, {
    address: '/title-only',
    description: '',
    file: 'content/title-only.mdx',
    title: 'Title only',
  })

  // Assert
  expect(decisionBags[0]).toBe(decisionBags[2])
  expect(decisionBags[1].length).toBeGreaterThan(decisionBags[0].length)
  expect(systemBags[1]).toContain('Apple')
  expect(exhibitionBags[1].length).toBeGreaterThan(exhibitionBags[0].length)
  expect(pickBags[1].length).toBeGreaterThan(pickBags[0].length)
  expect(galleriesBags[1].length).toBeGreaterThan(galleriesBags[0].length)
  expect(aboutBags[0]).toBe(aboutBags[1])
  expect(aboutBags[0]).toContain('Principles.')
  expect(titleOnlyBags).toEqual(['Title only', 'Title only', 'Title only'])
  expect(catalogTexts(catalog)).toContain(aboutBags[0])
})
