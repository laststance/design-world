// @vitest-environment happy-dom
import { act, useRef } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { HeaderState } from './header-model.ts'
import { useScrollHeader } from './use-scroll-header.ts'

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
 * A component that runs the hook with two refs that point at nothing, as they do before the page is on the screen, and
 * hands the state to the test.
 *
 * @param props - `report`: called with the state on every render.
 * @returns Nothing is drawn.
 */
function RefsToNothing({
  report,
}: {
  readonly report: (state: HeaderState) => void
}): ReactElement | null {
  const scrollerRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const [state] = useScrollHeader(scrollerRef, headerRef, true)
  report(state)
  return null
}

test('a page and a header that are not on the screen get no listeners, and the hook still reports the state it starts in', async () => {
  // Arrange
  const reported: HeaderState[] = []

  // Act
  await act(async () => {
    root.render(
      <RefsToNothing
        report={(state) => {
          reported.push(state)
        }}
      />,
    )
  })

  // Assert
  expect(reported.at(-1)).toMatchObject({
    scrollTop: 0,
    wantsShown: true,
    isMotionReduced: true,
    isSliding: false,
  })
})
