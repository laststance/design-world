// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { StateKeyList } from '../shared/StateKeyList.tsx'

import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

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

/** What one pinned sample of the key shows: its name, how many characters its box holds, and the mark of each rule. */
interface PinnedSample {
  /** The state's name. */
  readonly name: string
  /** How many characters the box shows: its dots (one to each 12px of their row), or the characters of a revealed box. */
  readonly characters: number
  /** The status of each rule under the box, in order. */
  readonly rules: (string | null)[]
}

/**
 * Draws the key of states and reads each pinned sample as a reader sees it.
 *
 * @returns One reading for each state, in the key's order.
 */
async function readPinnedSamples(): Promise<PinnedSample[]> {
  await act(async () => {
    root.render(<StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />)
  })
  return Array.from(container.querySelectorAll('section > ul > li')).map(
    (item) => {
      const dots = item.querySelector<HTMLElement>('span[style]')
      const box = item.querySelector('[data-status]')?.closest('div.grid')
      const revealed = box?.firstElementChild?.firstElementChild
      // A masked box counts its dots, a revealed one its characters, an empty one nothing
      const characters =
        dots === null
          ? revealed?.textContent === 'Empty'
            ? 0
            : (revealed?.textContent.length ?? 0)
          : Number.parseFloat(dots.style.width) / 12
      return {
        name: item.querySelector('h3')?.textContent ?? '',
        characters,
        rules: Array.from(item.querySelectorAll('[data-status]')).map((row) =>
          row.getAttribute('data-status'),
        ),
      }
    },
  )
}

test('each pinned sample of the key shows as many characters as its length rule judges: 5 unmet, 9 met', async () => {
  // Arrange
  const expected = [
    { name: 'Empty', characters: 0, rules: ['pending', 'pending', 'pending'] },
    { name: 'Partly met', characters: 5, rules: ['pending', 'pending', 'met'] },
    { name: 'All met', characters: 9, rules: ['met', 'met', 'met'] },
    {
      name: 'Left with a failure',
      characters: 5,
      rules: ['failed', 'failed', 'met'],
    },
    { name: 'Revealed', characters: 9, rules: ['met', 'met', 'met'] },
  ]

  // Act
  const samples = await readPinnedSamples()

  // Assert
  expect(samples).toEqual(expected)
})

test('no pinned sample ticks the length rule for a count outside 8 to 20, or leaves it unticked for a count inside', async () => {
  // Arrange
  const samples = await readPinnedSamples()

  // Act
  const contradictions = samples.filter(
    (sample) =>
      (sample.rules[0] === 'met') !==
      (sample.characters >= 8 && sample.characters <= 20),
  )

  // Assert
  expect(contradictions).toEqual([])
})
