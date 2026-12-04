// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test } from 'vitest'

import { staticSpecimen } from './StaticSpecimen.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

afterEach(() => {
  document.body.replaceChildren()
})

test('puts the markup of an .html specimen on the page as it is written, in one block of its own', async () => {
  // Arrange
  const Dot = staticSpecimen('<span class="dot"></span><b>Name</b>')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<Dot initialState="open" />)
  })

  // Assert
  expect(container.innerHTML).toBe(
    '<div class="static-specimen"><span class="dot"></span><b>Name</b></div>',
  )
  act(() => {
    root.unmount()
  })
})

test('keeps the style block of an .html specimen in its block, with the rules as they are written', async () => {
  // Arrange
  const Dot = staticSpecimen(
    '<span class="dot"></span><style>.dot { width: 8px; height: 8px; }</style>',
  )
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<Dot initialState="open" />)
  })

  // Assert
  expect(container.querySelector('.static-specimen > style')?.textContent).toBe(
    '.dot { width: 8px; height: 8px; }',
  )
  expect(container.querySelector('.static-specimen > span.dot')).not.toBeNull()
  act(() => {
    root.unmount()
  })
})

test('shows the same markup whether the specimen starts open or closed, since a fragment has no state', async () => {
  // Arrange
  const Dot = staticSpecimen('<span class="dot"></span>')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<Dot initialState="open" />)
  })
  const whenOpen = container.innerHTML
  await act(async () => {
    root.render(<Dot initialState="closed" />)
  })

  // Assert
  expect(whenOpen).toBe(
    '<div class="static-specimen"><span class="dot"></span></div>',
  )
  expect(container.innerHTML).toBe(whenOpen)
  act(() => {
    root.unmount()
  })
})
