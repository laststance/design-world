// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { keptDocumentOf } from './document-model.ts'
import {
  editorReducer,
  initialEditorState,
  SAMPLE_HTML,
} from './editor-state.ts'

/** The document the sample note keeps, written out here so that no test takes its expected value from the page. */
const SAMPLE_DOCUMENT =
  '<p><strong>Packing list</strong> for the lake weekend. Bring <em>warm layers</em> and a <u>paper map</u>.</p>\n' +
  '<ul>\n  <li>Tent and stakes</li>\n  <li>Water filter</li>\n  <li>Card games</li>\n</ul>\n' +
  '<p>Leave by nine on Saturday.</p>'

/** The marks of a caret in plain text: nothing is on. */
const PLAIN_MARKS = {
  bold: false,
  italic: false,
  underline: false,
  'bulleted-list': false,
  'numbered-list': false,
}

test('the sample note keeps the document that the page writes under it before the browser has drawn anything', () => {
  // Arrange
  const region = new DOMParser().parseFromString(SAMPLE_HTML, 'text/html').body

  // Act
  const kept = keptDocumentOf(region)

  // Assert
  expect(kept).toBe(SAMPLE_DOCUMENT)
})

test('the editor starts with the sample, no format on, a region that can be changed and the first sentence', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const summary = [
    state.isEmpty,
    state.isReadOnly,
    state.kept === SAMPLE_DOCUMENT,
    state.message,
  ]

  // Assert
  expect(state.marks).toEqual(PLAIN_MARKS)
  expect(summary).toEqual([false, false, true, 'Nothing formatted yet.'])
})

test('a new reading of the marks replaces the old one, and the same reading changes nothing at all', () => {
  // Arrange
  const state = initialEditorState()
  const bold = { ...PLAIN_MARKS, bold: true }

  // Act
  const changed = editorReducer(state, { type: 'marks', marks: bold })
  const same = editorReducer(changed, { type: 'marks', marks: { ...bold } })

  // Assert
  expect(changed.marks).toEqual(bold)
  expect(same).toBe(changed)
})

test('a read of the region sets whether it is empty and what it keeps, and keeps the sentence unless it brings a new one', () => {
  // Arrange
  const state = editorReducer(initialEditorState(), {
    type: 'say',
    message: 'Bold is on.',
  })

  // Act
  const quiet = editorReducer(state, {
    type: 'content',
    isEmpty: true,
    kept: '',
  })
  const loud = editorReducer(state, {
    type: 'content',
    isEmpty: false,
    kept: '<p>Hi</p>',
    message: 'Sample note loaded.',
  })

  // Assert
  expect([quiet.isEmpty, quiet.kept, quiet.message]).toEqual([
    true,
    '',
    'Bold is on.',
  ])
  expect([loud.isEmpty, loud.kept, loud.message]).toEqual([
    false,
    '<p>Hi</p>',
    'Sample note loaded.',
  ])
})

test('switching to read only says that typing and formatting are off, and switching back says editing is on', () => {
  // Arrange
  const state = initialEditorState()

  // Act
  const readOnly = editorReducer(state, {
    type: 'set-read-only',
    isReadOnly: true,
  })
  const editable = editorReducer(readOnly, {
    type: 'set-read-only',
    isReadOnly: false,
  })

  // Assert
  expect(readOnly.isReadOnly).toBe(true)
  expect(readOnly.message).toBe('Read only. Typing and formatting are off.')
  expect(editable.isReadOnly).toBe(false)
  expect(editable.message).toBe('Editing is on.')
})
