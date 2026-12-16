// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { StateKeyList } from './StateKeyList.tsx'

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

test('the sentences of a key keep each number with its unit, so that "14 px" never breaks between the two at 342px', async () => {
  // Arrange
  const states = [
    {
      id: 'wound',
      name: 'Wound up',
      description: 'The icon leans back 14 px first, then travels for 900 ms.',
      sample: <span>sample</span>,
    },
  ]

  // Act
  await act(async () => {
    root.render(
      <StateKeyList intro="The target is 44 px tall." states={states} />,
    )
  })

  // Assert
  const sentences = [...container.querySelectorAll('p')].map(
    (sentence) => sentence.textContent,
  )
  expect(sentences).toEqual([
    'The target is 44 px tall.',
    'The icon leans back 14 px first, then travels for 900 ms.',
  ])
})

test('the sentences of a key hold an ARIA attribute name whole in a span no line breaks, so that "aria-sort" never stands as "aria-" over "sort" at 390px (#1072)', async () => {
  // Arrange
  const states = [
    {
      id: 'sorted',
      name: 'Sorted ascending',
      description: 'Its header says aria-sort ascending.',
      sample: <span>sample</span>,
    },
  ]

  // Act
  await act(async () => {
    root.render(
      <StateKeyList intro={'Each says aria-current="page".'} states={states} />,
    )
  })

  // Assert
  const names = [...container.querySelectorAll('p span.whitespace-nowrap')].map(
    (name) => name.textContent,
  )
  expect(names).toEqual(['aria-current="page"', 'aria-sort'])
  expect(container.querySelectorAll('p')[1]?.textContent).toBe(
    'Its header says aria-sort ascending.',
  )
})

test('the sample of a state is a picture that Tab and a press never reach, so that a live control drawn in it is no stop', async () => {
  // Arrange
  const states = [
    {
      id: 'hovered',
      name: 'Hovered',
      description: 'The button is lighter.',
      sample: <button type="button">Save</button>,
    },
  ]

  // Act
  await act(async () => {
    root.render(<StateKeyList intro="One state." states={states} />)
  })

  // Assert
  const sample = container.querySelector('button')?.parentElement
  expect(sample?.getAttribute('aria-hidden')).toBe('true')
  expect(sample?.hasAttribute('inert')).toBe(true)
})

test('a key of seven states gives balanced column spans at 2, 3 and 4 columns so no state stands alone on its last row', async () => {
  // Arrange
  const states = Array.from({ length: 7 }, (_unused, index) => ({
    id: `state-${String(index)}`,
    name: `State ${String(index + 1)}`,
    description: 'One state.',
    sample: <span>sample</span>,
  }))

  // Act
  await act(async () => {
    root.render(<StateKeyList intro="Seven states." states={states} />)
  })

  // Assert
  const items = [...container.querySelectorAll('li')].map((item) =>
    item.className
      .split(/\s+/u)
      .filter((token) => token.startsWith('@['))
      .join(' '),
  )
  expect(items).toEqual([
    '@[37rem]:col-span-6 @[56rem]:col-span-4 @[75rem]:col-span-3',
    '@[37rem]:col-span-6 @[56rem]:col-span-4 @[75rem]:col-span-3',
    '@[37rem]:col-span-6 @[56rem]:col-span-4 @[75rem]:col-span-3',
    '@[37rem]:col-span-6 @[56rem]:col-span-6 @[75rem]:col-span-3',
    '@[37rem]:col-span-6 @[56rem]:col-span-6 @[75rem]:col-span-4',
    '@[37rem]:col-span-6 @[56rem]:col-span-6 @[75rem]:col-span-4',
    '@[37rem]:col-span-12 @[56rem]:col-span-6 @[75rem]:col-span-4',
  ])
})
