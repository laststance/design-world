// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  EMPTY_ANSWERS,
  SCREENS,
  VERSION_NAMES,
  countScreen,
  screenAt,
} from './parcel-desk.ts'
import type { Answers, Screen } from './parcel-desk.ts'
import { ScreenView } from './ScreenView.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/** An order with every question answered, so that the review screen is as long as it gets. */
const FILLED_ANSWERS: Answers = {
  size: 'small',
  speed: 'standard',
  signature: true,
  updates: ['email', 'text'],
  insurance: false,
  giftWrap: true,
  promo: 'SPRING5',
  note: 'Leave it by the gate',
  newsletter: false,
}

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
 * Draws one screen of the Parcel desk.
 *
 * @param screen - The screen's data.
 * @param answers - The answers to show.
 * @param takeFocus - Whether the title takes the focus.
 * @returns The two handlers the screen reports to, as spies.
 */
async function drawScreen(
  screen: Screen,
  answers: Answers,
  takeFocus = false,
): Promise<{
  readonly onAnswer: ReturnType<typeof vi.fn>
  readonly onAction: ReturnType<typeof vi.fn>
}> {
  const onAnswer = vi.fn()
  const onAction = vi.fn()
  await act(async () => {
    root.render(
      <ScreenView
        answers={answers}
        onAction={onAction}
        onAnswer={onAnswer}
        screen={screen}
        takeFocus={takeFocus}
      />,
    )
  })
  return { onAnswer, onAction }
}

/**
 * Counts the words a reader sees in what is drawn: the words of every text node, each split at spaces. A word never
 * crosses from one text node to the next, so the count does not depend on the page's own counting. What the reader typed
 * into the note is their own text, not the screen's, so a text area is not read.
 *
 * @param node - The element to read.
 * @returns The words of the text under it.
 */
function drawnWords(node: Node): number {
  // A text node counts its own words
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').split(/\s+/).filter(Boolean).length
  }
  // The typed note is shown inside the text area
  if (node.nodeName === 'TEXTAREA') {
    return 0
  }
  return Array.from(node.childNodes).reduce(
    (sum, child) => sum + drawnWords(child),
    0,
  )
}

/**
 * Counts the questions that are drawn: a group of radio buttons or of check boxes is one fieldset, and a single check box
 * or a text field stands alone.
 *
 * @returns The number of questions.
 */
function drawnFields(): number {
  const groups = container.querySelectorAll('fieldset').length
  // A check box outside every fieldset is a question of its own
  const singleBoxes = Array.from(
    container.querySelectorAll('input[type="checkbox"]'),
  ).filter((box) => box.closest('fieldset') === null).length
  const textFields = container.querySelectorAll(
    'input[type="text"], textarea',
  ).length
  return groups + singleBoxes + textFields
}

/**
 * Counts the choices that are drawn: every radio button and every check box.
 *
 * @returns The number of choices.
 */
function drawnChoices(): number {
  return container.querySelectorAll(
    'input[type="radio"], input[type="checkbox"]',
  ).length
}

/** Every screen of both versions, named for a failure message. */
const ALL_SCREENS: readonly {
  readonly name: string
  readonly screen: Screen
}[] = [
  ...SCREENS.crowded.map((screen) => ({
    name: `${VERSION_NAMES.crowded}: ${screen.title}`,
    screen,
  })),
  ...SCREENS.staged.map((screen) => ({
    name: `${VERSION_NAMES.staged}: ${screen.title}`,
    screen,
  })),
]

test('the words counted on each screen equal the words the drawn screen holds, so the count cannot drift from the page', async () => {
  // Arrange
  const counted: number[] = []
  const drawn: number[] = []

  // Act
  for (const { screen } of ALL_SCREENS) {
    await drawScreen(screen, FILLED_ANSWERS)
    counted.push(countScreen(screen, FILLED_ANSWERS).words)
    drawn.push(drawnWords(container))
  }

  // Assert
  expect(drawn).toEqual([146, 34, 40, 20, 39, 93])
  expect(counted).toEqual(drawn)
})

test('the words counted on the review screen equal the words drawn when nothing was answered, too', async () => {
  // Arrange
  const review = screenAt('staged', 4)

  // Act
  await drawScreen(review, EMPTY_ANSWERS)

  // Assert
  expect(drawnWords(container)).toBe(82)
  expect(countScreen(review, EMPTY_ANSWERS).words).toBe(82)
})

test('the choices counted on each screen equal the radio buttons and check boxes drawn', async () => {
  // Arrange
  const counted: number[] = []
  const drawn: number[] = []

  // Act
  for (const { screen } of ALL_SCREENS) {
    await drawScreen(screen, EMPTY_ANSWERS)
    counted.push(countScreen(screen, EMPTY_ANSWERS).choices)
    drawn.push(drawnChoices())
  }

  // Assert
  expect(drawn).toEqual([16, 4, 5, 4, 3, 0])
  expect(counted).toEqual(drawn)
})

test('the fields counted on each screen equal the groups, single boxes and text fields drawn', async () => {
  // Arrange
  const counted: number[] = []
  const drawn: number[] = []

  // Act
  for (const { screen } of ALL_SCREENS) {
    await drawScreen(screen, EMPTY_ANSWERS)
    counted.push(countScreen(screen, EMPTY_ANSWERS).fields)
    drawn.push(drawnFields())
  }

  // Assert
  expect(drawn).toEqual([9, 1, 1, 2, 5, 0])
  expect(counted).toEqual(drawn)
})

test('every control of the crowded form has a label, and each group of options has a legend', async () => {
  // Arrange
  await drawScreen(screenAt('crowded', 0), EMPTY_ANSWERS)

  // Act
  const controls = Array.from(
    container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input, textarea',
    ),
  )
  const unlabelled = controls.filter(
    (control) =>
      control.closest('label') === null &&
      container.querySelector(`label[for="${control.id}"]`) === null,
  )
  const legends = Array.from(
    container.querySelectorAll('fieldset > legend'),
    (legend) => legend.textContent,
  )

  // Assert
  expect(controls).toHaveLength(18)
  expect(unlabelled).toHaveLength(0)
  expect(legends).toEqual([
    'How big is the parcel?',
    'How fast should it arrive?',
    'Send updates by',
  ])
})

test('the speed group says it is Tuesday, and the group is described by that sentence', async () => {
  // Arrange
  await drawScreen(screenAt('staged', 1), EMPTY_ANSWERS)

  // Act
  const group = container.querySelector('fieldset')
  const describedBy = group?.getAttribute('aria-describedby') ?? ''

  // Assert
  expect(container.querySelector(`[id="${describedBy}"]`)?.textContent).toBe(
    'Today is Tuesday.',
  )
})

test('the drawn radio buttons and check boxes show what the answers hold', async () => {
  // Arrange
  await drawScreen(screenAt('crowded', 0), FILLED_ANSWERS)

  // Act
  const checked = Array.from(
    container.querySelectorAll<HTMLInputElement>(
      'input[type="radio"]:checked, input[type="checkbox"]:checked',
    ),
    (input) => `${input.name}:${input.value}`,
  )
  const promo = container.querySelector<HTMLInputElement>('input[type="text"]')
  const note = container.querySelector<HTMLTextAreaElement>('textarea')

  // Assert
  expect(checked).toEqual([
    'size:small',
    'speed:standard',
    'signature:signature',
    'updates:email',
    'updates:text',
    'giftWrap:giftWrap',
  ])
  expect(promo?.value).toBe('SPRING5')
  expect(note?.value).toBe('Leave it by the gate')
})

test('choosing a radio option reports the field and the option id', async () => {
  // Arrange
  const { onAnswer } = await drawScreen(screenAt('staged', 0), EMPTY_ANSWERS)

  // Act
  await act(async () => {
    container.querySelector<HTMLInputElement>('input[value="medium"]')?.click()
  })

  // Assert
  expect(onAnswer).toHaveBeenCalledWith({ field: 'size', value: 'medium' })
})

test('ticking a box of the updates group reports the option and that it is on', async () => {
  // Arrange
  const { onAnswer } = await drawScreen(screenAt('staged', 2), EMPTY_ANSWERS)

  // Act
  await act(async () => {
    container.querySelector<HTMLInputElement>('input[value="text"]')?.click()
  })

  // Assert
  expect(onAnswer).toHaveBeenCalledWith({
    field: 'updates',
    option: 'text',
    value: true,
  })
})

test('ticking a single box reports its field and that it is on', async () => {
  // Arrange
  const { onAnswer } = await drawScreen(screenAt('staged', 2), EMPTY_ANSWERS)

  // Act
  await act(async () => {
    container
      .querySelector<HTMLInputElement>('input[name="signature"]')
      ?.click()
  })

  // Assert
  expect(onAnswer).toHaveBeenCalledWith({ field: 'signature', value: true })
})

test('typing in the promo code and in the note reports the whole text each time', async () => {
  // Arrange
  const { onAnswer } = await drawScreen(screenAt('staged', 3), EMPTY_ANSWERS)
  const promo = container.querySelector<HTMLInputElement>('input[type="text"]')
  const note = container.querySelector<HTMLTextAreaElement>('textarea')
  const setPromo = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  const setNote = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    'value',
  )?.set

  // Act
  await act(async () => {
    // Type into the promo field when the screen has one
    if (promo !== null) {
      setPromo?.call(promo, 'SPRING5')
      promo.dispatchEvent(new Event('input', { bubbles: true }))
    }
    // Type into the note field when the screen has one
    if (note !== null) {
      setNote?.call(note, 'Gate code 0142')
      note.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })

  // Assert
  expect(onAnswer).toHaveBeenCalledWith({ field: 'promo', value: 'SPRING5' })
  expect(onAnswer).toHaveBeenCalledWith({
    field: 'note',
    value: 'Gate code 0142',
  })
})

test('a button reports its key when it is pressed, and Back on the first screen is drawn dashed but still reports', async () => {
  // Arrange
  const { onAction } = await drawScreen(screenAt('staged', 0), EMPTY_ANSWERS)
  const back = container.querySelector<HTMLElement>('[data-load-action="back"]')

  // Act
  await act(async () => {
    back?.click()
    container.querySelector<HTMLElement>('[data-load-action="next"]')?.click()
  })

  // Assert
  expect(back?.getAttribute('aria-disabled')).toBe('true')
  expect(onAction.mock.calls).toEqual([['back'], ['next']])
})

test('every button except Back on the first screen is drawn as available', async () => {
  // Arrange
  const states: string[] = []

  // Act
  for (const { screen } of ALL_SCREENS) {
    await drawScreen(screen, EMPTY_ANSWERS)
    states.push(
      ...Array.from(
        container.querySelectorAll('button'),
        (button) =>
          `${button.textContent}:${button.getAttribute('aria-disabled')}`,
      ),
    )
  }

  // Assert
  expect(states).toEqual([
    'Place order:false',
    'Back:true',
    'Next:false',
    'Back:false',
    'Next:false',
    'Back:false',
    'Next:false',
    'Back:false',
    'Skip:false',
    'Next:false',
    'Back:false',
    'Place order:false',
  ])
})

test('a screen reached with a button takes the focus on its title, and one that is not does not', async () => {
  // Arrange
  const review = screenAt('staged', 4)

  // Act
  await drawScreen(review, EMPTY_ANSWERS, false)
  const focusedWithout = document.activeElement
  await drawScreen(review, EMPTY_ANSWERS, true)
  const focusedWith = document.activeElement

  // Assert
  expect(focusedWithout).toBe(document.body)
  expect(focusedWith).toBe(container.querySelector('h2'))
  expect(focusedWith?.textContent).toBe('Review')
})

test('the review screen lists one line for each question, with the answers given', async () => {
  // Arrange
  await drawScreen(screenAt('staged', 4), FILLED_ANSWERS)

  // Act
  const lines = Array.from(
    container.querySelectorAll('[data-load-review] > div'),
    (line) => line.textContent,
  )

  // Assert
  expect(lines).toEqual([
    'Parcel sizeSmall, up to 1 kg',
    'Delivery speedStandard, arrives Fri, $4.20',
    'Signature on deliveryYes',
    'Updates byEmail, Text message',
    'Insure this parcelNo',
    'Gift wrapYes',
    'Promo codeSPRING5',
    'Note for the courierLeave it by the gate',
    'Parcel newsletterNo',
  ])
})

test('submitting the form with Enter in a field does not reload the page', async () => {
  // Arrange
  await drawScreen(screenAt('staged', 3), EMPTY_ANSWERS)
  const submit = new Event('submit', { bubbles: true, cancelable: true })

  // Act
  container.querySelector('form')?.dispatchEvent(submit)

  // Assert
  expect(submit.defaultPrevented).toBe(true)
})
