// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { StateKey } from './StateKey.tsx'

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
 * Draws the key of one layout of the cascader's panel.
 *
 * @param layout - The layout whose key is drawn.
 */
async function drawKey(layout: 'columns' | 'drill'): Promise<void> {
  await act(async () => {
    root.render(<StateKey layout={layout} />)
  })
}

/**
 * Reads the names of the key's states, in their order.
 *
 * @returns Each state's heading.
 */
function stateNames(): string[] {
  return Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )
}

/**
 * Reads one state of the key: the words its held sample draws, in their order, and the sentence under its name.
 *
 * @param name - The state's heading.
 * @returns The sample's words, run together as the page holds them, and the sentence.
 */
function stateWords(name: string): { sample: string; sentence: string } {
  const heading = Array.from(container.querySelectorAll('h3')).find(
    (title) => title.textContent === name,
  )
  const sample = heading?.closest('li')?.querySelector('[aria-hidden="true"]')
  return {
    sample: sample?.textContent ?? '',
    sentence: heading?.nextElementSibling?.textContent ?? '',
  }
}

test('the columns key names the states of a panel whose levels stand side by side: an open option that stays lighter, and a column that loads or is empty', async () => {
  // Arrange
  await drawKey('columns')

  // Act
  const names = stateNames()

  // Assert
  expect(names).toEqual([
    'Empty field',
    'Chosen path',
    'Option at rest',
    'Hover',
    'Focus',
    'Press',
    'Open option',
    'On the chosen path',
    'Disabled option',
    'Loading column',
    'Empty column',
  ])
})

test('the one-list key names the states of a panel that shows one list at a time: an opened level under Back, and a list that loads or is empty, with no column and no option that stays lighter (#1078)', async () => {
  // Arrange
  await drawKey('drill')

  // Act
  const names = stateNames()
  const keyWords = container.textContent

  // Assert
  expect(names).toEqual([
    'Empty field',
    'Chosen path',
    'Option at rest',
    'Hover',
    'Focus',
    'Press',
    'Opened level',
    'On the chosen path',
    'Disabled option',
    'Loading list',
    'Empty list',
  ])
  expect(keyWords).not.toMatch(/column|stays lighter/iu)
})

test("the one-list key's opened level draws the panel a reader meets after a tap on Marlowe Coast: Back to Places, the level's name and its options (#1078)", async () => {
  // Arrange
  await drawKey('drill')

  // Act
  const opened = stateWords('Opened level')
  const loading = stateWords('Loading list')
  const empty = stateWords('Empty list')

  // Assert
  expect(opened).toEqual({
    sample: 'Back to PlacesMarlowe CoastAshby ReachTern Point',
    sentence:
      "An option with a next level opens it in the list's place: the level's name stands over its options, under a Back button that names the list before.",
  })
  expect(loading).toEqual({
    sample: 'Back to HighmoorEastfoldLoading places…',
    sentence:
      'A level that has to be fetched shows Loading places under its name while its list is on its way.',
  })
  expect(empty).toEqual({
    sample: 'Back to PlacesQuietfenNothing here yet.',
    sentence:
      'A level with nothing in it says so under its name, and Back returns to the list before.',
  })
})
