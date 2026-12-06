// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import {
  ArrowIcon,
  CheckIcon,
  ChevronDownIcon,
  NextLevelIcon,
  PreviousLevelIcon,
} from './popup-icons.tsx'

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

test('draws every popup icon with a stroke of 2 on its 24 grid, as thin as the method asks for beside text of weight 400 and 500', async () => {
  // Arrange
  const icons = (
    <>
      <CheckIcon />
      <ChevronDownIcon />
      <NextLevelIcon />
      <PreviousLevelIcon />
      <ArrowIcon direction="right" />
    </>
  )

  // Act
  await act(async () => {
    root.render(icons)
  })

  // Assert
  const strokes = [...container.querySelectorAll('svg')].map((icon) =>
    icon.getAttribute('stroke-width'),
  )
  expect(strokes).toEqual(['2', '2', '2', '2', '2'])
})

test('hides every popup icon from assistive technology, because the words beside it say what it says', async () => {
  // Arrange
  const icons = (
    <>
      <CheckIcon />
      <ChevronDownIcon />
      <NextLevelIcon />
      <PreviousLevelIcon />
      <ArrowIcon direction="up" />
    </>
  )

  // Act
  await act(async () => {
    root.render(icons)
  })

  // Assert
  const hidden = [...container.querySelectorAll('svg')].map((icon) =>
    icon.getAttribute('aria-hidden'),
  )
  expect(hidden).toEqual(['true', 'true', 'true', 'true', 'true'])
})
