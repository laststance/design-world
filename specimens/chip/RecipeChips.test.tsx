// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import RecipeChips from './RecipeChips.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<RecipeChips />)
  })
}

/**
 * Finds a button by the words it shows or its accessible name.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name ||
      candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Reads the status line, which says what the last press did.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Lists the dishes the list shows.
 *
 * @returns The dishes' names, in order.
 */
function shownDishes(): string[] {
  return Array.from(
    container.querySelectorAll('ul[aria-label="Dishes"] li'),
  ).map((item) => item.textContent)
}

/**
 * Lists the input chips of the field.
 *
 * @returns The ingredients' names, in order.
 */
function chipsOfField(): string[] {
  return Array.from(
    container.querySelectorAll('ul[aria-label="Ingredients"] li'),
  ).map((item) => item.firstChild?.textContent ?? '')
}

/**
 * Types a text into the field's text box the way a browser does, so that React sees the change.
 *
 * @param text - What is typed.
 */
async function typeIntoField(text: string): Promise<void> {
  const input = container.querySelector('input')
  // The specimen always has its text box
  if (input === null) {
    throw new Error('The specimen has no text box.')
  }
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

test('a filter chip says aria-pressed when it is on, shows a check mark, and narrows the dishes', async () => {
  // Arrange
  await drawSpecimen()
  const spicy = buttonNamed('Spicy')

  // Act
  await act(async () => {
    spicy.click()
  })

  // Assert
  expect(spicy.getAttribute('aria-pressed')).toBe('true')
  expect(spicy.querySelector('svg')).not.toBeNull()
  expect(shownDishes()).toEqual(['Chili noodles', 'Pepper chicken'])
  expect(statusLine()).toBe('Last press: Spicy is on. 2 dishes match.')
})

test('pressing a filter chip again takes the filter off and the Clear filters chip with it', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Spicy').click()
  })
  const hadClear = container.textContent.includes('Clear filters')

  // Act
  await act(async () => {
    buttonNamed('Spicy').click()
  })

  // Assert
  expect(hadClear).toBe(true)
  expect(buttonNamed('Spicy').getAttribute('aria-pressed')).toBe('false')
  expect(container.textContent).not.toContain('Clear filters')
  expect(shownDishes()).toHaveLength(6)
})

test('filters that no dish satisfies show a box that says to clear a filter, and Clear filters brings the dishes back', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Spicy').click()
    buttonNamed('Under 30 min').click()
    buttonNamed('Gluten-free').click()
  })
  const emptyText = container.textContent.includes(
    'No dish has every one of these.',
  )

  // Act
  await act(async () => {
    buttonNamed('Clear filters').click()
  })

  // Assert
  expect(emptyText).toBe(true)
  expect(shownDishes()).toHaveLength(6)
  expect(statusLine()).toBe('Last press: Filters cleared. 6 dishes match.')
})

test('Enter in the text box turns the text into an input chip and empties the box', async () => {
  // Arrange
  await drawSpecimen()
  await typeIntoField('Thyme')

  // Act
  await act(async () => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })

  // Assert
  expect(chipsOfField()).toEqual(['Garlic', 'Lemon', 'Thyme'])
  expect(container.querySelector('input')?.value).toBe('')
  expect(statusLine()).toBe('Last press: Thyme added. 3 in the list.')
})

test('pressing a suggestion chip adds that ingredient and the suggestion goes away', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Add Basil').click()
  })

  // Assert
  expect(chipsOfField()).toEqual(['Garlic', 'Lemon', 'Basil'])
  expect(container.querySelector('button[aria-label="Add Basil"]')).toBeNull()
})

test('the remove button is named after its chip, takes the chip out and puts the focus in the text box', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Remove Garlic').click()
  })

  // Assert
  expect(chipsOfField()).toEqual(['Lemon'])
  expect(document.activeElement).toBe(container.querySelector('input'))
  expect(statusLine()).toBe('Last press: Garlic removed. 1 ingredient left.')
})

test('Backspace in an empty text box removes the last chip, and in a box with text it removes nothing', async () => {
  // Arrange
  await drawSpecimen()
  const input = container.querySelector('input')
  await typeIntoField('Ti')

  // Act
  await act(async () => {
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }),
    )
  })
  const chipsWhileTyping = chipsOfField()
  await typeIntoField('')
  await act(async () => {
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }),
    )
  })

  // Assert
  expect(chipsWhileTyping).toEqual(['Garlic', 'Lemon'])
  expect(chipsOfField()).toEqual(['Garlic'])
})

test('a field with no chip says so in words and turns the Share list chip off', async () => {
  // Arrange
  await drawSpecimen()
  const shareWasReady = !buttonNamed('Share list').disabled

  // Act
  await act(async () => {
    buttonNamed('Remove Garlic').click()
  })
  await act(async () => {
    buttonNamed('Remove Lemon').click()
  })

  // Assert
  expect(shareWasReady).toBe(true)
  expect(container.textContent).toContain('No ingredients yet.')
  expect(buttonNamed('Share list').disabled).toBe(true)
})

test('the timer chip and Share list say what they would do and run nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Start 10 min timer').click()
  })
  const afterTimer = statusLine()
  await act(async () => {
    buttonNamed('Share list').click()
  })

  // Assert
  expect(afterTimer).toBe(
    'Last press: A 10 minute timer would start now. Nothing runs here.',
  )
  expect(statusLine()).toBe(
    'Last press: The list of 2 would be shared. Nothing is sent.',
  )
})

test('the key of states names every state of the chip, including the disabled one and the empty field', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Keyboard focus',
    'Press',
    'Selected',
    'Disabled',
    'Removable',
    'Removed',
    'Empty field',
    'Suggestion',
    'Touch',
  ])
})
