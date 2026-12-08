// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { AppScreen } from './AppScreen.tsx'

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

test('draws the shared rail beside the main area by default, as every earlier specimen has it', async () => {
  // Arrange
  const screen = <AppScreen>Files</AppScreen>

  // Act
  await act(async () => {
    root.render(screen)
  })

  // Assert
  expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull()
  expect(container.querySelector('main')?.textContent).toBe('Files')
  expect(container.firstElementChild?.className).toContain('md:flex-row')
})

test('leaves the rail out and stands the start column before the main area when it is asked to', async () => {
  // Arrange
  const screen = (
    <AppScreen hasRail={false} start={<nav aria-label="Sidebar">Links</nav>}>
      Page
    </AppScreen>
  )

  // Act
  await act(async () => {
    root.render(screen)
  })

  // Assert
  expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
  expect(container.firstElementChild?.firstElementChild?.tagName).toBe('NAV')
  expect(container.firstElementChild?.lastElementChild?.tagName).toBe('MAIN')
})

test('stands a bar across the top over a row of columns when it is given one', async () => {
  // Arrange
  const screen = (
    <AppScreen
      aside={<nav aria-label="Outline">Headings</nav>}
      hasRail={false}
      top={<header>Bar</header>}
    >
      Page
    </AppScreen>
  )

  // Act
  await act(async () => {
    root.render(screen)
  })

  // Assert
  expect(container.firstElementChild?.firstElementChild?.tagName).toBe('HEADER')
  expect(container.firstElementChild?.className).not.toContain('md:flex-row')
  expect(container.querySelector('main')?.nextElementSibling?.tagName).toBe(
    'NAV',
  )
})

test('draws four marks on the rail, hidden from assistive technology and out of the Tab order, so that the rail never reads as four blank squares', async () => {
  // Arrange
  const screen = <AppScreen>Files</AppScreen>

  // Act
  await act(async () => {
    root.render(screen)
  })

  // Assert
  const rail = container.querySelector('[aria-hidden="true"]')
  expect(rail?.querySelectorAll('svg path')).toHaveLength(4)
  expect(rail?.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
  expect(rail?.querySelectorAll('svg')[1]?.parentElement?.className).toContain(
    'bg-neutral-200',
  )
  expect(container.querySelector('main')?.getAttribute('tabindex')).toBe('-1')
})

test('renders as a plain document without the rail or inner h-dvh scroller when layout is document', async () => {
  // Arrange
  const screen = <AppScreen layout="document">Article body</AppScreen>

  // Act
  await act(async () => {
    root.render(screen)
  })

  // Assert
  expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
  expect(container.firstElementChild?.className).toContain('min-h-dvh')
  expect(container.firstElementChild?.className).not.toContain(
    'overflow-hidden',
  )
  expect(container.querySelector('main')?.className).not.toContain(
    'overflow-y-auto',
  )
  expect(container.querySelector('main')?.textContent).toBe('Article body')
})
