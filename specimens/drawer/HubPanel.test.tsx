// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { HubPanel } from './HubPanel.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The ids of the games whose tiles the test pressed, in order. */
let chosen: string[]

beforeEach(async () => {
  chosen = []
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(
      <HubPanel
        drawerGameId="cloud-hop"
        drawerId="drawer-1"
        isDrawerOpen
        onChoose={(id) => {
          chosen.push(id)
        }}
      />,
    )
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Finds the section of the hub that a heading names.
 *
 * @param heading - The section's heading.
 * @returns The section.
 * @throws When the hub has no such section.
 */
function section(heading: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('section')).find(
    (candidate) => candidate.querySelector('h2')?.textContent === heading,
  )
  // A section the hub lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The hub has no section ${heading}.`)
  }
  return found
}

/**
 * Finds a button of the hub by its words.
 *
 * @param words - The button's text.
 * @returns The first button with that text.
 * @throws When the hub has no such button.
 */
function button(words: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === words,
  )
  // A button the hub lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The hub has no button ${words}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Types words into the search field the way a person does: the field's value changes and an input event follows.
 *
 * @param words - What the person typed.
 */
async function type(words: string): Promise<void> {
  const field = container.querySelector('input')
  // A hub with no field is a mistake of the test
  if (field === null) {
    throw new Error('The hub has no search field.')
  }
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, words)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

test('lists the seven games under Recommended for you before anything is typed or chosen', () => {
  // Arrange
  const recommended = section('Recommended for you')

  // Act
  const titles = Array.from(recommended.querySelectorAll('button')).map(
    (tile) => tile.textContent,
  )

  // Assert
  expect(titles).toEqual([
    'Marble Mill',
    'Tile Tumble',
    'Word Orchard',
    'Cloud Hop',
    'Bead Slide',
    'Lantern Run',
    'Kite Circuit',
  ])
})

test('narrows the list to the racing games when the Racing chip is pressed, and back when it is pressed again', async () => {
  // Arrange
  const chip = button('racing')

  // Act
  await press(chip)
  const whileOn = section('Recommended for you').querySelectorAll('button')
  const isPressedWhileOn = chip.getAttribute('aria-pressed')
  await press(chip)
  const afterwards = section('Recommended for you').querySelectorAll('button')

  // Assert
  expect(whileOn).toHaveLength(2)
  expect(isPressedWhileOn).toBe('true')
  expect(afterwards).toHaveLength(7)
})

test('says that no game matches when the search finds nothing, and Clear brings every game back', async () => {
  // Arrange
  await type('zzz')

  // Act
  const message = container.querySelector('[role="status"]')?.textContent
  await press(button('Clear'))

  // Assert
  expect(message).toContain('No game matches')
  expect(
    section('Recommended for you').querySelectorAll('button'),
  ).toHaveLength(7)
  expect(container.querySelector('input')?.value).toBe('')
})

test('steps the staff pick on from Marble Mill to Cloud Hop, and says which of three it shows', async () => {
  // Arrange
  const pick = section('Staff pick')
  const before = pick.textContent

  // Act
  await press(button('Next pick'))
  const after = section('Staff pick').textContent

  // Assert
  expect(before).toContain('Marble Mill')
  expect(before).toContain('1 of 3')
  expect(after).toContain('Cloud Hop')
  expect(after).toContain('2 of 3')
})

test('tells the drawer which game a pressed tile names, and marks the tile of the game the drawer shows as expanded', async () => {
  // Arrange
  const recommended = section('Recommended for you')
  const cloudHopTile = Array.from(recommended.querySelectorAll('button')).find(
    (tile) => tile.textContent === 'Cloud Hop',
  )
  const beadSlideTile = Array.from(recommended.querySelectorAll('button')).find(
    (tile) => tile.textContent === 'Bead Slide',
  )

  // Act
  await press(beadSlideTile ?? container)

  // Assert
  expect(chosen).toEqual(['bead-slide'])
  expect(cloudHopTile?.getAttribute('aria-expanded')).toBe('true')
  expect(beadSlideTile?.getAttribute('aria-expanded')).toBe('false')
  expect(cloudHopTile?.getAttribute('aria-controls')).toBe('drawer-1')
})
