// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'

import { changeAndFocusInPlace } from './focus-in-place.ts'

/**
 * Makes buttons named by their words.
 *
 * @param names - The words of each button, in order.
 * @returns The buttons.
 */
function buttonsOf(names: readonly string[]): HTMLButtonElement[] {
  return names.map((name) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = name
    return button
  })
}

/**
 * Puts a group of buttons on the page, named by their words.
 *
 * @param names - The words of each button, in order.
 * @returns The group.
 */
function groupOf(names: readonly string[]): HTMLElement {
  const group = document.createElement('div')
  group.replaceChildren(...buttonsOf(names))
  document.body.replaceChildren(group)
  return group
}

/**
 * Finds a button of a group by its words.
 *
 * @param group - The group.
 * @param name - The button's words.
 * @returns The button.
 */
function buttonOf(group: HTMLElement, name: string): HTMLElement {
  const button = [...group.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === name,
  )
  // A test that names a button the group lacks is wrong itself
  if (button === undefined) {
    throw new Error(`No button ${name}`)
  }
  return button
}

test('a suggestion that its press takes away hands the focus to the suggestion that slides into its place', () => {
  // Arrange
  const group = groupOf(['Salt', 'Basil', 'Pepper', 'Start timer'])
  const salt = buttonOf(group, 'Salt')
  salt.focus()

  // Act
  changeAndFocusInPlace(salt, group, () => {
    salt.remove()
  })

  // Assert
  expect(document.activeElement?.textContent).toBe('Basil')
})

test('a key whose press replaces every letter of the pad hands the focus to the new key in its place', () => {
  // Arrange
  const group = groupOf(['Alt', 'Esc', 'U', 'T', 'P'])
  const keyT = buttonOf(group, 'T')
  keyT.focus()

  // Act
  changeAndFocusInPlace(keyT, group, () => {
    group.replaceChildren(...buttonsOf(['Alt', 'Esc', 'F', 'E', 'V']))
  })

  // Assert
  expect(document.activeElement?.textContent).toBe('E')
})

test('the last button of a group that got shorter takes the focus when nothing stands in the place', () => {
  // Arrange
  const group = groupOf(['Alt', 'Esc', 'U', 'T', 'P'])
  const keyP = buttonOf(group, 'P')
  keyP.focus()

  // Act
  changeAndFocusInPlace(keyP, group, () => {
    group.replaceChildren(...buttonsOf(['Alt', 'Esc', 'F']))
  })

  // Assert
  expect(document.activeElement?.textContent).toBe('F')
})

test('a button that is off never takes the focus in the place of the pressed one', () => {
  // Arrange
  const group = groupOf(['Salt', 'Start timer'])
  const salt = buttonOf(group, 'Salt')
  salt.focus()
  const [share] = buttonsOf(['Share list'])

  // Act
  changeAndFocusInPlace(salt, group, () => {
    salt.remove()
    // A button that is off stands first, where the pressed one stood
    if (share !== undefined) {
      share.disabled = true
      group.prepend(share)
    }
  })

  // Assert
  expect(document.activeElement?.textContent).toBe('Start timer')
})

test('a button that its press keeps on the page keeps the focus', () => {
  // Arrange
  const group = groupOf(['Alt', 'Esc', 'C', 'Q'])
  const keyC = buttonOf(group, 'C')
  keyC.focus()

  // Act
  changeAndFocusInPlace(keyC, group, () => {
    group.append(document.createElement('span'))
  })

  // Assert
  expect(document.activeElement).toBe(keyC)
})

test('a suggestion that a finger or a mouse takes away hands the focus on with no keyboard ring', () => {
  // Arrange
  const group = groupOf(['Salt', 'Basil', 'Pepper'])
  const salt = buttonOf(group, 'Salt')
  const focusOfBasil = vi.spyOn(buttonOf(group, 'Basil'), 'focus')
  document.dispatchEvent(new Event('pointerdown'))

  // Act
  changeAndFocusInPlace(salt, group, () => {
    salt.remove()
  })

  // Assert
  expect(focusOfBasil).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: false,
  })
})

test('a key of the pad that Enter takes away hands the focus on with the keyboard ring', () => {
  // Arrange
  const group = groupOf(['Alt', 'Esc', 'U', 'T', 'P'])
  const keyT = buttonOf(group, 'T')
  const keyE = document.createElement('button')
  keyE.textContent = 'E'
  const focusOfE = vi.spyOn(keyE, 'focus')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))

  // Act
  changeAndFocusInPlace(keyT, group, () => {
    group.replaceChildren(...buttonsOf(['Alt', 'Esc', 'F']), keyE)
  })

  // Assert
  expect(focusOfE).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: true,
  })
})
