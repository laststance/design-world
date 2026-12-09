// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Chunking from './Chunking.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  // Seed 0: the four codes of the run are 316913044553, 422139638653, 727954226882 and 546917664193
  vi.spyOn(Math, 'random').mockReturnValue(0)
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Chunking />)
  })
}

/**
 * Finds an element by the data attribute the specimen marks it with.
 *
 * @param name - The attribute, such as `data-chunking-show`.
 * @returns The element, or `null` when the page has none.
 */
function marked(name: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[${name}]`)
}

/**
 * Presses the button the specimen marks with a data attribute.
 *
 * @param name - The attribute, such as `data-chunking-show`.
 */
function press(name: string): void {
  act(() => {
    marked(name)?.click()
  })
}

/**
 * Lets the clock run, as a browser's clock does.
 *
 * @param milliseconds - How long.
 */
function wait(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds)
  })
}

/**
 * Types into the field the way a keyboard does: the field's value changes and the input event follows.
 *
 * @param text - What the field holds after the keystroke.
 */
function typeInField(text: string): void {
  const field = marked('data-chunking-field')
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  act(() => {
    valueSetter?.call(field, text)
    field?.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Submits the form of the answer, as Enter in the field does.
 */
function submitAnswer(): void {
  act(() => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

/**
 * Plays one trial from Ready to Marked: shows the code, hides it at once, types the answer and submits it.
 *
 * @param answer - What the reader types.
 */
function playTrial(answer: string): void {
  press('data-chunking-show')
  press('data-chunking-hide')
  typeInField(answer)
  submitAnswer()
}

/**
 * Reads the name of the specimen's state from the status panel.
 *
 * @returns The name, such as `Studying`.
 */
function phaseName(): string {
  return marked('data-chunking-phase')?.textContent ?? ''
}

/**
 * Reads the sentence the live line says.
 *
 * @returns The sentence under the state's name.
 */
function message(): string {
  return marked('data-chunking-message')?.textContent ?? ''
}

test('the page starts Ready on trial 1 as one run, with nothing shown, nothing scored, and the focus left where the browser put it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const heading = container.querySelector('h1')?.textContent

  // Assert
  expect(heading).toBe('Chunking')
  expect(phaseName()).toBe('Ready')
  expect(message()).toBe(
    'Trial 1 of 4, shown as one run of 12 digits. Press Show the code.',
  )
  expect(marked('data-chunking-code')).toBeNull()
  expect(marked('data-chunking-placeholder')?.textContent).toBe('Not shown yet')
  expect(marked('data-chunking-empty')?.textContent).toBe('Nothing scored yet.')
  expect(document.activeElement).toBe(document.body)
})

test('the order of the forms is a line of the page head, which the stage hides with the title, so no line stands alone above the panel', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const head = marked('data-specimen-head')

  // Assert
  expect(head?.querySelector('h1')?.textContent).toBe('Chunking')
  expect(head?.lastElementChild?.textContent).toBe(
    'The forms come in the order run, groups, groups, run, so that practice evens out between them.',
  )
  expect(
    head?.nextElementSibling?.querySelector('[role="status"]'),
  ).not.toBeNull()
})

test('Show the code puts the code on screen as one run that a screen reader reads digit by digit, and the focus moves to Hide now', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('data-chunking-show')

  // Assert
  expect(phaseName()).toBe('Studying')
  const code = marked('data-chunking-code')
  expect(code?.getAttribute('role')).toBe('img')
  expect(code?.getAttribute('aria-label')).toBe('3 1 6 9 1 3 0 4 4 5 5 3')
  expect(code?.textContent).toBe('316913044553')
  expect(code?.querySelectorAll('span')).toHaveLength(1)
  expect(marked('data-chunking-countdown')?.textContent).toBe('Hides in 6 s')
  expect(document.activeElement).toBe(marked('data-chunking-hide'))
})

test('the live line never carries the code or the countdown, so a screen reader is not told a digit or a second', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')

  // Act
  wait(1000)

  // Assert
  expect(message()).toBe(
    'The code is on screen for 6 seconds. Press Hide now to end it early.',
  )
  expect(marked('data-chunking-message')?.getAttribute('role')).toBe('status')
  expect(
    marked('data-chunking-message')?.contains(
      marked('data-chunking-countdown'),
    ),
  ).toBe(false)
})

test('the countdown text drops one second for each second the clock runs', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')

  // Act
  wait(1000)
  const afterOne = marked('data-chunking-countdown')?.textContent
  wait(2000)
  const afterThree = marked('data-chunking-countdown')?.textContent

  // Assert
  expect(afterOne).toBe('Hides in 5 s')
  expect(afterThree).toBe('Hides in 3 s')
})

test('after six seconds the code goes, a dashed Hidden box stands in its place and the field takes the focus', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')

  // Act
  wait(6000)

  // Assert
  expect(phaseName()).toBe('Recalling')
  expect(marked('data-chunking-code')).toBeNull()
  expect(marked('data-chunking-placeholder')?.textContent).toBe('Hidden')
  expect(document.activeElement).toBe(marked('data-chunking-field'))
  expect(container.querySelector('label')?.textContent).toBe(
    'Type the 12 digits you saw',
  )
})

test('the field is a numeric text field with no autocomplete, so a phone opens its number pad', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')

  // Act
  press('data-chunking-hide')
  const field = marked('data-chunking-field')

  // Assert
  expect(field?.getAttribute('inputmode')).toBe('numeric')
  expect(field?.getAttribute('autocomplete')).toBe('off')
  expect(field?.getAttribute('type')).toBe('text')
})

test('Hide now ends the study at once and the clock stops: no tick comes after the code is gone', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')
  const timersWhileStudying = vi.getTimerCount()

  // Act
  press('data-chunking-hide')
  const timersAfterHide = vi.getTimerCount()
  wait(10_000)

  // Assert
  expect(timersWhileStudying).toBe(1)
  expect(timersAfterHide).toBe(0)
  expect(phaseName()).toBe('Recalling')
})

test('Check is dashed and disabled while nothing is typed, stays focusable, and pressing it scores nothing', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')
  press('data-chunking-hide')

  // Act
  const disabledBefore = marked('data-chunking-check')?.getAttribute(
    'aria-disabled',
  )
  press('data-chunking-check')
  const phaseAfterPress = phaseName()
  typeInField('4')
  const disabledAfter = marked('data-chunking-check')?.getAttribute(
    'aria-disabled',
  )

  // Assert
  expect(disabledBefore).toBe('true')
  expect(marked('data-chunking-check')?.hasAttribute('disabled')).toBe(false)
  expect(phaseAfterPress).toBe('Recalling')
  expect(disabledAfter).toBe('false')
})

test('submitting the answer marks every digit right or wrong in place, with a glyph and a word as well as a colour', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  playTrial('3169 1304 4500')

  // Assert
  expect(phaseName()).toBe('Marked')
  expect(message()).toBe('10 of 12 digits right in place. Press Next trial.')
  expect(marked('data-chunking-score')?.textContent).toBe(
    '10 of 12 digits right in place.',
  )
  const verdicts = Array.from(
    container.querySelectorAll('[data-chunking-mark]'),
    (cell) => cell.getAttribute('data-chunking-mark'),
  )
  expect(verdicts).toEqual([
    'right',
    'right',
    'right',
    'right',
    'right',
    'right',
    'right',
    'right',
    'right',
    'right',
    'wrong',
    'wrong',
  ])
  const cells = container.querySelectorAll('[data-chunking-mark]')
  // The mark of a right digit is a drawn tick (two strokes that meet in a corner), the mark of a wrong one a drawn cross
  // (two strokes that cross): the drawing is the verdict, so a cell that draws the other one fails
  expect(cells[0]?.querySelector('svg path')?.getAttribute('d')).toBe(
    'm5 12.5 4.5 4.5L19 7.5',
  )
  expect(cells[11]?.querySelector('svg path')?.getAttribute('d')).toBe(
    'm6 6 12 12M18 6 6 18',
  )
  // The word is for a screen reader
  expect(cells[11]?.textContent).toContain('0, wrong')
})

test('a digit the reader did not type is marked missing and wrong, never skipped', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  playTrial('316')

  // Assert
  expect(message()).toBe('3 of 12 digits right in place. Press Next trial.')
  const lastCell = container.querySelectorAll('[data-chunking-mark]')[11]
  expect(lastCell?.textContent).toContain('–')
  expect(lastCell?.textContent).toContain('missing, wrong')
})

test('the focus moves to Next trial when Check leaves the page, and the code study time is told', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')
  wait(2000)

  // Act
  press('data-chunking-hide')
  typeInField('316913044553')
  submitAnswer()

  // Assert
  expect(document.activeElement).toBe(marked('data-chunking-next'))
  expect(marked('data-chunking-next')?.textContent).toBe('Next trial')
  expect(container.textContent).toContain('The code was on screen for 2 s.')
})

test('the second trial shows its code in three groups of four with real spans between them, and Show the code takes the focus', async () => {
  // Arrange
  await drawSpecimen()
  playTrial('316913044553')

  // Act
  press('data-chunking-next')

  // Assert
  expect(phaseName()).toBe('Ready')
  expect(message()).toBe(
    'Trial 2 of 4, shown in groups of four. Press Show the code.',
  )
  expect(document.activeElement).toBe(marked('data-chunking-show'))
  press('data-chunking-show')
  const code = marked('data-chunking-code')
  expect(code?.getAttribute('data-chunking-code')).toBe('groups')
  expect(code?.getAttribute('aria-label')).toBe('4 2 2 1, 3 9 6 3, 8 6 5 3')
  expect(
    Array.from(
      code?.querySelectorAll('span') ?? [],
      (span) => span.textContent,
    ),
  ).toEqual(['4221', '3963', '8653'])
})

test('after four trials the summary compares the two forms with the reader’s own counts and ends on the caution about one reader', async () => {
  // Arrange
  await drawSpecimen()
  playTrial('316913044553')
  press('data-chunking-next')
  playTrial('4221 3963 8600')
  press('data-chunking-next')
  playTrial('727954226882')
  press('data-chunking-next')

  // Act
  playTrial('546917000000')
  const lastLabel = marked('data-chunking-next')?.textContent
  press('data-chunking-next')

  // Assert
  expect(lastLabel).toBe('See the summary')
  expect(phaseName()).toBe('Finished')
  expect(marked('data-chunking-comparison')?.textContent).toBe(
    'More digits right in groups of four: 11.0 per try against 9.0 as one run. Four tries by one reader show how this run went, not how people in general remember.',
  )
  const rows = Array.from(
    container.querySelectorAll('[data-chunking-row]'),
    (row) =>
      Array.from(row.querySelectorAll('th, td'), (cell) => cell.textContent),
  )
  expect(rows).toEqual([
    ['One run', '2', '12, 6', '18', '9.0'],
    ['Groups of four', '2', '10, 12', '22', '11.0'],
  ])
  expect(document.activeElement).toBe(marked('data-chunking-comparison'))
})

test('the summary table names its columns and its rows, so a screen reader can read each count with its form', async () => {
  // Arrange
  await drawSpecimen()
  playTrial('316913044553')
  press('data-chunking-next')
  playTrial('4221 3963 8653')
  press('data-chunking-next')
  playTrial('727954226882')
  press('data-chunking-next')
  playTrial('546917664193')
  press('data-chunking-next')

  // Act
  const columnHeadings = Array.from(
    container.querySelectorAll('[data-chunking-table] thead th'),
    (heading) => [heading.getAttribute('scope'), heading.textContent],
  )
  const rowHeadings = Array.from(
    container.querySelectorAll('[data-chunking-table] tbody th'),
    (heading) => [heading.getAttribute('scope'), heading.textContent],
  )

  // Assert
  expect(columnHeadings).toEqual([
    ['col', 'Form'],
    ['col', 'Tries'],
    ['col', 'Right in each'],
    ['col', 'Total'],
    ['col', 'Mean per try'],
  ])
  expect(rowHeadings).toEqual([
    ['row', 'One run'],
    ['row', 'Groups of four'],
  ])
  expect(marked('data-chunking-comparison')?.textContent).toContain(
    'The same number right either way: 12.0 per try in groups of four and 12.0 as one run.',
  )
})

test('Reset clears every try, draws a new seed so the code is new, names the state Reset and gives Show the code the focus', async () => {
  // Arrange
  await drawSpecimen()
  playTrial('316913044553')
  press('data-chunking-next')
  vi.spyOn(Math, 'random').mockReturnValue(0.5)

  // Act
  press('data-chunking-reset')

  // Assert
  expect(phaseName()).toBe('Reset')
  expect(message()).toBe(
    'Nothing scored yet. Trial 1 of 4, shown as one run of 12 digits. Press Show the code.',
  )
  expect(marked('data-chunking-empty')?.textContent).toBe('Nothing scored yet.')
  expect(document.activeElement).toBe(marked('data-chunking-show'))
  press('data-chunking-show')
  expect(marked('data-chunking-code')?.textContent).toBe('249549811657')
})

test('Reset comes after the summary in the page order, so tabbing on from the finished summary reaches Reset', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  // querySelectorAll lists elements in the order of the page
  const inPageOrder = Array.from(
    container.querySelectorAll(
      '#chunking-summary-heading, [data-chunking-reset]',
    ),
    (element) => element.tagName,
  )

  // Assert
  expect(inPageOrder).toEqual(['H2', 'BUTTON'])
})

test('Reset in the middle of the study stops the clock, so no tick reaches the cleared page', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')
  wait(2000)

  // Act
  press('data-chunking-reset')
  const timersAfterReset = vi.getTimerCount()
  wait(10_000)

  // Assert
  expect(timersAfterReset).toBe(0)
  expect(phaseName()).toBe('Reset')
})

test('the summary says how many trials are scored while the test is still going', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  playTrial('316913044553')
  press('data-chunking-next')
  playTrial('4221 3963 8653')

  // Assert
  expect(marked('data-chunking-empty')?.textContent).toBe(
    '2 of 4 trials scored. The summary appears after the last one.',
  )
})

test('leaving the page while the code is on screen stops the clock', async () => {
  // Arrange
  await drawSpecimen()
  press('data-chunking-show')

  // Act
  act(() => {
    root.unmount()
  })
  const timersAfterUnmount = vi.getTimerCount()
  root = createRoot(container)

  // Assert
  expect(timersAfterUnmount).toBe(0)
})

test('the key under the page names Ready, Studying, Recalling, Marked, Finished, Reset, Hover, Focus, Press and Disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Ready',
    'Studying',
    'Recalling',
    'Marked',
    'Finished',
    'Reset',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
  ])
})

test('every sample of the key is hidden from assistive technology and holds nothing that takes focus', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const samples = container.querySelectorAll(
    '#states-heading ~ ul li > div:first-child',
  )
  const focusable = container.querySelectorAll(
    '#states-heading ~ ul button, #states-heading ~ ul input, #states-heading ~ ul a',
  )

  // Assert
  expect(samples).toHaveLength(10)
  // Every sample is a picture, so it must be hidden from a screen reader
  for (const sample of samples) {
    expect(sample.getAttribute('aria-hidden')).toBe('true')
  }
  expect(focusable).toHaveLength(0)
})
