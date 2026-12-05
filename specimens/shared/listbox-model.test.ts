import { expect, test } from 'vitest'

import {
  eventForKey,
  extendTypeahead,
  groupsOf,
  initialListboxState,
  isTypeaheadKey,
  rangeBetween,
  reduceListbox,
  typeaheadTarget,
} from './listbox-model.ts'
import type { ListboxOption } from './listbox-model.ts'

/** Five options in two groups; Delta is off and Echo comes after it. */
const OPTIONS: readonly ListboxOption[] = [
  { id: 'alpha', label: 'Alpha', group: 'First' },
  { id: 'bravo', label: 'Bravo', group: 'First' },
  { id: 'charlie', label: 'Charlie', group: 'Second' },
  { id: 'delta', label: 'Delta', group: 'Second', isDisabled: true },
  { id: 'echo', label: 'Echo', group: 'Second' },
]

test('moving the focus in a list where the focus chooses chooses the option it lands on', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const after = reduceListbox(OPTIONS, 'follows-focus', state, {
    type: 'focus',
    id: 'bravo',
  })

  // Assert
  expect(after).toEqual({
    focusedId: 'bravo',
    selectedIds: ['bravo'],
    anchorId: 'bravo',
  })
})

test('moving the focus in a list where Space chooses leaves the choice where it was', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const after = reduceListbox(OPTIONS, 'single', state, {
    type: 'focus',
    id: 'charlie',
  })

  // Assert
  expect(after.focusedId).toBe('charlie')
  expect(after.selectedIds).toEqual(['alpha'])
})

test('the focus lands on a disabled option without choosing it, even where the focus chooses', () => {
  // Arrange
  const state = initialListboxState('charlie', ['charlie'])

  // Act
  const after = reduceListbox(OPTIONS, 'follows-focus', state, {
    type: 'focus',
    id: 'delta',
  })

  // Assert
  expect(after.focusedId).toBe('delta')
  expect(after.selectedIds).toEqual(['charlie'])
})

test('choosing an option in a list of one choice replaces the earlier choice', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const after = reduceListbox(OPTIONS, 'single', state, {
    type: 'choose',
    id: 'echo',
  })

  // Assert
  expect(after.selectedIds).toEqual(['echo'])
  expect(after.focusedId).toBe('echo')
})

test('choosing a disabled option only moves the focus onto it', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const after = reduceListbox(OPTIONS, 'single', state, {
    type: 'choose',
    id: 'delta',
  })

  // Assert
  expect(after.selectedIds).toEqual(['alpha'])
  expect(after.focusedId).toBe('delta')
})

test('toggling flips one option of a list of several and keeps the others', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const added = reduceListbox(OPTIONS, 'multiple', state, {
    type: 'toggle',
    id: 'charlie',
  })
  const removed = reduceListbox(OPTIONS, 'multiple', added, {
    type: 'toggle',
    id: 'alpha',
  })

  // Assert
  expect(added.selectedIds).toEqual(['alpha', 'charlie'])
  expect(added.anchorId).toBe('charlie')
  expect(removed.selectedIds).toEqual(['charlie'])
  expect(removed.anchorId).toBe('charlie')
})

test('toggling a disabled option changes no choice', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const after = reduceListbox(OPTIONS, 'multiple', state, {
    type: 'toggle',
    id: 'delta',
  })

  // Assert
  expect(after.selectedIds).toEqual(['alpha'])
  expect(after.focusedId).toBe('delta')
})

test('a range chooses every option that can be chosen between its ends and leaves the disabled one out', () => {
  // Arrange
  const state = initialListboxState('bravo', ['bravo'])

  // Act
  const after = reduceListbox(OPTIONS, 'multiple', state, {
    type: 'range',
    fromId: 'bravo',
    toId: 'echo',
    focusId: 'echo',
  })

  // Assert
  expect(after.selectedIds).toEqual(['bravo', 'charlie', 'echo'])
  expect(after.focusedId).toBe('echo')
})

test('a range counts the same whichever end comes first in the list', () => {
  // Arrange
  const options = OPTIONS

  // Act
  const ids = rangeBetween(options, 'charlie', 'alpha')

  // Assert
  expect(ids).toEqual(['alpha', 'bravo', 'charlie'])
})

test('a range from an id that is not in the list chooses nothing', () => {
  // Arrange
  const options = OPTIONS

  // Act
  const ids = rangeBetween(options, 'missing', 'alpha')

  // Assert
  expect(ids).toEqual([])
})

test('Select all chooses every option that can be chosen and keeps a disabled option as it was', () => {
  // Arrange
  const options: readonly ListboxOption[] = [
    ...OPTIONS.slice(0, 3),
    { id: 'locked', label: 'Locked', isDisabled: true },
  ]
  const state = initialListboxState('alpha', ['locked'])

  // Act
  const after = reduceListbox(options, 'multiple', state, { type: 'all' })

  // Assert
  expect(after.selectedIds).toEqual(['alpha', 'bravo', 'charlie', 'locked'])
})

test('Select all a second time clears every choice except a disabled option that was chosen', () => {
  // Arrange
  const options: readonly ListboxOption[] = [
    ...OPTIONS.slice(0, 3),
    { id: 'locked', label: 'Locked', isDisabled: true },
  ]
  const everyone = reduceListbox(
    options,
    'multiple',
    initialListboxState('alpha', ['locked']),
    { type: 'all' },
  )

  // Act
  const cleared = reduceListbox(options, 'multiple', everyone, { type: 'all' })

  // Assert
  expect(cleared.selectedIds).toEqual(['locked'])
})

test('Down and Up move the focus one option and stop at the ends', () => {
  // Arrange
  const first = initialListboxState('alpha', [])
  const last = initialListboxState('echo', [])

  // Act
  const down = eventForKey(OPTIONS, 'single', first, {
    key: 'ArrowDown',
    shiftKey: false,
    ctrlKey: false,
  })
  const upAtStart = eventForKey(OPTIONS, 'single', first, {
    key: 'ArrowUp',
    shiftKey: false,
    ctrlKey: false,
  })
  const downAtEnd = eventForKey(OPTIONS, 'single', last, {
    key: 'ArrowDown',
    shiftKey: false,
    ctrlKey: false,
  })

  // Assert
  expect(down).toEqual({ type: 'focus', id: 'bravo' })
  expect(upAtStart).toEqual({ type: 'focus', id: 'alpha' })
  expect(downAtEnd).toEqual({ type: 'focus', id: 'echo' })
})

test('Home and End move the focus to the first and the last option', () => {
  // Arrange
  const state = initialListboxState('charlie', [])

  // Act
  const home = eventForKey(OPTIONS, 'single', state, {
    key: 'Home',
    shiftKey: false,
    ctrlKey: false,
  })
  const end = eventForKey(OPTIONS, 'single', state, {
    key: 'End',
    shiftKey: false,
    ctrlKey: false,
  })

  // Assert
  expect(home).toEqual({ type: 'focus', id: 'alpha' })
  expect(end).toEqual({ type: 'focus', id: 'echo' })
})

test('Space flips the focused option in a list of several and chooses it in a list of one', () => {
  // Arrange
  const state = initialListboxState('bravo', [])

  // Act
  const several = eventForKey(OPTIONS, 'multiple', state, {
    key: ' ',
    shiftKey: false,
    ctrlKey: false,
  })
  const one = eventForKey(OPTIONS, 'single', state, {
    key: ' ',
    shiftKey: false,
    ctrlKey: false,
  })

  // Assert
  expect(several).toEqual({ type: 'toggle', id: 'bravo' })
  expect(one).toEqual({ type: 'choose', id: 'bravo' })
})

test('Enter chooses in a list of one choice and does nothing in a list of several', () => {
  // Arrange
  const state = initialListboxState('bravo', [])

  // Act
  const one = eventForKey(OPTIONS, 'single', state, {
    key: 'Enter',
    shiftKey: false,
    ctrlKey: false,
  })
  const several = eventForKey(OPTIONS, 'multiple', state, {
    key: 'Enter',
    shiftKey: false,
    ctrlKey: false,
  })

  // Assert
  expect(one).toEqual({ type: 'choose', id: 'bravo' })
  expect(several).toBeNull()
})

test('Shift and Down in a list of several move the focus and flip the option it lands on', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const event = eventForKey(OPTIONS, 'multiple', state, {
    key: 'ArrowDown',
    shiftKey: true,
    ctrlKey: false,
  })

  // Assert
  expect(event).toEqual({ type: 'step-toggle', id: 'bravo' })
})

test('Shift and Down in a list of one choice only move the focus', () => {
  // Arrange
  const state = initialListboxState('alpha', ['alpha'])

  // Act
  const event = eventForKey(OPTIONS, 'single', state, {
    key: 'ArrowDown',
    shiftKey: true,
    ctrlKey: false,
  })

  // Assert
  expect(event).toEqual({ type: 'focus', id: 'bravo' })
})

test('Shift and Space choose the range from the last choice to the focused option', () => {
  // Arrange
  const state = {
    focusedId: 'echo',
    selectedIds: ['alpha'],
    anchorId: 'alpha',
  }

  // Act
  const event = eventForKey(OPTIONS, 'multiple', state, {
    key: ' ',
    shiftKey: true,
    ctrlKey: false,
  })

  // Assert
  expect(event).toEqual({
    type: 'range',
    fromId: 'alpha',
    toId: 'echo',
    focusId: 'echo',
  })
})

test('Control, Shift and End choose from the focused option to the last and move the focus there', () => {
  // Arrange
  const state = initialListboxState('bravo', [])

  // Act
  const event = eventForKey(OPTIONS, 'multiple', state, {
    key: 'End',
    shiftKey: true,
    ctrlKey: true,
  })

  // Assert
  expect(event).toEqual({
    type: 'range',
    fromId: 'bravo',
    toId: 'echo',
    focusId: 'echo',
  })
})

test('Control and A choose all in a list of several and mean nothing in a list of one choice', () => {
  // Arrange
  const state = initialListboxState('alpha', [])

  // Act
  const several = eventForKey(OPTIONS, 'multiple', state, {
    key: 'a',
    shiftKey: false,
    ctrlKey: true,
  })
  const one = eventForKey(OPTIONS, 'single', state, {
    key: 'a',
    shiftKey: false,
    ctrlKey: true,
  })

  // Assert
  expect(several).toEqual({ type: 'all' })
  expect(one).toBeNull()
})

test('a key the listbox does not take, such as Tab, gives no event', () => {
  // Arrange
  const state = initialListboxState('alpha', [])

  // Act
  const event = eventForKey(OPTIONS, 'multiple', state, {
    key: 'Tab',
    shiftKey: false,
    ctrlKey: false,
  })

  // Assert
  expect(event).toBeNull()
})

test('a letter, a digit and a sign are typeahead keys, and Space, a modified letter and a named key are not', () => {
  // Arrange
  const plain = { ctrlKey: false, metaKey: false, altKey: false }

  // Act
  const results = [
    isTypeaheadKey({ key: 'g', ...plain }),
    isTypeaheadKey({ key: '7', ...plain }),
    isTypeaheadKey({ key: ' ', ...plain }),
    isTypeaheadKey({ key: 'Enter', ...plain }),
    isTypeaheadKey({ key: 'g', ...plain, ctrlKey: true }),
    isTypeaheadKey({ key: 'g', ...plain, metaKey: true }),
    isTypeaheadKey({ key: 'g', ...plain, altKey: true }),
  ]

  // Assert
  expect(results).toEqual([true, true, false, false, false, false, false])
})

test('letters typed close together build one word and a pause starts a new one', () => {
  // Arrange
  const word = 'ch'

  // Act
  const together = extendTypeahead(word, 'A', 200)
  const afterPause = extendTypeahead(word, 'A', 900)

  // Assert
  expect(together).toBe('cha')
  expect(afterPause).toBe('a')
})

test('a typed letter jumps to the next option that starts with it, wrapping round the end', () => {
  // Arrange
  const options: readonly ListboxOption[] = [
    { id: 'cat', label: 'Cat' },
    { id: 'dog', label: 'Dog' },
    { id: 'cow', label: 'Cow' },
  ]

  // Act
  const fromTop = typeaheadTarget(options, 'cat', 'c')
  const wrapped = typeaheadTarget(options, 'cow', 'c')

  // Assert
  expect(fromTop).toBe('cow')
  expect(wrapped).toBe('cat')
})

test('the same letter typed again and again steps through the options that start with it', () => {
  // Arrange
  const options: readonly ListboxOption[] = [
    { id: 'cat', label: 'Cat' },
    { id: 'dog', label: 'Dog' },
    { id: 'cow', label: 'Cow' },
  ]

  // Act
  const target = typeaheadTarget(options, 'cat', 'cc')

  // Assert
  expect(target).toBe('cow')
})

test('a longer typed word narrows the match from the focused option instead of leaving it', () => {
  // Arrange
  const options: readonly ListboxOption[] = [
    { id: 'cat', label: 'Cat' },
    { id: 'cow', label: 'Cow' },
    { id: 'cobra', label: 'Cobra' },
  ]

  // Act
  const target = typeaheadTarget(options, 'cow', 'cob')

  // Assert
  expect(target).toBe('cobra')
})

test('a typed word that no option starts with finds nothing', () => {
  // Arrange
  const options: readonly ListboxOption[] = [{ id: 'cat', label: 'Cat' }]

  // Act
  const target = typeaheadTarget(options, 'cat', 'z')

  // Assert
  expect(target).toBeNull()
})

test('neighbours with the same heading form a group and options without a heading stand alone', () => {
  // Arrange
  const options: readonly ListboxOption[] = [
    { id: 'plain', label: 'Plain' },
    { id: 'one', label: 'One', group: 'Letters' },
    { id: 'two', label: 'Two', group: 'Letters' },
  ]

  // Act
  const groups = groupsOf(options)

  // Assert
  expect(groups.map((group) => [group.label, group.options.length])).toEqual([
    [undefined, 1],
    ['Letters', 2],
  ])
})
