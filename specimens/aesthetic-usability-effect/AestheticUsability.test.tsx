// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import AestheticUsability from './AestheticUsability.tsx'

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
    root.render(<AestheticUsability />)
  })
}

/**
 * Finds an element by the data attribute the specimen marks it with.
 *
 * @param name - The attribute, such as `data-aue-start`.
 * @returns The element, or `null` when the page has none.
 */
function marked(name: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[${name}]`)
}

/**
 * Finds a button by its visible words.
 *
 * @param words - The text of the button.
 * @returns The button, or `null` when the page has none.
 */
function buttonNamed(words: string): HTMLButtonElement | null {
  return (
    Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent === words,
    ) ?? null
  )
}

/**
 * Reads the name of the specimen's state from the status panel.
 *
 * @returns The name, such as `Working`.
 */
function phaseName(): string {
  return marked('data-aue-phase')?.textContent ?? ''
}

/**
 * Reads the sentence the status panel says.
 *
 * @returns The sentence under the state's name.
 */
function message(): string {
  return marked('data-aue-message')?.textContent ?? ''
}

/**
 * Presses Start run at a time on the fake clock.
 *
 * @param at - The clock's reading.
 */
function pressStart(at: number): void {
  clock = at
  act(() => {
    marked('data-aue-start')?.click()
  })
}

/**
 * Finds the control a label names.
 *
 * @param words - The label's text, such as `Your name`.
 * @returns The input or select the label is tied to.
 */
function controlLabelled(words: string): HTMLInputElement | HTMLSelectElement {
  const label = Array.from(container.querySelectorAll('label')).find(
    (candidate) => candidate.textContent === words,
  )
  const control = label ? document.getElementById(label.htmlFor) : null
  // A label that points at no field is a fault of the test, so stop here
  if (
    !(control instanceof HTMLInputElement) &&
    !(control instanceof HTMLSelectElement)
  ) {
    throw new Error(`No field is labelled ${words}.`)
  }
  return control
}

/**
 * Types a text into a text field the way a browser does, so that React sees the change.
 *
 * @param label - The field's label.
 * @param text - What is typed.
 */
function typeInto(label: string, text: string): void {
  const input = controlLabelled(label)
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  act(() => {
    setValue?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Chooses a day in the select the way a browser does.
 *
 * @param day - The text of the option, such as `Thursday`.
 */
function chooseDay(day: string): void {
  const select = controlLabelled('Day')
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value',
  )?.set
  act(() => {
    setValue?.call(select, day)
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/**
 * Presses a Round option.
 *
 * @param words - The option's words, `First round` or `Second round`.
 */
function chooseRound(words: string): void {
  const option = Array.from(container.querySelectorAll('label')).find(
    (candidate) => candidate.textContent === words,
  )
  act(() => {
    option?.querySelector('input')?.click()
  })
}

/** What a run of the specimen is filled in with. */
interface FormFill {
  /** The text of the name field. */
  readonly name: string
  /** The text of the phone field. */
  readonly phone: string
  /** The day to choose. */
  readonly day: string
  /** The words of the Round option to press. */
  readonly round: string
}

/**
 * Fills the form that is on show.
 *
 * @param fill - What goes in each field.
 */
function fillForm(fill: FormFill): void {
  typeInto('Your name', fill.name)
  typeInto('Phone number', fill.phone)
  chooseDay(fill.day)
  chooseRound(fill.round)
}

/**
 * Presses Send request at a time on the fake clock.
 *
 * @param at - The clock's reading.
 */
function pressSend(at: number): void {
  clock = at
  act(() => {
    buttonNamed('Send request')?.click()
  })
}

/**
 * Taps one of the five rating buttons.
 *
 * @param value - The number on the button.
 */
function tapRating(value: number): void {
  act(() => {
    Array.from(container.querySelectorAll('[data-aue-rating] button'))
      .find((button) => button.textContent === String(value))
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

/**
 * Presses the button that leaves the result.
 */
function pressNext(): void {
  act(() => {
    const button = buttonNamed('Next run') ?? buttonNamed('See the summary')
    button?.click()
  })
}

test('the specimen starts Ready with run 1, the plain build, no form on show, Start run ready and the focus left where the page put it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const start = marked('data-aue-start')

  // Assert
  expect(phaseName()).toBe('Ready')
  expect(message()).toBe('Press Start run. Run 1 of 4 is the plain build.')
  expect(start?.getAttribute('aria-disabled')).toBe('false')
  expect(container.querySelector('form')).toBeNull()
  expect(document.activeElement).not.toBe(start)
  expect(marked('data-aue-task')?.textContent).toBe(
    'Task: Ask for a callback on Thursday morning. Name: Ayla Rowe. Phone: 555 0142.',
  )
})

test('the order of the builds is a line of the page head, which the stage hides with the title, so no line stands alone above the panel', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const head = marked('data-specimen-head')

  // Assert
  expect(head?.querySelector('h1')?.textContent).toBe(
    'Aesthetic-usability effect',
  )
  expect(head?.lastElementChild?.textContent).toBe(
    'The builds come in the order plain, polished, polished, plain, so that getting used to the task evens out between them.',
  )
  expect(
    head?.nextElementSibling?.querySelector('[role="status"]'),
  ).not.toBeNull()
})

test('Start run shows the plain build under the task, captioned Plain build, and turns Start run disabled while the run is on', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressStart(1000)

  // Assert
  expect(phaseName()).toBe('Working')
  expect(marked('data-aue-build')?.getAttribute('data-aue-build')).toBe('plain')
  expect(marked('data-aue-caption')?.textContent).toBe('Plain build')
  expect(marked('data-aue-task')?.textContent).toContain('Ayla Rowe')
  expect(marked('data-aue-start')?.getAttribute('aria-disabled')).toBe('true')
})

test('the focus moves into the name field when the form appears, so a keyboard reader starts typing at once', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressStart(0)

  // Assert
  expect(document.activeElement).toBe(controlLabelled('Your name'))
})

test('pressing Start run while a run is on does nothing: the form and what was typed stay', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  typeInto('Your name', 'Ayla')

  // Act
  pressStart(5000)

  // Assert
  expect(phaseName()).toBe('Working')
  expect(controlLabelled('Your name').value).toBe('Ayla')
})

test('the form holds the four fields in order, the Round legend with First round and Second round, and Send request, with no help text', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)

  // Act
  const form = container.querySelector('form')
  const labels = Array.from(
    form?.querySelectorAll('label, legend') ?? [],
    (element) => element.textContent,
  )
  const fieldset = form?.querySelector('fieldset')

  // Assert
  expect(labels).toEqual([
    'Your name',
    'Phone number',
    'Day',
    'Round',
    'First round',
    'Second round',
  ])
  expect(fieldset?.querySelector('legend')?.textContent).toBe('Round')
  expect(buttonNamed('Send request')).not.toBeNull()
  expect(form?.textContent).not.toContain('morning')
  expect(form?.textContent).not.toContain('afternoon')
})

test('Send request replaces the form with the one question and shows nothing about the time or the slips', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(1000)
  fillForm({
    name: 'Ayla Rowe',
    phone: '555 0142',
    day: 'Thursday',
    round: 'Second round',
  })

  // Act
  pressSend(15_230)

  // Assert
  expect(phaseName()).toBe('Rating')
  expect(container.querySelector('form')).toBeNull()
  expect(marked('data-aue-rating')?.textContent).toContain(
    'How easy did that feel?',
  )
  expect(marked('data-aue-stage')?.textContent).not.toContain('14.2')
  expect(marked('data-aue-stage')?.textContent).not.toContain('Slips')
  expect(marked('data-aue-stage')?.textContent).not.toContain(
    'Round (you chose',
  )
  expect(marked('data-aue-time')).toBeNull()
  expect(message()).not.toContain('14.2')
})

test('the rating offers five buttons named 1 hard to 5 easy, and the first takes the focus', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)

  // Act
  pressSend(100)
  const names = Array.from(
    container.querySelectorAll('[data-aue-rating] button'),
    (button) => button.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    '1, hard',
    '2, fairly hard',
    '3, in the middle',
    '4, fairly easy',
    '5, easy',
  ])
  expect(document.activeElement).toBe(
    container.querySelector('[data-aue-rating] button'),
  )
})

test('one tap on a rating reveals the time, the slips in words and what the reader said, and the focus goes to Next run', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(1000)
  fillForm({
    name: 'Ayla Rowe',
    phone: '555-0142',
    day: 'Thursday',
    round: 'Second round',
  })
  pressSend(15_230)

  // Act
  tapRating(4)

  // Assert
  expect(phaseName()).toBe('Revealed')
  expect(marked('data-aue-time')?.textContent).toBe('14.2 s')
  expect(marked('data-aue-slips')?.textContent).toContain('1 slip')
  expect(marked('data-aue-slips')?.textContent).toContain(
    'Round (you chose Second round, the task said morning)',
  )
  expect(marked('data-aue-felt')?.textContent).toBe('You said it felt 4 of 5')
  expect(message()).toBe(
    'Run 1 of 4 done: 14.2 s, 1 slip. You said it felt 4 of 5. Press Next run.',
  )
  expect(document.activeElement).toBe(buttonNamed('Next run'))
})

test('a run with every field right says that every field matched the task', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  fillForm({
    name: '  ayla rowe ',
    phone: '5550142',
    day: 'Thursday',
    round: 'First round',
  })
  pressSend(8000)

  // Act
  tapRating(5)

  // Assert
  expect(marked('data-aue-slips')?.textContent).toBe(
    '0 slipsEvery field matched the task.',
  )
  expect(marked('data-aue-time')?.textContent).toBe('8.0 s')
})

test('Next run opens the polished build for run 2 with the same four labels in the same order, captioned Polished build', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  const plainLabels = Array.from(
    container.querySelectorAll('form label, form legend'),
    (element) => element.textContent,
  )
  pressSend(100)
  tapRating(3)

  // Act
  pressNext()
  pressStart(0)
  const polishedLabels = Array.from(
    container.querySelectorAll('form label, form legend'),
    (element) => element.textContent,
  )

  // Assert
  expect(marked('data-aue-build')?.getAttribute('data-aue-build')).toBe(
    'polished',
  )
  expect(marked('data-aue-caption')?.textContent).toBe('Polished build')
  expect(polishedLabels).toEqual(plainLabels)
  expect(marked('data-aue-task')?.textContent).toContain('Tomas Vell')
  expect(document.activeElement).toBe(controlLabelled('Your name'))
})

test('after Next run the focus lands on Start run, so a keyboard reader presses it at once', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  pressSend(100)
  tapRating(2)

  // Act
  pressNext()

  // Assert
  expect(phaseName()).toBe('Ready')
  expect(message()).toBe('Press Start run. Run 2 of 4 is the polished build.')
  expect(document.activeElement).toBe(marked('data-aue-start'))
})

test('sending with Enter in a text field (a form submit) ends the run the same way the button does', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  clock = 2500

  // Act
  act(() => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })

  // Assert
  expect(phaseName()).toBe('Rating')
})

test('four runs end in Finished with a row for each build, one sentence made from the numbers and the caveat', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressStart(0)
  fillForm({
    name: 'Ayla Rowe',
    phone: '555 0142',
    day: 'Thursday',
    round: 'First round',
  })
  pressSend(10_000)
  tapRating(3)
  pressNext()
  pressStart(0)
  fillForm({
    name: 'Tomas Vell',
    phone: '555 0177',
    day: 'Monday',
    round: 'First round',
  })
  pressSend(20_000)
  tapRating(5)
  pressNext()
  pressStart(0)
  fillForm({
    name: 'Priya Sandoval',
    phone: '555 0113',
    day: 'Wednesday',
    round: 'Second round',
  })
  pressSend(20_000)
  tapRating(4)
  pressNext()
  pressStart(0)
  fillForm({
    name: 'Jonas Eke',
    phone: '555 0168',
    day: 'Friday',
    round: 'First round',
  })
  pressSend(14_000)
  tapRating(3)
  const lastButton = buttonNamed('See the summary')
  pressNext()
  const rows = Array.from(
    container.querySelectorAll('[data-aue-summary] tbody tr'),
    (row) => Array.from(row.children, (cell) => cell.textContent),
  )

  // Assert
  expect(lastButton).not.toBeNull()
  expect(phaseName()).toBe('Finished')
  expect(rows).toEqual([
    ['Plain', '2', '12.0 s', '0', '3.0'],
    ['Polished', '2', '20.0 s', '1', '4.5'],
  ])
  expect(marked('data-aue-gap')?.textContent).toBe(
    'You rated the polished build 1.5 higher, made 1 slip more in it, and took 8.0 s longer per run in it. The build you rated higher went worse for you, so in this run how it felt and what happened pulled apart.',
  )
  expect(marked('data-aue-summary')?.textContent).toContain(
    'Four runs by one reader show how this run went, not how people in general judge a design.',
  )
  expect(marked('data-aue-summary')?.textContent).toContain(
    'watch what people do as well as what they say',
  )
  expect(document.activeElement).toBe(buttonNamed('Reset'))
})

test('Reset clears every run, names the state Reset and puts the focus on Start run for run 1', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  pressSend(100)
  tapRating(2)

  // Act
  act(() => {
    buttonNamed('Reset')?.click()
  })

  // Assert
  expect(phaseName()).toBe('Reset')
  expect(message()).toBe(
    'Cleared. Press Start run. Run 1 of 4 is the plain build.',
  )
  expect(marked('data-aue-result')).toBeNull()
  expect(marked('data-aue-start')?.getAttribute('aria-disabled')).toBe('false')
  expect(document.activeElement).toBe(marked('data-aue-start'))
})

test('the key under the stage names Ready, Working, Rating, Revealed, Finished, Reset, Hover, Focus, Press and Disabled', async () => {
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
    'Working',
    'Rating',
    'Revealed',
    'Finished',
    'Reset',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
  ])
})

test('the Working sample of the key shows both builds as two small forms, hidden from assistive technology', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const sample = container.querySelector('[data-sample="working"]')

  // Assert
  expect(sample?.textContent).toBe('PlainPolished')
  expect(sample?.closest('[aria-hidden="true"]')).not.toBeNull()
})

/**
 * Tells whether one element comes before another in the page's reading order.
 *
 * @param first - The element that should come first.
 * @param second - The element that should come after it.
 * @returns Whether `first` precedes `second` in the document.
 */
function comesBefore(first: Element | null, second: Element | null): boolean {
  // An element the page does not have comes before nothing
  if (first === null || second === null) {
    return false
  }
  return Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
}

test('in Ready the task and the run heading come before Start run, and the words that tell the reader to start come after it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const start = marked('data-aue-start')
  const heading = container.querySelector('[data-aue-stage] h2')
  const hint = Array.from(container.querySelectorAll('p')).find(
    (paragraph) =>
      paragraph.textContent ===
      'Press Start run when you have read the task. The clock starts then.',
  )

  // Assert
  expect(comesBefore(heading ?? null, start)).toBe(true)
  expect(comesBefore(marked('data-aue-task'), start)).toBe(true)
  expect(comesBefore(start, hint ?? null)).toBe(true)
})

test('Start run is put after the task and before the form, so that the form which Start run brings lies under the button just pressed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressStart(0)

  // Assert
  expect(comesBefore(marked('data-aue-task'), marked('data-aue-start'))).toBe(
    true,
  )
  expect(
    comesBefore(marked('data-aue-start'), container.querySelector('form')),
  ).toBe(true)
  expect(marked('data-aue-task')?.textContent).toContain('Ayla Rowe')
})

test('the task and the run heading stay above Start run and Reset in every state of the run: ready, working, rating, revealed and finished', async () => {
  // Arrange
  await drawSpecimen()
  const stages: Array<{
    readonly phase: string
    readonly isTaskAboveButtons: boolean
    readonly isHeadingAboveButtons: boolean
  }> = []
  const noteStage = (): void => {
    const task = marked('data-aue-task')
    const heading = container.querySelector('[data-aue-stage] h2')
    stages.push({
      phase: marked('data-aue-stage')?.getAttribute('data-aue-stage') ?? '',
      isTaskAboveButtons:
        comesBefore(task, marked('data-aue-start')) &&
        comesBefore(task, buttonNamed('Reset')),
      isHeadingAboveButtons:
        comesBefore(heading, marked('data-aue-start')) &&
        comesBefore(heading, buttonNamed('Reset')),
    })
  }

  // Act
  noteStage()
  pressStart(0)
  noteStage()
  pressSend(100)
  noteStage()
  tapRating(3)
  noteStage()
  pressNext()
  // Runs 2 to 4 go by with the same answers
  for (let run = 2; run <= 4; run += 1) {
    pressStart(0)
    pressSend(100)
    tapRating(3)
    pressNext()
  }
  noteStage()

  // Assert
  expect(stages).toEqual([
    { phase: 'ready', isTaskAboveButtons: true, isHeadingAboveButtons: true },
    { phase: 'working', isTaskAboveButtons: true, isHeadingAboveButtons: true },
    { phase: 'rating', isTaskAboveButtons: true, isHeadingAboveButtons: true },
    {
      phase: 'revealed',
      isTaskAboveButtons: true,
      isHeadingAboveButtons: true,
    },
    {
      phase: 'finished',
      isTaskAboveButtons: true,
      isHeadingAboveButtons: true,
    },
  ])
})

test('what each state brings (the form, the question, the result and the summary) comes after Reset, never before it', async () => {
  // Arrange
  await drawSpecimen()
  const reset = (): HTMLButtonElement | null => buttonNamed('Reset')

  // Act
  pressStart(0)
  const formUnderButtons = comesBefore(reset(), container.querySelector('form'))
  pressSend(100)
  const questionUnderButtons = comesBefore(reset(), marked('data-aue-rating'))
  tapRating(3)
  const resultUnderButtons = comesBefore(reset(), marked('data-aue-result'))
  pressNext()
  // Runs 2 to 4 go by with the same answers
  for (let run = 2; run <= 4; run += 1) {
    pressStart(0)
    pressSend(100)
    tapRating(3)
    pressNext()
  }
  const summaryUnderButtons = comesBefore(reset(), marked('data-aue-summary'))

  // Assert
  expect(formUnderButtons).toBe(true)
  expect(questionUnderButtons).toBe(true)
  expect(resultUnderButtons).toBe(true)
  expect(summaryUnderButtons).toBe(true)
})

test('the task box holds the room of all four tasks, so that a run with a longer task does not push the buttons down: one task is read and three are hidden from assistive technology', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const box = marked('data-aue-task')?.parentElement
  const lines = Array.from(box?.children ?? [])

  // Assert
  expect(lines).toHaveLength(4)
  expect(
    lines.filter((line) => line.getAttribute('aria-hidden') === 'true'),
  ).toHaveLength(3)
  expect(lines.map((line) => line.textContent)).toEqual([
    'Task: Ask for a callback on Thursday morning. Name: Ayla Rowe. Phone: 555 0142.',
    'Task: Ask for a callback on Monday afternoon. Name: Tomas Vell. Phone: 555 0177.',
    'Task: Ask for a callback on Wednesday afternoon. Name: Priya Sandoval. Phone: 555 0113.',
    'Task: Ask for a callback on Friday morning. Name: Jonas Eke. Phone: 555 0168.',
  ])
})

test('the task of the next run is the one that is read after Next run, and the other three are the ones that hold room', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  pressSend(100)
  tapRating(3)

  // Act
  pressNext()
  const box = marked('data-aue-task')?.parentElement
  const hidden = Array.from(box?.children ?? [])
    .filter((line) => line.getAttribute('aria-hidden') === 'true')
    .map((line) => line.textContent)

  // Assert
  expect(marked('data-aue-task')?.textContent).toBe(
    'Task: Ask for a callback on Monday afternoon. Name: Tomas Vell. Phone: 555 0177.',
  )
  expect(hidden).toEqual([
    'Task: Ask for a callback on Thursday morning. Name: Ayla Rowe. Phone: 555 0142.',
    'Task: Ask for a callback on Wednesday afternoon. Name: Priya Sandoval. Phone: 555 0113.',
    'Task: Ask for a callback on Friday morning. Name: Jonas Eke. Phone: 555 0168.',
  ])
})
