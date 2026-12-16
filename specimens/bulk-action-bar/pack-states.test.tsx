import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'

import {
  FLOATING_BAR_STATES,
  INSPECTOR_STATES,
  SMART_SELECT_STATES,
  STICKY_HEADER_STATES,
  TOOLBAR_SWAP_STATES,
} from './pack-states.tsx'

/** The names of the states of a key. */
function namesOf(states: readonly { readonly name: string }[]): string[] {
  return states.map((state) => state.name)
}

test('the inspector key names no check box state, since the inspector has no check box', () => {
  // Arrange
  const names = namesOf(INSPECTOR_STATES)

  // Act
  const checkBoxNames = names.filter((name) =>
    /check box|master|ticked pack/iu.test(name),
  )

  // Assert
  expect(checkBoxNames).toEqual([])
})

test('the inspector key names the states of a row and of the panel: hover, focus, selected, a modifier click, and the panel with none, one and several', () => {
  // Arrange
  const names = namesOf(INSPECTOR_STATES)

  // Act
  const expected = [
    'Row under the pointer',
    'Row focus',
    'Selected row',
    'Click with a modifier',
    'Panel with nothing selected',
    'Panel with one pack',
    'Panel with several',
    'Panel as a sheet on a phone',
  ]

  // Assert
  expect(names.filter((name) => expected.includes(name))).toEqual(expected)
})

test('the four variants with check boxes name the check box at rest, under the pointer, with the focus, ticked and mixed', () => {
  // Arrange
  const keys = [
    TOOLBAR_SWAP_STATES,
    FLOATING_BAR_STATES,
    STICKY_HEADER_STATES,
    SMART_SELECT_STATES,
  ]

  // Act
  const missing = keys.map((states) =>
    [
      'Check box at rest',
      'Check box hover',
      'Check box focus',
      'Ticked pack',
      'Mixed master box',
    ].filter((name) => !namesOf(states).includes(name)),
  )

  // Assert
  expect(missing).toEqual([[], [], [], []])
})

test('the floating bar and the sticky header, whose rows hide their check box at rest, name the box out of sight and under the pointer (#1028)', () => {
  // Arrange
  const keys = [FLOATING_BAR_STATES, STICKY_HEADER_STATES]

  // Act
  const missing = keys.map((states) =>
    ['Check box out of sight', 'Check box under the pointer'].filter(
      (name) => !namesOf(states).includes(name),
    ),
  )

  // Assert
  expect(missing).toEqual([[], []])
})

test("the inspector key's Delete asks again draws the words the live panel writes for its four packs, one of them locked: Delete 3, and the locked one skipped (Codex review of #1111)", () => {
  // Arrange
  const asking = INSPECTOR_STATES.find(
    (state) => state.id === 'inspector-delete-asks',
  )

  // Act
  const words = renderToStaticMarkup(<>{asking?.sample}</>)

  // Assert
  expect(words).toContain('Delete 4 packs?')
  expect(words).toContain('1 pack locked will be skipped.')
  expect(words).toContain('>Delete 3<')
  expect(words).not.toContain('This takes 4 packs out of the list.')
})
