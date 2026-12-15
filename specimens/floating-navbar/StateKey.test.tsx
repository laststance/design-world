// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test } from 'vitest'

import { StateKey } from './StateKey.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

test("the key's Dropdown open sample draws Product with its chevron turned up and the panel of destinations under the bar, as its words say (#757)", async () => {
  // Arrange
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)

  // Act
  await act(async () => {
    root.render(<StateKey isBarFolded={false} />)
  })
  const item = Array.from(container.querySelectorAll('li')).find(
    (candidate) =>
      candidate.querySelector('h3')?.textContent === 'Dropdown open',
  )
  const sample = item?.querySelector('[aria-hidden="true"]')
  const chevron = sample?.querySelector('svg')
  const panelRows = Array.from(
    sample?.querySelectorAll('.grid > .font-medium') ?? [],
  ).map((title) => title.textContent)

  // Assert
  expect(sample?.textContent).toContain('Product')
  expect(chevron?.getAttribute('class')).toContain('rotate-180')
  expect(panelRows).toEqual(['Build', 'Watch'])
  await act(async () => {
    root.unmount()
  })
  container.remove()
})

// The bar of a laptop, which shows Product, and the bar of a phone, which has folded its links into Menu
for (const { isBarFolded, named, absent } of [
  { isBarFolded: false, named: 'Product', absent: 'Menu' },
  { isBarFolded: true, named: 'Menu', absent: 'Product' },
]) {
  test(`the key's line sends the reader to ${named}, which the bar ${isBarFolded ? 'folded into Menu' : 'with its links in a row'} shows, and never to ${absent} (#1026)`, async () => {
    // Arrange
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    // Act
    await act(async () => {
      root.render(<StateKey isBarFolded={isBarFolded} />)
    })
    const line = container.querySelector('#states-heading + p')?.textContent

    // Assert
    expect(line).toContain(named)
    expect(line).not.toContain(absent)
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })
}
