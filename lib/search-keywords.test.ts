import { expect, test } from 'vitest'

import { deriveSearchKeywords } from './search-keywords.ts'

test('finds Drawer by its other names and the distinctive words people describe it with', () => {
  // Arrange
  const otherNames = ['side panel', 'slide-over', 'side sheet']
  const describedAs = [
    'panel that slides in from the right',
    'sidebar that opens over the page',
    'details panel beside a list',
  ]

  // Act
  const keywords = deriveSearchKeywords(otherNames, describedAs)

  // Assert
  expect(keywords).toEqual([
    'side panel',
    'slide-over',
    'side sheet',
    'slides',
    'right',
    'sidebar',
    'opens',
    'page',
    'details',
    'list',
  ])
})

test('keeps no stop word, so that "in" or "the" cannot rank an entry', () => {
  // Arrange
  const otherNames: string[] = []
  const describedAs = ['a box in the middle of the screen']

  // Act
  const keywords = deriveSearchKeywords(otherNames, describedAs)

  // Assert
  expect(keywords).toEqual(['box', 'middle', 'screen'])
})

test('lists a name or a word only once, ignoring case and punctuation', () => {
  // Arrange
  const otherNames = ['Dialog', 'dialog']
  const describedAs = ['Popup, popup!', 'dialog that pops up']

  // Act
  const keywords = deriveSearchKeywords(otherNames, describedAs)

  // Assert
  expect(keywords).toEqual(['dialog', 'popup', 'pops'])
})

test('derives no keywords from an entry with neither other names nor descriptions', () => {
  // Arrange
  const otherNames: string[] = []
  const describedAs: string[] = []

  // Act
  const keywords = deriveSearchKeywords(otherNames, describedAs)

  // Assert
  expect(keywords).toEqual([])
})

test('skips a word that is punctuation only', () => {
  // Arrange
  const otherNames: string[] = []
  const describedAs = ['tabs — not pages']

  // Act
  const keywords = deriveSearchKeywords(otherNames, describedAs)

  // Assert
  expect(keywords).toEqual(['tabs', 'pages'])
})

test('puts the Japanese names of an entry whole right after its other names, before the English words, so that the search can put the entry first for a name typed whole', () => {
  // Arrange
  const otherNames = ['side panel']
  const describedAs = ['panel that slides in from the right']
  const describedAsJa = ['右から出てくるパネル']
  const namesJa = ['ドロワー', 'ドロワーメニュー']

  // Act
  const keywords = deriveSearchKeywords(
    otherNames,
    describedAs,
    describedAsJa,
    namesJa,
  )

  // Assert
  expect(keywords).toEqual([
    'side panel',
    'ドロワー',
    'ドロワーメニュー',
    'slides',
    'right',
    '右から出てくるパネル',
  ])
})

test('lists a Japanese name once even when it is also written as a phrase of the entry', () => {
  // Arrange
  const describedAsJa = ['ドロワー', '右から出てくるパネル']
  const namesJa = ['ドロワー', 'ドロワー']

  // Act
  const keywords = deriveSearchKeywords([], ['panel'], describedAsJa, namesJa)

  // Assert
  expect(keywords).toEqual(['ドロワー', 'panel', '右から出てくるパネル'])
})
