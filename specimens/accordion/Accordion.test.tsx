// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Accordion from './Accordion.tsx'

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
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Accordion />)
  })
}

/**
 * Finds a header button by its words.
 *
 * @param title - The header's words.
 * @returns The button.
 * @throws When the page has none.
 */
function headerNamed(title: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('h2 button'),
  ).find((candidate) => candidate.textContent === title)
  // A header the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no header named ${title}.`)
  }
  return button
}

/**
 * Presses a header, as a mouse or a finger does.
 *
 * @param title - The header's words.
 */
function pressHeader(title: string): void {
  act(() => {
    headerNamed(title).click()
  })
}

/**
 * Chooses how many panels may stand open, by pressing the radio of that name.
 *
 * @param name - The radio's words.
 * @throws When the page has no such radio.
 */
function chooseMode(name: string): void {
  const radio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A radio the page does not have is a mistake of the test
  if (radio === undefined) {
    throw new Error(`The page has no radio named ${name}.`)
  }
  act(() => {
    radio.click()
  })
}

/**
 * Reads the line under the heading that says which panels stand open.
 *
 * @returns Its words.
 */
function summaryText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the list starts with the delivery panel open and the other headers collapsed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const delivery = headerNamed('Delivery times')
  const returns = headerNamed('Returns')

  // Assert
  expect(delivery.getAttribute('aria-expanded')).toBe('true')
  expect(returns.getAttribute('aria-expanded')).toBe('false')
  expect(summaryText()).toBe('Open now: Delivery times.')
})

test('pressing a collapsed header in one-at-a-time mode opens it and closes the open one', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressHeader('Returns')

  // Assert
  expect(headerNamed('Returns').getAttribute('aria-expanded')).toBe('true')
  expect(headerNamed('Delivery times').getAttribute('aria-expanded')).toBe(
    'false',
  )
  expect(summaryText()).toBe('Open now: Returns.')
})

test('pressing the open header closes its panel and the summary says every panel is closed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressHeader('Delivery times')

  // Assert
  expect(headerNamed('Delivery times').getAttribute('aria-expanded')).toBe(
    'false',
  )
  expect(summaryText()).toBe('Every panel is closed.')
})

test('in several-at-once mode a second panel opens beside the first', async () => {
  // Arrange
  await drawSpecimen()
  chooseMode('Several at once')

  // Act
  pressHeader('Sizing guide')

  // Assert
  expect(headerNamed('Delivery times').getAttribute('aria-expanded')).toBe(
    'true',
  )
  expect(headerNamed('Sizing guide').getAttribute('aria-expanded')).toBe('true')
  expect(summaryText()).toBe('Open now: Delivery times, Sizing guide.')
})

test('switching from several to one at a time closes every panel but the first open one', async () => {
  // Arrange
  await drawSpecimen()
  chooseMode('Several at once')
  pressHeader('Returns')
  pressHeader('Sizing guide')

  // Act
  chooseMode('One at a time')

  // Assert
  expect(summaryText()).toBe('Open now: Delivery times.')
})

test('the gift wrapping header is switched off and pressing it changes nothing', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressHeader('Gift wrapping')

  // Assert
  expect(headerNamed('Gift wrapping').hasAttribute('data-disabled')).toBe(true)
  expect(headerNamed('Gift wrapping').getAttribute('aria-expanded')).toBe(
    'false',
  )
  expect(summaryText()).toBe('Open now: Delivery times.')
})

test('the report says what aria-expanded each header gives and that the last one is switched off', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const reportLines = Array.from(
    container.querySelectorAll('section[aria-labelledby="report-heading"] dd'),
  ).map((line) => line.textContent)

  // Assert
  expect(reportLines).toEqual([
    'aria-expanded="true"',
    'aria-expanded="false"',
    'aria-expanded="false"',
    'switched off',
  ])
})

test('the state key names collapsed, expanded, hover, focus, press and disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Collapsed',
    'Expanded',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
  ])
})
