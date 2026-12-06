// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { FadeStack } from './FadeStack.tsx'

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

/** Two layers, a stop square and a return arrow, which the tests lay on each other. */
const LAYERS = [
  { id: 'stop', node: <b>stop</b> },
  { id: 'clear', node: <i>clear</i> },
] as const

test('keeps both layers in the page and gives full opacity to the active one only', () => {
  // Arrange
  act(() => {
    root.render(<FadeStack active={['stop']} layers={LAYERS} />)
  })

  // Act
  const stop = container.querySelector('[data-fade-layer="stop"]')
  const clear = container.querySelector('[data-fade-layer="clear"]')

  // Assert
  expect(stop?.classList.contains('opacity-100')).toBe(true)
  expect(clear?.classList.contains('opacity-0')).toBe(true)
  expect(clear?.textContent).toBe('clear')
})

test('fades the old layer out and the new one in when the active layer changes, in the same elements', () => {
  // Arrange
  act(() => {
    root.render(<FadeStack active={['stop']} layers={LAYERS} />)
  })
  const stop = container.querySelector('[data-fade-layer="stop"]')

  // Act
  act(() => {
    root.render(<FadeStack active={['clear']} layers={LAYERS} />)
  })

  // Assert
  expect(container.querySelector('[data-fade-layer="stop"]')).toBe(stop)
  expect(stop?.classList.contains('opacity-0')).toBe(true)
  expect(
    container
      .querySelector('[data-fade-layer="clear"]')
      ?.classList.contains('opacity-100'),
  ).toBe(true)
})

test('moves only under motion-safe: no layer carries a transition class without it', () => {
  // Arrange
  act(() => {
    root.render(<FadeStack active={['stop']} layers={LAYERS} />)
  })

  // Act
  const classes = Array.from(
    container.querySelectorAll('[data-fade-layer]'),
  ).map((layer) => layer.className)

  // Assert
  expect(
    classes.every((name) => name.includes('motion-safe:transition-opacity')),
  ).toBe(true)
  expect(classes.every((name) => !/(^| )transition-/u.test(name))).toBe(true)
})

test('hides the layers that are not showing from assistive technology, and the whole stack only while it is a picture', () => {
  // Arrange
  act(() => {
    root.render(
      <FadeStack active={['stop']} isDecorative={false} layers={LAYERS} />,
    )
  })

  // Act
  const stack = container.querySelector('[data-fade-stack]')
  const clear = container.querySelector('[data-fade-layer="clear"]')
  const stop = container.querySelector('[data-fade-layer="stop"]')

  // Assert
  expect(stack?.getAttribute('aria-hidden')).toBeNull()
  expect(clear?.getAttribute('aria-hidden')).toBe('true')
  expect(stop?.getAttribute('aria-hidden')).toBeNull()
})
