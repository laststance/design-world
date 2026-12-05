// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import {
  FORMATS,
  formatForShortcut,
  isDocumentEmpty,
  keptDocumentOf,
  marksFrom,
  NO_MARKS,
  sameMarks,
  sentenceForToggle,
} from './document-model.ts'

/**
 * Makes an editing region that holds some markup, the way an engine would leave it after an edit.
 *
 * @param markup - The region's inner markup.
 * @returns The region.
 */
function regionOf(markup: string): HTMLElement {
  // The parser reads the markup into a document of its own, in which nothing runs
  return new DOMParser().parseFromString(markup, 'text/html').body
}

/**
 * Makes a key press with the modifiers a test names.
 *
 * @param key - The key's name.
 * @param modifiers - The modifiers that are held.
 * @returns The press, in the shape the shortcut check reads.
 */
function press(
  key: string,
  modifiers: Partial<
    Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>
  > = {},
): Parameters<typeof formatForShortcut>[0] {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...modifiers,
  }
}

test('the toolbar has three marks of text and two kinds of list, each with its editing command', () => {
  // Arrange
  const formats = FORMATS

  // Act
  const summary = formats.map((format) => [format.label, format.command])

  // Assert
  expect(summary).toEqual([
    ['Bold', 'bold'],
    ['Italic', 'italic'],
    ['Underline', 'underline'],
    ['Bulleted list', 'insertUnorderedList'],
    ['Numbered list', 'insertOrderedList'],
  ])
})

test('the marks are read from what the browser says about each command', () => {
  // Arrange
  const isOn = (command: string): boolean =>
    command === 'bold' || command === 'insertOrderedList'

  // Act
  const marks = marksFrom(isOn)

  // Assert
  expect(marks).toEqual({
    bold: true,
    italic: false,
    underline: false,
    'bulleted-list': false,
    'numbered-list': true,
  })
})

test('two readings of the marks are the same only when every format agrees', () => {
  // Arrange
  const bold = { ...NO_MARKS, bold: true }

  // Act
  const results = [
    sameMarks(NO_MARKS, { ...NO_MARKS }),
    sameMarks(NO_MARKS, bold),
    sameMarks(bold, { ...bold, 'numbered-list': true }),
  ]

  // Assert
  expect(results).toEqual([true, false, false])
})

test('Ctrl or Cmd with B, I or U is the shortcut of bold, italic or underline, in either case of the letter', () => {
  // Arrange
  const presses = [
    press('b', { ctrlKey: true }),
    press('I', { metaKey: true }),
    press('u', { ctrlKey: true }),
  ]

  // Act
  const labels = presses.map((entry) => formatForShortcut(entry)?.label)

  // Assert
  expect(labels).toEqual(['Bold', 'Italic', 'Underline'])
})

test('a letter alone, Shift or Alt with it, both Ctrl and Cmd, and another letter are not shortcuts of the editor', () => {
  // Arrange
  const presses = [
    press('b'),
    press('b', { ctrlKey: true, shiftKey: true }),
    press('b', { metaKey: true, altKey: true }),
    press('b', { ctrlKey: true, metaKey: true }),
    press('z', { ctrlKey: true }),
  ]

  // Act
  const results = presses.map((entry) => formatForShortcut(entry))

  // Assert
  expect(results).toEqual([null, null, null, null, null])
})

test('the sentence for a switch names the format and says on or off', () => {
  // Arrange
  const [bold, , , bulleted] = FORMATS

  // Act
  const sentences =
    bold === undefined || bulleted === undefined
      ? []
      : [sentenceForToggle(bold, true), sentenceForToggle(bulleted, false)]

  // Assert
  expect(sentences).toEqual(['Bold is on.', 'Bulleted list is off.'])
})

test('a region with no text and no list is empty, one with text or with a list is not', () => {
  // Arrange
  const regions = [
    regionOf(''),
    regionOf('<p><br></p>'),
    regionOf('  '),
    regionOf('<p>Hello</p>'),
    regionOf('<ul><li><br></li></ul>'),
  ]

  // Act
  const answers = regions.map((region) => isDocumentEmpty(region))

  // Assert
  expect(answers).toEqual([true, true, true, false, false])
})

test('an empty region keeps no document', () => {
  // Arrange
  const regions = [
    regionOf(''),
    regionOf('<p><br></p>'),
    regionOf('<div></div>'),
  ]

  // Act
  const kept = regions.map((region) => keptDocumentOf(region))

  // Assert
  expect(kept).toEqual(['', '', ''])
})

test('paragraphs keep bold, italic and underlined text, whether the engine wrote tags or style', () => {
  // Arrange
  const region = regionOf(
    '<p><b>Bold</b> and <i>italic</i> and <u>under</u></p>' +
      '<p><span style="font-weight: bold">Styled</span> <span style="font-style: italic">text</span> <span style="text-decoration-line: underline">here</span></p>',
  )

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe(
    '<p><strong>Bold</strong> and <em>italic</em> and <u>under</u></p>\n' +
      '<p><strong>Styled</strong> <em>text</em> <u>here</u></p>',
  )
})

test('marks can be nested in any order and come out in one order', () => {
  // Arrange
  const region = regionOf('<p><u><i><b>All three</b></i></u></p>')

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe('<p><u><em><strong>All three</strong></em></u></p>')
})

test('lists keep one item to a line and an empty item leaves an empty line', () => {
  // Arrange
  const region = regionOf(
    '<ul><li>First</li><li><b>Second</b></li></ul><ol><li>One</li><li><br></li></ol>',
  )

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe(
    '<ul>\n  <li>First</li>\n  <li><strong>Second</strong></li>\n</ul>\n<ol>\n  <li>One</li>\n  <li></li>\n</ol>',
  )
})

test('text typed straight into the region, a div and a line break all become paragraphs, so that the engines keep one document', () => {
  // Arrange
  const region = regionOf(
    'Loose <b>words</b><br>after a break<div>in a div</div>',
  )

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe(
    '<p>Loose <strong>words</strong></p>\n<p>after a break</p>\n<p>in a div</p>',
  )
})

test('a line break inside a paragraph stays, and the one that ends the paragraph goes', () => {
  // Arrange
  const region = regionOf('<p>One<br>Two<br></p>')

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe('<p>One<br>Two</p>')
})

test('markup a paste carried is unwrapped to its text, and characters that read as markup are escaped', () => {
  // Arrange
  const region = regionOf(
    '<p>a &lt; b &amp; <a href="https://example.test">link</a> <font color="red">red</font><!-- note --></p>',
  )

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe('<p>a &lt; b &amp; link red</p>')
})

test('the no-break space an engine types for a space at the end of a line is kept as a plain space', () => {
  // Arrange
  const region = regionOf('<p>Pack&nbsp;<b>light</b></p>')

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe('<p>Pack <strong>light</strong></p>')
})
