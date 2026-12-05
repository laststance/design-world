// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import AutoLightDark from './AutoLightDark.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<AutoLightDark />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds an element the page must have.
 *
 * @param selector - A CSS selector.
 * @returns The element.
 * @throws When the page has none.
 */
function found(selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector)
  // A page without the element is a mistake of the test
  if (element === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return element
}

/**
 * Finds an option of the switch by its words.
 *
 * @param words - The option's text.
 * @returns The option.
 * @throws When the switch has none.
 */
function option(words: string): HTMLElement {
  const element = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === words)
  // An option the switch lacks is a mistake of the test
  if (element === undefined) {
    throw new Error(`The switch has no option ${words}.`)
  }
  return element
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

test('Auto starts on a dark system, so the page opens dark and the sentence says what Auto follows', () => {
  // Arrange (the specimen has drawn itself in the setup above)
  // Act
  const theme = found('[data-mode-preview]').dataset.modeTheme
  const sentence = found('[role="status"]').textContent

  // Assert
  expect(theme).toBe('dark')
  expect(sentence).toBe(
    'Auto follows the system setting, which is dark: the page is dark.',
  )
  expect(option('Auto').getAttribute('aria-checked')).toBe('true')
})

test('pressing Light turns the page light even though the system is dark', async () => {
  // Arrange
  const light = option('Light')

  // Act
  await press(light)

  // Assert
  expect(found('[data-mode-preview]').dataset.modeTheme).toBe('light')
  expect(found('[role="status"]').textContent).toBe(
    'Light is chosen: the page is light, whatever the system says.',
  )
  expect(light.getAttribute('aria-checked')).toBe('true')
})

test('Auto follows the stand-in for the system: unticking it turns the page light', async () => {
  // Arrange
  const standIn = found('input[type="checkbox"]')

  // Act
  await press(standIn)

  // Assert
  expect(found('[data-mode-preview]').dataset.modeTheme).toBe('light')
  expect(found('[role="status"]').textContent).toBe(
    'Auto follows the system setting, which is light: the page is light.',
  )
})

test('a chosen theme does not follow the stand-in for the system', async () => {
  // Arrange
  await press(option('Dark'))
  const standIn = found('input[type="checkbox"]')

  // Act
  await press(standIn)

  // Assert
  expect(found('[data-mode-preview]').dataset.modeTheme).toBe('dark')
})

test('the rule that paints the root changes with the theme, so that a pull past the top shows the theme', async () => {
  // Arrange
  const before = found('[data-root-rule]').textContent

  // Act
  await press(option('Light'))
  const after = found('[data-root-rule]').textContent

  // Assert
  expect(before).toContain('background: #0d0d12;')
  expect(after).toContain('background: #f4f3ee;')
})
