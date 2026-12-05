import { expect, test } from 'vitest'

import {
  americanSpellingsIn,
  curlyMarksIn,
  PROPER_NAMES,
  sentenceCaseOf,
} from './writing-rules.ts'

test('writes the title of a component in sentence case, so that "Bar Chart" and "Bar chart" are one name written one way', () => {
  // Arrange
  const title = 'Bar Chart'

  // Act
  const written = sentenceCaseOf(title)

  // Assert
  expect(written).toBe('Bar chart')
})

test('brings down every part of a hyphenated Title Case word, not only the first', () => {
  // Arrange
  const titles = [
    'Hide-on-Scroll Header',
    'Drill-Down Menu',
    'Pop-Up Button',
    'One-Time Code Input',
    'Aesthetic-Usability Effect',
  ]

  // Act
  const written = titles.map((title) => sentenceCaseOf(title))

  // Assert
  expect(written).toEqual([
    'Hide-on-scroll header',
    'Drill-down menu',
    'Pop-up button',
    'One-time code input',
    'Aesthetic-usability effect',
  ])
})

test('keeps the capitals of an initialism, a word with a digit and a word with a capital inside, which a source writes so wherever they stand', () => {
  // Arrange
  const titles = [
    'HUD Panel',
    'Y2K Digital Aesthetic',
    'CSS Grid layout',
    'Using iOS Widgets',
  ]

  // Act
  const written = titles.map((title) => sentenceCaseOf(title))

  // Assert
  expect(written).toEqual([
    'HUD panel',
    'Y2K digital aesthetic',
    'CSS grid layout',
    'Using iOS widgets',
  ])
})

test('keeps the capitals of a proper name that is listed with its reason, and brings down the words around it', () => {
  // Arrange
  const titles = [
    'Material Design',
    'Liquid Glass Panel',
    'Frutiger Aero',
    'Windows Aero Style',
  ]

  // Act
  const written = titles.map((title) => sentenceCaseOf(title))

  // Assert
  expect(written).toEqual([
    'Material Design',
    'Liquid Glass panel',
    'Frutiger Aero',
    'Windows Aero style',
  ])
})

test('lists only proper names, each with a reason of at least a few words', () => {
  // Arrange
  const reasons = Object.entries(PROPER_NAMES)

  // Act
  const withoutReason = reasons.filter(
    ([, reason]) => reason.split(' ').length < 4,
  )

  // Assert
  expect({ names: Object.keys(PROPER_NAMES), withoutReason }).toEqual({
    names: ['Frutiger Aero', 'Liquid Glass', 'Material Design', 'Windows Aero'],
    withoutReason: [],
  })
})

test('starts the title with a capital and writes no capital after a colon, where the site writes a headline in sentence case', () => {
  // Arrange
  const titles = [
    'focus ring',
    'Easing drawn: twelve curves you can feel',
    'Easing drawn: Twelve Curves',
  ]

  // Act
  const written = titles.map((title) => sentenceCaseOf(title))

  // Assert
  expect(written).toEqual([
    'Focus ring',
    'Easing drawn: twelve curves you can feel',
    'Easing drawn: twelve curves',
  ])
})

test('starts the second sentence of a title with a capital, and leaves a title that is in sentence case as it is', () => {
  // Arrange
  const titles = [
    "Fitts's law",
    'Dark mode by system setting',
    'What is it? a question',
  ]

  // Act
  const written = titles.map((title) => sentenceCaseOf(title))

  // Assert
  expect(written).toEqual([
    "Fitts's law",
    'Dark mode by system setting',
    'What is it? A question',
  ])
})

test('finds each curly mark of quotation with the straight mark to write, in the order they stand', () => {
  // Arrange
  const text = 'the person’s ‘name’ is “Ada”'

  // Act
  const marks = curlyMarksIn(text)

  // Assert
  expect(marks).toEqual([
    { mark: '’', straight: "'", index: 10 },
    { mark: '‘', straight: "'", index: 13 },
    { mark: '’', straight: "'", index: 18 },
    { mark: '“', straight: '"', index: 23 },
    { mark: '”', straight: '"', index: 27 },
  ])
})

test('finds no curly mark in a text that holds straight marks alone', () => {
  // Arrange
  const text = `the person's "name"`

  // Act
  const marks = curlyMarksIn(text)

  // Assert
  expect(marks).toEqual([])
})

test('finds the American spellings of a sentence with the British word, in the case the American one has', () => {
  // Arrange
  const text =
    'Color fills a centered label, and the behavior of a gray COLOR stays.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([
    { word: 'Color', british: 'Colour', index: 0 },
    { word: 'centered', british: 'centred', index: 14 },
    { word: 'behavior', british: 'behaviour', index: 38 },
    { word: 'gray', british: 'grey', index: 52 },
    { word: 'COLOR', british: 'COLOUR', index: 57 },
  ])
})

test('leaves a British spelling alone, so that a sentence that follows the rule is never flagged', () => {
  // Arrange
  const text = 'The colour of a centred, labelled grey box and its behaviour.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([])
})

test('leaves a CSS name, a function, a quoted term, code and an address with the spelling their source gives', () => {
  // Arrange
  const text =
    'Set accent-color or prefers-color-scheme, call color-mix(), read "the gray text", `center`, https://example.test/color/gray.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([])
})

test('finds an English compound that begins with an American spelling, which is no CSS name', () => {
  // Arrange
  const text = 'A color-blind reader sees the accent-color.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([{ word: 'color', british: 'colour', index: 2 }])
})

test('flags the title of a page where a sentence repeats it, since a sentence is in one spelling', () => {
  // Arrange
  const text = 'An accent color is a color that stands out.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([
    { word: 'color', british: 'colour', index: 10 },
    { word: 'color', british: 'colour', index: 21 },
  ])
})

test('does not take a word that holds an American spelling for one, such as a name with letters on both sides', () => {
  // Arrange
  const text =
    'Colorado, the grayling and the centerpiece of a decentered theory.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([
    { word: 'centerpiece', british: 'centrepiece', index: 31 },
  ])
})

test('flags a verb that British spelling doubles a letter of, and leaves the -ize verbs, which British spelling writes too', () => {
  // Arrange
  const text = 'It was labeled and canceled, then organized and analyzed.'

  // Act
  const spellings = americanSpellingsIn(text)

  // Assert
  expect(spellings).toEqual([
    { word: 'labeled', british: 'labelled', index: 7 },
    { word: 'canceled', british: 'cancelled', index: 19 },
    { word: 'analyzed', british: 'analysed', index: 48 },
  ])
})
