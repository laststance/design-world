// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TaskResults from './TaskResults.tsx'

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
 * Finds a control of the page by its words.
 *
 * @param words - The control's words.
 * @returns The control.
 * @throws When the page has none.
 */
function control(words: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((button) => button.textContent === words)
  // A page with no such control is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no control "${words}".`)
  }
  return found
}

/**
 * Reads the four rows of the live card: the word a screen reader hears, the sentence and the result figure of each.
 *
 * @returns One line for each row.
 */
function rows(): string[] {
  return Array.from(container.querySelectorAll('ol > li')).map((item) => {
    const [sentence, result] = Array.from(item.querySelectorAll('p')).map(
      (paragraph) => paragraph.textContent,
    )
    return `${sentence ?? ''} | ${result ?? ''}`
  })
}

test('the card arrives with two finished rows, the third running with its fraction and the fourth next', async () => {
  // Arrange
  await act(async () => {
    root.render(<TaskResults />)
  })

  // Act
  const lines = rows()

  // Assert
  expect(lines).toEqual([
    'Done: Compared 3 suppliers WWeb | 41 sources',
    'Done: Filled the price sheet in SSheet | 24 rows',
    'Running: Building the summary in DSlides | 7 of 12 slides',
    'Next: Send the highlights to ##studio | Next',
  ])
  expect(container.querySelector('h1 ~ p:last-of-type')?.textContent).toBe(
    'Running',
  )
})

test('Advance finishes the running row and starts the next, and the live region says which step now runs', async () => {
  // Arrange
  await act(async () => {
    root.render(<TaskResults />)
  })

  // Act
  await act(async () => {
    control('Advance').click()
  })

  // Assert
  expect(rows()[2]).toBe('Done: Built the summary in DSlides | 12 slides')
  expect(rows()[3]).toBe(
    'Running: Sending the highlights to ##studio | 2 of 5 highlights',
  )
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Step 4 of 4 is running: Sending the highlights to #studio, 2 of 5 highlights.',
  )
})

test('after the last Advance every row is done, the pill says Done and Advance and Fail are dimmed but still reachable', async () => {
  // Arrange
  await act(async () => {
    root.render(<TaskResults />)
  })

  // Act
  await act(async () => {
    control('Advance').click()
  })
  await act(async () => {
    control('Advance').click()
  })

  // Assert
  expect(container.querySelector('h1 ~ p:last-of-type')?.textContent).toBe(
    'Done',
  )
  expect(control('Advance').getAttribute('aria-disabled')).toBe('true')
  expect(control('Fail this step').getAttribute('aria-disabled')).toBe('true')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'All 4 steps are done.',
  )
})

test('Fail this step stops the task at the running row and marks the rows after it not run', async () => {
  // Arrange
  await act(async () => {
    root.render(<TaskResults />)
  })

  // Act
  await act(async () => {
    control('Fail this step').click()
  })

  // Assert
  expect(rows()[2]).toBe('Failed: Building the summary in DSlides | Stopped')
  expect(rows()[3]).toBe('Not run: Send the highlights to ##studio | Not run')
  expect(container.querySelector('h1 ~ p:last-of-type')?.textContent).toBe(
    'Stopped',
  )
})

test('Start over puts the card back to its first step running, with nothing finished', async () => {
  // Arrange
  await act(async () => {
    root.render(<TaskResults />)
  })

  // Act
  await act(async () => {
    control('Start over').click()
  })

  // Assert
  expect(rows()[0]).toBe(
    'Running: Comparing 3 suppliers WWeb | 2 of 3 suppliers',
  )
  expect(rows()[1]).toBe('Next: Fill the price sheet in SSheet | Next')
})

test('the All done sample in the state key shows the Done pill and all four finished rows with their figures', async () => {
  // Arrange
  await act(async () => {
    root.render(<TaskResults />)
  })

  // Act
  const allDoneItem = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] li'),
  ).find((item) => item.querySelector('h3')?.textContent === 'All done')
  const sampleText = allDoneItem?.firstElementChild?.textContent ?? ''
  const checkGlyphs = allDoneItem?.firstElementChild?.querySelectorAll('svg')

  // Assert
  expect(sampleText).toContain('Done')
  expect(sampleText).toContain('41 sources')
  expect(sampleText).toContain('24 rows')
  expect(sampleText).toContain('12 slides')
  expect(sampleText).toContain('5 highlights')
  expect(checkGlyphs?.length).toBe(4)
})
