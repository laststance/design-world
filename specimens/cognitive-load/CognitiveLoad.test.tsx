// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import CognitiveLoad from './CognitiveLoad.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The reading the fake clock gives to the next press. */
let clock = 0

beforeEach(() => {
  clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<CognitiveLoad />)
  })
}

/**
 * Finds an element by a selector.
 *
 * @param selector - A CSS selector.
 * @returns The element, or `null` when the page has none.
 */
function find<Found extends HTMLElement = HTMLElement>(
  selector: string,
): Found | null {
  return container.querySelector<Found>(selector)
}

/**
 * Clicks an element, as a mouse or a keyboard does.
 *
 * @param selector - A CSS selector.
 */
function press(selector: string): void {
  act(() => {
    find(selector)?.click()
  })
}

/**
 * Starts a version at a time on the fake clock.
 *
 * @param version - `crowded` or `staged`.
 * @param at - The clock's reading.
 */
function tryVersion(version: 'crowded' | 'staged', at: number): void {
  clock = at
  press(`[data-load-try="${version}"]`)
}

/**
 * Presses Place order at a time on the fake clock.
 *
 * @param at - The clock's reading.
 */
function placeOrder(at: number): void {
  clock = at
  press('[data-load-action="placeOrder"]')
}

/**
 * Types a text into a field the way a browser does, so that React sees the change.
 *
 * @param selector - A CSS selector for the input or the text area.
 * @param text - What is typed.
 */
function typeInto(selector: string, text: string): void {
  const field = find(selector)
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setValue = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  act(() => {
    setValue?.call(field, text)
    field?.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** Answers the four requirements of the task, on whichever screens hold them. */
function answerSize(): void {
  press('input[name="size"][value="small"]')
}

/** Chooses the Standard delivery speed. */
function answerSpeed(): void {
  press('input[name="speed"][value="standard"]')
}

/** Ticks the signature and the text message. */
function answerSignatureAndText(): void {
  press('input[name="signature"]')
  press('input[name="updates"][value="text"]')
}

/**
 * Reads the name of the specimen's state from the status panel.
 *
 * @returns The name, such as `Working`.
 */
function phaseName(): string {
  return find('[data-load-phase]')?.textContent ?? ''
}

/**
 * Reads the sentence the status panel says.
 *
 * @returns The sentence under the state's name.
 */
function message(): string {
  return find('[data-load-message]')?.textContent ?? ''
}

/**
 * Reads one of the four counts of the On screen now panel.
 *
 * @param key - `fields`, `choices`, `words` or `requirementsNeeded`.
 * @returns The number shown.
 */
function count(key: string): string {
  return find(`[data-load-count="${key}"]`)?.textContent ?? ''
}

/**
 * Reads the values of a result card.
 *
 * @param version - `crowded` or `staged`.
 * @returns The value of each row, top to bottom.
 */
function resultValues(version: 'crowded' | 'staged'): string[] {
  return Array.from(
    container.querySelectorAll(`[data-load-result="${version}"] dd`),
    (value) => value.textContent ?? '',
  )
}

/** Finishes the staged flow from the first screen, with every requirement met. */
function runStagedCorrectly(startAt: number, endAt: number): void {
  tryVersion('staged', startAt)
  answerSize()
  press('[data-load-action="next"]')
  answerSpeed()
  press('[data-load-action="next"]')
  answerSignatureAndText()
  press('[data-load-action="next"]')
  press('[data-load-action="next"]')
  placeOrder(endAt)
}

test('the page starts in Choosing with two Try buttons and Reset, and no counts and no task', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const tryButtons = Array.from(
    container.querySelectorAll('[data-load-try]'),
    (button) => button.textContent,
  )

  // Assert
  expect(phaseName()).toBe('Choosing')
  expect(message()).toBe('Pick a version to try. The task is the same in both.')
  expect(tryButtons).toEqual(['Try the crowded form', 'Try the staged flow'])
  expect(find('[data-load-reset]')?.textContent).toBe('Reset')
  expect(find('[data-load-counter]')).toBeNull()
  expect(find('[data-load-task-button]')).toBeNull()
  expect(container.textContent).toContain(
    'The second run benefits from practice',
  )
})

test('the page has one heading of level one and one live line, and the counts are not live', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  const headings = container.querySelectorAll('h1')
  const liveLines = container.querySelectorAll('[role="status"]')
  const liveRegions = container.querySelectorAll('[aria-live]')

  // Assert
  expect(headings).toHaveLength(1)
  expect(liveLines).toHaveLength(1)
  expect(liveRegions).toHaveLength(0)
  expect(find('[data-load-counter]')?.closest('[role="status"]')).toBeNull()
})

test('Try the crowded form names the state Working, opens the task card on its focus and counts the one screen', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  tryVersion('crowded', 1000)

  // Assert
  expect(phaseName()).toBe('Working')
  expect(message()).toBe(
    'Crowded form started. The task card is open. All 9 fields are on one screen. Press Place order when you are done.',
  )
  expect(find('[data-load-task-button]')?.getAttribute('aria-expanded')).toBe(
    'true',
  )
  expect(find('[data-load-task-panel]')?.hasAttribute('hidden')).toBe(false)
  expect(document.activeElement).toBe(find('[data-load-task-button]'))
  expect(count('fields')).toBe('9')
  expect(count('choices')).toBe('16')
  expect(count('words')).toBe('146')
  expect(count('requirementsNeeded')).toBe('4')
  expect(
    Array.from(container.querySelectorAll('[data-load-try]'), (button) =>
      button.getAttribute('aria-disabled'),
    ),
  ).toEqual(['true', 'true'])
})

test('the task card shows the four requirements in the words of the task', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  tryVersion('crowded', 0)
  const sentences = Array.from(
    container.querySelectorAll('[data-load-task-panel] li'),
    (item) => item.textContent,
  )

  // Assert
  expect(sentences.join(' ')).toBe(
    'Send one small parcel. It has to arrive by Friday, and you want the cheapest option that does that. Ask for a signature on delivery. Ask for updates by text message.',
  )
})

test('closing the task card hides its panel, and reopening it counts one look back in the result', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  press('[data-load-task-button]')
  const closedPanelHidden = find('[data-load-task-panel]')?.hasAttribute(
    'hidden',
  )
  const closedExpanded = find('[data-load-task-button]')?.getAttribute(
    'aria-expanded',
  )
  press('[data-load-task-button]')
  placeOrder(1000)

  // Assert
  expect(closedPanelHidden).toBe(true)
  expect(closedExpanded).toBe('false')
  expect(resultValues('crowded')[1]).toBe('1 time')
})

test('closing the task card and never reopening it counts no look back', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  press('[data-load-task-button]')
  placeOrder(1000)

  // Assert
  expect(resultValues('crowded')[1]).toBe('0 times')
})

test('a crowded run with all four requirements met, placed 41.3 s after it began, says nothing was missed', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 1000)

  // Act
  answerSize()
  answerSpeed()
  answerSignatureAndText()
  placeOrder(42_260)

  // Assert
  expect(phaseName()).toBe('Submitted')
  expect(message()).toBe(
    'Crowded form placed in 41.3 s. Looked back at the task 0 times. Missed: nothing. Try the other version to compare.',
  )
  expect(resultValues('crowded')).toEqual([
    '41.3 s',
    '0 times',
    '0 of 4',
    '0',
    '1',
    '9',
    '16',
    '146',
  ])
  expect(find('[data-load-comparison]')).toBeNull()
})

test('Place order with nothing answered names the four requirements as missed, in words', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  placeOrder(5000)

  // Assert
  expect(message()).toContain(
    'Missed: a small parcel, the cheapest option that arrives by Friday, signature on delivery, updates by text message.',
  )
  expect(message().toLowerCase()).not.toContain('wrong')
  expect(resultValues('crowded')[2]).toBe(
    '4 of 4: a small parcel, the cheapest option that arrives by Friday, signature on delivery, updates by text message',
  )
})

test('Economy is cheaper but arrives the Monday after, so choosing it misses only the speed requirement', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  answerSize()
  press('input[name="speed"][value="economy"]')
  answerSignatureAndText()
  placeOrder(1000)

  // Assert
  expect(message()).toContain(
    'Missed: the cheapest option that arrives by Friday.',
  )
})

test('placing the order moves the focus to the result, since the form it was pressed in has gone', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  placeOrder(1000)

  // Assert
  expect(document.activeElement).toBe(find('[data-load-result] h2'))
  expect(find('[data-load-result] h2')?.textContent).toBe(
    'Crowded form: your run',
  )
  expect(find('[data-load-screen]')).toBeNull()
})

test('an answer stays on the crowded form, and the words counted stay the screen own 146 whatever is typed', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  answerSize()
  typeInto('input[type="text"]', 'SPRING5')
  typeInto('textarea', 'Leave it by the gate')

  // Assert
  expect(
    find<HTMLInputElement>('input[name="size"][value="small"]')?.checked,
  ).toBe(true)
  expect(find<HTMLInputElement>('input[type="text"]')?.value).toBe('SPRING5')
  expect(find<HTMLTextAreaElement>('textarea')?.value).toBe(
    'Leave it by the gate',
  )
  expect(count('words')).toBe('146')
})

test('Try the staged flow starts on step 1 of 5 with Back dashed and the counts of the parcel size screen', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  tryVersion('staged', 0)

  // Assert
  expect(phaseName()).toBe('Working')
  expect(message()).toBe(
    'Staged flow started. The task card is open. Step 1 of 5: Parcel size.',
  )
  expect(find('[data-load-screen] h2')?.textContent).toBe('Parcel size')
  expect(find('[data-load-action="back"]')?.getAttribute('aria-disabled')).toBe(
    'true',
  )
  expect(count('fields')).toBe('1')
  expect(count('choices')).toBe('4')
  expect(count('words')).toBe('34')
  expect(count('requirementsNeeded')).toBe('1')
  expect(document.activeElement).toBe(find('[data-load-task-button]'))
})

test('Next shows the next screen, says the step and puts the focus on the screen title', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('staged', 0)

  // Act
  press('[data-load-action="next"]')

  // Assert
  expect(message()).toBe('Step 2 of 5: Delivery speed.')
  expect(document.activeElement).toBe(find('[data-load-screen] h2'))
  expect(document.activeElement?.textContent).toBe('Delivery speed')
  expect(count('fields')).toBe('1')
  expect(count('choices')).toBe('5')
  expect(count('words')).toBe('40')
  expect(find('[data-load-action="back"]')?.getAttribute('aria-disabled')).toBe(
    'false',
  )
})

test('Back on the first screen does nothing, and Back from the second returns to the first with the answer kept', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('staged', 0)
  answerSize()

  // Act
  press('[data-load-action="back"]')
  const stillFirst = find('[data-load-screen] h2')?.textContent
  press('[data-load-action="next"]')
  press('[data-load-action="back"]')

  // Assert
  expect(stillFirst).toBe('Parcel size')
  expect(find('[data-load-screen] h2')?.textContent).toBe('Parcel size')
  expect(message()).toBe('Step 1 of 5: Parcel size.')
  expect(
    find<HTMLInputElement>('input[name="size"][value="small"]')?.checked,
  ).toBe(true)
  expect(document.activeElement).toBe(find('[data-load-screen] h2'))
})

test('the extras screen offers Skip, which goes to the review without a Next press', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('staged', 0)
  press('[data-load-action="next"]')
  press('[data-load-action="next"]')
  press('[data-load-action="next"]')

  // Act
  const buttons = Array.from(
    container.querySelectorAll('[data-load-action]'),
    (button) => button.textContent,
  )
  press('[data-load-action="skip"]')

  // Assert
  expect(buttons).toEqual(['Back', 'Skip', 'Next'])
  expect(find('[data-load-screen] h2')?.textContent).toBe('Review')
  expect(message()).toBe('Step 5 of 5: Review.')
})

test('the review lists the answers, the fine print and Place order in the place of Next', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('staged', 0)
  answerSize()
  press('[data-load-action="next"]')
  answerSpeed()
  press('[data-load-action="next"]')
  answerSignatureAndText()
  press('[data-load-action="next"]')
  typeInto('input[type="text"]', 'SPRING5')
  typeInto('textarea', 'Leave it by the gate')
  press('input[name="giftWrap"]')

  // Act
  press('[data-load-action="next"]')
  const lines = Array.from(
    container.querySelectorAll('[data-load-review] > div'),
    (line) => line.textContent,
  )
  const buttons = Array.from(
    container.querySelectorAll('[data-load-action]'),
    (button) => button.textContent,
  )

  // Assert
  expect(lines).toEqual([
    'Parcel sizeSmall, up to 1 kg',
    'Delivery speedStandard, arrives Fri, $4.20',
    'Signature on deliveryYes',
    'Updates byText message',
    'Insure this parcelNo',
    'Gift wrapYes',
    'Promo codeSPRING5',
    'Note for the courierLeave it by the gate',
    'Parcel newsletterNo',
  ])
  expect(buttons).toEqual(['Back', 'Place order'])
  expect(find('[data-load-screen]')?.textContent).toContain(
    'Refunds for late parcels go back to the original payment within ten working days.',
  )
  expect(count('fields')).toBe('0')
  expect(count('choices')).toBe('0')
  expect(count('requirementsNeeded')).toBe('0')
})

test('a staged run with all four requirements met records its four screen changes and the extras as its busiest screen', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  runStagedCorrectly(0, 53_600)

  // Assert
  expect(phaseName()).toBe('Submitted')
  expect(resultValues('staged')).toEqual([
    '53.6 s',
    '0 times',
    '0 of 4',
    '4',
    '5',
    '5',
    '3',
    '39',
  ])
})

test('Place order is not on a staged screen before the review, so a reader cannot place the order early', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('staged', 0)

  // Act
  const placeOrderButton = find('[data-load-action="placeOrder"]')

  // Assert
  expect(placeOrderButton).toBeNull()
  expect(phaseName()).toBe('Working')
})

test('the second version to finish moves the page to Compared, with a table of both runs and sentences made of their numbers', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)
  answerSize()
  answerSpeed()
  answerSignatureAndText()
  placeOrder(41_260)

  // Act
  runStagedCorrectly(50_000, 103_600)

  // Assert
  expect(phaseName()).toBe('Compared')
  expect(message()).toBe(
    'Staged flow placed in 53.6 s. Looked back at the task 0 times. Missed: nothing. Both versions have a result: compare them below.',
  )
  expect(
    Array.from(
      container.querySelectorAll('thead th'),
      (head) => head.textContent,
    ),
  ).toEqual(['Measure', 'Crowded form', 'Staged flow'])
  expect(
    Array.from(
      container.querySelectorAll('tbody tr:first-child > *'),
      (cell) => cell.textContent,
    ),
  ).toEqual(['Time', '41.3 s', '53.6 s'])
  expect(container.querySelectorAll('tbody tr')).toHaveLength(8)
  expect(find('[data-load-sentence]')?.textContent).toBe(
    'The staged flow took 12.3 s longer than the crowded form. Both looked back at the task 0 times. Neither version missed a requirement. Both versions hold the same 9 fields and 16 choices: the staged flow spreads them over five screens, and it costs steps.',
  )
})

test('trying a version again after Compared keeps only its latest result and the other version stays', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)
  placeOrder(40_000)
  runStagedCorrectly(50_000, 100_000)

  // Act
  tryVersion('crowded', 200_000)
  answerSize()
  answerSpeed()
  answerSignatureAndText()
  placeOrder(220_000)

  // Assert
  expect(phaseName()).toBe('Compared')
  expect(
    Array.from(
      container.querySelectorAll('tbody tr:first-child > *'),
      (cell) => cell.textContent,
    ),
  ).toEqual(['Time', '20.0 s', '50.0 s'])
})

test('Reset after both results clears the table and the cards and names the state Reset', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)
  placeOrder(40_000)
  runStagedCorrectly(50_000, 100_000)

  // Act
  press('[data-load-reset]')

  // Assert
  expect(phaseName()).toBe('Reset')
  expect(message()).toBe('Cleared. Pick a version to try.')
  expect(find('[data-load-result]')).toBeNull()
  expect(find('[data-load-comparison]')).toBeNull()
  expect(container.querySelectorAll('[data-load-try]')).toHaveLength(2)
})

test('Reset during a run drops the run, and the Try buttons can be pressed again', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('staged', 0)

  // Act
  press('[data-load-reset]')

  // Assert
  expect(phaseName()).toBe('Reset')
  expect(find('[data-load-screen]')).toBeNull()
  expect(find('[data-load-counter]')).toBeNull()
  expect(
    Array.from(container.querySelectorAll('[data-load-try]'), (button) =>
      button.hasAttribute('aria-disabled'),
    ),
  ).toEqual([false, false])
})

test('Reset stands after the two Try buttons, and a Try pressed during a run leaves the run as it is', async () => {
  // Arrange
  await drawSpecimen()
  tryVersion('crowded', 0)

  // Act
  press('[data-load-try="staged"]')
  const toolbar = Array.from(
    find('[data-load-reset]')?.parentElement?.children ?? [],
    (button) => button.textContent,
  )

  // Assert
  expect(toolbar).toEqual([
    'Try the crowded form',
    'Try the staged flow',
    'Reset',
  ])
  expect(phaseName()).toBe('Working')
  expect(count('fields')).toBe('9')
})

test('the key under the page names Choosing, Working, Submitted, Compared, Reset, Hover, Focus, Press, Disabled and both states of the task card', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Choosing',
    'Working',
    'Submitted',
    'Compared',
    'Reset',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
    'Task card open',
    'Task card closed',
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
  expect(samples).toHaveLength(11)
  expect(
    Array.from(samples).every(
      (sample) => sample.getAttribute('aria-hidden') === 'true',
    ),
  ).toBe(true)
  expect(focusable).toHaveLength(0)
})
