// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TimeField from './TimeField.tsx'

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
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawField(): Promise<void> {
  await act(async () => {
    root.render(<TimeField />)
  })
}

/**
 * Finds a segment of a field by its accessible name.
 *
 * @param name - The segment's `aria-label`, such as "Visit time hour".
 * @returns The segment.
 * @throws When no segment has the name.
 */
function segmentNamed(name: string): HTMLElement {
  const segment = container.querySelector<HTMLElement>(`[aria-label="${name}"]`)
  // A name the field does not have is a mistake of the test
  if (segment === null) {
    throw new Error(`The field has no segment named ${name}.`)
  }
  return segment
}

/**
 * Reads what the segments of the visit field show, in order.
 *
 * @returns The texts of the segments.
 */
function visitTexts(): string[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      '[data-time-field="visit"] [role="spinbutton"]',
    ),
    (segment) => segment.textContent,
  )
}

/**
 * Presses a key on an element, and tells whether the page kept its own use of the key.
 *
 * @param element - The element with the focus.
 * @param key - The key.
 * @returns Whether the field took the key: it prevented the default.
 */
function pressKey(element: HTMLElement, key: string): boolean {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Sends text the way the keyboard of a phone does, before it lands in the element.
 *
 * @param element - The element with the focus.
 * @param data - The text, or `null` for a delete.
 * @param inputType - The kind of input.
 * @returns Whether the field took the input: it prevented the default.
 */
function sendInput(
  element: HTMLElement,
  data: string | null,
  inputType: string,
): boolean {
  const event = new InputEvent('beforeinput', {
    data,
    inputType,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    element.dispatchEvent(event)
  })
  return event.defaultPrevented
}

/**
 * Presses a button the way a click does.
 *
 * @param button - The button.
 */
async function press(button: HTMLElement): Promise<void> {
  await act(async () => {
    button.click()
  })
}

/**
 * Turns the 24-hour switch, the way a click on it does: the hidden checkbox that the switch drives is clicked.
 */
async function toggleSwitch(): Promise<void> {
  const checkbox = container.querySelector<HTMLElement>(
    'label input[type="checkbox"]',
  )
  // A switch the specimen does not draw is a mistake of the test
  if (checkbox === null) {
    throw new Error('The specimen has no switch.')
  }
  await press(checkbox)
}

/**
 * Finds a button of the specimen by the words on it.
 *
 * @param text - The words.
 * @returns The button.
 * @throws When no button has the words.
 */
function buttonWithText(text: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent.trim() === text)
  // Words the specimen does not show are a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button that says ${text}.`)
  }
  return button
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the value the page writes under the fields.
 *
 * @returns The value text.
 */
function valueText(): string {
  return container.querySelector('[data-time-value]')?.textContent ?? ''
}

test('the visit field opens on 2:30 PM with three spinbuttons named after the field and the part', async () => {
  // Arrange
  await drawField()

  // Act
  const names = Array.from(
    container.querySelectorAll('[data-time-field="visit"] [role="spinbutton"]'),
    (segment) => segment.getAttribute('aria-label'),
  )

  // Assert
  expect(names).toEqual([
    'Visit time hour',
    'Visit time minute',
    'Visit time AM/PM',
  ])
  expect(visitTexts()).toEqual(['02', '30', 'PM'])
  expect(valueText()).toBe('14:30')
  expect(container.querySelector('[data-time-phase]')?.textContent).toBe(
    'Filled',
  )
  expect(statusText()).toBe('Visit time is 2:30 PM.')
})

test('the stage finds where the reader’s work starts: the hour of the visit field', async () => {
  // Arrange
  await drawField()

  // Act
  const starts = Array.from(
    container.querySelectorAll('[data-specimen-start]'),
    (element) => element.getAttribute('aria-label'),
  )

  // Assert
  expect(starts).toEqual(['Visit time hour'])
})

test('each segment reports its range, its number and the words for it to assistive technology', async () => {
  // Arrange
  await drawField()

  // Act
  const hour = segmentNamed('Visit time hour')
  const period = segmentNamed('Visit time AM/PM')

  // Assert
  expect(hour.getAttribute('aria-valuemin')).toBe('1')
  expect(hour.getAttribute('aria-valuemax')).toBe('12')
  expect(hour.getAttribute('aria-valuenow')).toBe('2')
  expect(hour.getAttribute('aria-valuetext')).toBe('2')
  expect(period.getAttribute('aria-valuenow')).toBe('1')
  expect(period.getAttribute('aria-valuetext')).toBe('PM')
  expect(hour.tabIndex).toBe(0)
  expect(hour.getAttribute('contenteditable')).toBe('true')
})

test('Clear empties every segment: two dashes each, no value, and the state says Empty', async () => {
  // Arrange
  await drawField()

  // Act
  await press(buttonWithText('Clear'))

  // Assert
  expect(visitTexts()).toEqual(['--', '--', '--'])
  expect(valueText()).toBe('none yet')
  expect(container.querySelector('[data-time-phase]')?.textContent).toBe(
    'Empty',
  )
  expect(statusText()).toBe(
    'Visit time is empty. Type an hour and a minute. Cleared.',
  )
  expect(segmentNamed('Visit time hour').getAttribute('aria-valuetext')).toBe(
    'Empty',
  )
  expect(segmentNamed('Visit time hour').hasAttribute('aria-valuenow')).toBe(
    false,
  )
})

test('typing 0 and 9 fills the hour and moves focus to the minute, 4 and 5 fill the minute and move to AM/PM, and P sets PM', async () => {
  // Arrange
  await drawField()
  await press(buttonWithText('Clear'))
  segmentNamed('Visit time hour').focus()

  // Act
  const tookZero = pressKey(segmentNamed('Visit time hour'), '0')
  const tookNine = pressKey(segmentNamed('Visit time hour'), '9')
  const focusAfterHour = document.activeElement
  pressKey(segmentNamed('Visit time minute'), '4')
  pressKey(segmentNamed('Visit time minute'), '5')
  const focusAfterMinute = document.activeElement
  pressKey(segmentNamed('Visit time AM/PM'), 'a')

  // Assert
  expect(tookZero).toBe(true)
  expect(tookNine).toBe(true)
  expect(focusAfterHour).toBe(segmentNamed('Visit time minute'))
  expect(focusAfterMinute).toBe(segmentNamed('Visit time AM/PM'))
  expect(visitTexts()).toEqual(['09', '45', 'AM'])
  expect(valueText()).toBe('09:45')
  expect(container.querySelector('[data-time-phase]')?.textContent).toBe(
    'Filled',
  )
})

test('a 1 typed into the hour waits for a second digit: the segment shows 01 and focus stays', async () => {
  // Arrange
  await drawField()
  await press(buttonWithText('Clear'))
  segmentNamed('Visit time hour').focus()

  // Act
  pressKey(segmentNamed('Visit time hour'), '1')

  // Assert
  expect(visitTexts()).toEqual(['01', '--', '--'])
  expect(document.activeElement).toBe(segmentNamed('Visit time hour'))
})

test('leaving a segment with digits typed in it gives the pending digits up and keeps the number', async () => {
  // Arrange
  await drawField()
  await press(buttonWithText('Clear'))
  const hour = segmentNamed('Visit time hour')
  hour.focus()
  pressKey(hour, '1')

  // Act
  await act(async () => {
    hour.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    hour.blur()
  })
  pressKey(hour, '3')

  // Assert
  expect(visitTexts()[0]).toBe('03')
})

test('a segment is marked pressed while a pointer is down on it, and the mark goes when the pointer is lifted, leaves or is cancelled', async () => {
  // Arrange
  await drawField()
  const minute = segmentNamed('Visit time minute')
  const hour = segmentNamed('Visit time hour')
  const press = async (type: string): Promise<void> => {
    await act(async () => {
      minute.dispatchEvent(new PointerEvent(type, { bubbles: true }))
    })
  }

  // Act
  await press('pointerdown')
  const whileDown = [minute, hour].map((segment) =>
    segment.hasAttribute('data-pressed'),
  )
  await press('pointerup')
  const afterLift = minute.hasAttribute('data-pressed')
  await press('pointerdown')
  // React hears a pointer leave as a pointer out that goes to no element of the segment
  await press('pointerout')
  const afterLeave = minute.hasAttribute('data-pressed')
  await press('pointerdown')
  await press('pointercancel')
  const afterCancel = minute.hasAttribute('data-pressed')

  // Assert
  expect(whileDown).toEqual([true, false])
  expect(afterLift).toBe(false)
  expect(afterLeave).toBe(false)
  expect(afterCancel).toBe(false)
})

test('ArrowUp and ArrowDown step the focused segment, wrap round and do not touch the others', async () => {
  // Arrange
  await drawField()
  const minute = segmentNamed('Visit time minute')
  minute.focus()

  // Act
  const tookArrow = pressKey(minute, 'ArrowUp')
  const afterUp = visitTexts()
  // Twenty-nine more steps bring the minute from 31 round to 0
  for (let step = 0; step < 29; step += 1) {
    pressKey(minute, 'ArrowUp')
  }
  const afterThirty = visitTexts()
  pressKey(segmentNamed('Visit time AM/PM'), 'ArrowDown')

  // Assert
  expect(tookArrow).toBe(true)
  expect(afterUp).toEqual(['02', '31', 'PM'])
  expect(afterThirty).toEqual(['02', '00', 'PM'])
  expect(visitTexts()).toEqual(['02', '00', 'AM'])
})

test('ArrowLeft and ArrowRight move focus between the segments, and stop at the ends', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Visit time hour')
  hour.focus()

  // Act
  pressKey(hour, 'ArrowRight')
  const afterRight = document.activeElement
  pressKey(segmentNamed('Visit time minute'), 'ArrowRight')
  const atPeriod = document.activeElement
  pressKey(segmentNamed('Visit time AM/PM'), 'ArrowRight')
  const stillAtPeriod = document.activeElement
  pressKey(segmentNamed('Visit time AM/PM'), 'ArrowLeft')
  const backAtMinute = document.activeElement
  pressKey(segmentNamed('Visit time minute'), 'ArrowLeft')
  pressKey(hour, 'ArrowLeft')
  const stillAtHour = document.activeElement

  // Assert
  expect(afterRight).toBe(segmentNamed('Visit time minute'))
  expect(atPeriod).toBe(segmentNamed('Visit time AM/PM'))
  expect(stillAtPeriod).toBe(segmentNamed('Visit time AM/PM'))
  expect(backAtMinute).toBe(segmentNamed('Visit time minute'))
  expect(stillAtHour).toBe(hour)
})

test('Backspace empties the focused segment, the state says Partly filled and the status names what is still empty', async () => {
  // Arrange
  await drawField()
  const minute = segmentNamed('Visit time minute')
  minute.focus()

  // Act
  pressKey(minute, 'Backspace')

  // Assert
  expect(visitTexts()).toEqual(['02', '--', 'PM'])
  expect(valueText()).toBe('none yet')
  expect(container.querySelector('[data-time-phase]')?.textContent).toBe(
    'Partly filled',
  )
  expect(statusText()).toBe(
    'Visit time is not finished: the minute still empty.',
  )
})

test('a time outside the range marks every segment invalid and points each to the sentence that gives the range', async () => {
  // Arrange
  await drawField()

  // Act
  await press(buttonWithText('Too early'))
  const segments = Array.from(
    container.querySelectorAll<HTMLElement>(
      '[data-time-field="visit"] [role="spinbutton"]',
    ),
  )
  const errorId = container.querySelector('[data-time-error]')?.id ?? ''

  // Assert
  expect(visitTexts()).toEqual(['08', '15', 'AM'])
  expect(
    segments.map((segment) => segment.getAttribute('aria-invalid')),
  ).toEqual(['true', 'true', 'true'])
  expect(
    segments.every((segment) =>
      (segment.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .includes(errorId),
    ),
  ).toBe(true)
  expect(container.querySelector('[data-time-error]')?.textContent).toBe(
    'Choose a time from 9:00 AM to 5:30 PM.',
  )
  expect(container.querySelector('[data-time-phase]')?.textContent).toBe(
    'Invalid',
  )
  expect(statusText()).toBe(
    'Visit time is 8:15 AM, which is not allowed. Choose a time from 9:00 AM to 5:30 PM. Filled with 8:15 AM.',
  )
})

test('a time back inside the range takes the error away', async () => {
  // Arrange
  await drawField()
  await press(buttonWithText('Too early'))

  // Act
  pressKey(segmentNamed('Visit time hour'), 'ArrowUp')

  // Assert
  expect(visitTexts()).toEqual(['09', '15', 'AM'])
  expect(container.querySelector('[data-time-error]')).toBeNull()
  expect(segmentNamed('Visit time hour').getAttribute('aria-invalid')).toBe(
    'false',
  )
})

test('the 24-hour switch keeps the time, takes the AM/PM segment away and writes the same value', async () => {
  // Arrange
  await drawField()
  const switchElement = container.querySelector<HTMLElement>('[role="switch"]')

  // Act
  await toggleSwitch()

  // Assert
  expect(visitTexts()).toEqual(['14', '30'])
  expect(valueText()).toBe('14:30')
  expect(segmentNamed('Visit time hour').getAttribute('aria-valuemax')).toBe(
    '23',
  )
  expect(container.querySelector('[aria-label="Visit time AM/PM"]')).toBeNull()
  expect(statusText()).toBe('Visit time is 14:30. Now on the 24-hour clock.')
  expect(switchElement?.getAttribute('aria-checked')).toBe('true')
})

test('every field follows the switch: the read-only one shows 08:30 on the 24-hour clock', async () => {
  // Arrange
  await drawField()
  const before = Array.from(
    container.querySelectorAll(
      '[data-time-field="check-in"] [role="spinbutton"]',
    ),
    (segment) => segment.textContent,
  )

  // Act
  await toggleSwitch()
  const after = Array.from(
    container.querySelectorAll(
      '[data-time-field="check-in"] [role="spinbutton"]',
    ),
    (segment) => segment.textContent,
  )

  // Assert
  expect(before).toEqual(['08', '30', 'AM'])
  expect(after).toEqual(['08', '30'])
})

test('switching with an hour that has no AM or PM empties the hour and says why', async () => {
  // Arrange
  await drawField()
  await press(buttonWithText('Hour only'))

  // Act
  await toggleSwitch()

  // Assert
  expect(visitTexts()).toEqual(['--', '--'])
  expect(statusText()).toContain(
    'The hour was cleared: it had no AM or PM to place it on a 24-hour clock.',
  )
})

test('the fill buttons write the afternoon time, the early time and only the hour', async () => {
  // Arrange
  await drawField()

  // Act
  await press(buttonWithText('Hour only'))
  const hourOnly = visitTexts()
  await press(buttonWithText('Afternoon'))
  const afternoon = visitTexts()
  await press(buttonWithText('Too early'))
  const early = visitTexts()

  // Assert
  expect(hourOnly).toEqual(['09', '--', '--'])
  expect(afternoon).toEqual(['02', '30', 'PM'])
  expect(early).toEqual(['08', '15', 'AM'])
})

test('the fill buttons write on the clock the field is on', async () => {
  // Arrange
  await drawField()
  await toggleSwitch()

  // Act
  await press(buttonWithText('Afternoon'))
  const afternoon = visitTexts()
  await press(buttonWithText('Clear'))
  const cleared = visitTexts()

  // Assert
  expect(afternoon).toEqual(['14', '30'])
  expect(cleared).toEqual(['--', '--'])
})

test('the keyboard of a phone types into a segment through beforeinput, and a delete empties it', async () => {
  // Arrange
  await drawField()
  await press(buttonWithText('Clear'))
  const hour = segmentNamed('Visit time hour')
  hour.focus()

  // Act
  const tookText = sendInput(hour, '0930', 'insertText')
  const afterText = visitTexts()
  const focusAfterText = document.activeElement
  const tookDelete = sendInput(
    segmentNamed('Visit time AM/PM'),
    null,
    'deleteContentBackward',
  )
  sendInput(segmentNamed('Visit time AM/PM'), 'p', 'insertText')

  // Assert
  expect(tookText).toBe(true)
  expect(afterText).toEqual(['09', '30', '--'])
  expect(focusAfterText).toBe(segmentNamed('Visit time AM/PM'))
  expect(tookDelete).toBe(true)
  expect(visitTexts()).toEqual(['09', '30', 'PM'])
})

test('text that is still being composed by an input method is left to finish', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Visit time hour')
  const event = new InputEvent('beforeinput', {
    data: '9',
    inputType: 'insertCompositionText',
    isComposing: true,
    bubbles: true,
    cancelable: true,
  })

  // Act
  act(() => {
    hour.dispatchEvent(event)
  })

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(visitTexts()).toEqual(['02', '30', 'PM'])
})

test('an input event with no text and no delete changes nothing but is still kept out of the element', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Visit time hour')

  // Act
  const tookIt = sendInput(hour, null, 'insertParagraph')

  // Assert
  expect(tookIt).toBe(true)
  expect(visitTexts()).toEqual(['02', '30', 'PM'])
})

test('a shortcut with Control, Command or Alt is not a character, so the field leaves it to the browser', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Visit time hour')
  const event = new KeyboardEvent('keydown', {
    key: '5',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  })

  // Act
  act(() => {
    hour.dispatchEvent(event)
  })

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(visitTexts()).toEqual(['02', '30', 'PM'])
})

test('a key that is not for editing, such as Tab, is left to the browser', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Visit time hour')

  // Act
  const tookTab = pressKey(hour, 'Tab')

  // Assert
  expect(tookTab).toBe(false)
})

test('the read-only field has focusable segments that take no edits, and says Read-only in words', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Check-in opens hour')

  // Act
  const tookKey = pressKey(hour, 'ArrowUp')
  const tookDigit = pressKey(hour, '5')

  // Assert
  expect(hour.getAttribute('aria-readonly')).toBe('true')
  expect(hour.tabIndex).toBe(0)
  expect(hour.getAttribute('contenteditable')).toBe('false')
  expect(tookKey).toBe(true)
  expect(tookDigit).toBe(true)
  expect(hour.textContent).toBe('08')
  expect(container.textContent).toContain(
    'Read-only: its segments take focus but cannot be changed.',
  )
})

test('the disabled field has segments that take no focus and no key, and says Disabled in words', async () => {
  // Arrange
  await drawField()
  const hour = segmentNamed('Last entry hour')

  // Act
  const tookKey = pressKey(hour, 'ArrowUp')

  // Assert
  expect(hour.getAttribute('aria-disabled')).toBe('true')
  expect(hour.hasAttribute('tabindex')).toBe(false)
  expect(tookKey).toBe(true)
  expect(hour.textContent).toBe('05')
  expect(container.textContent).toContain('Disabled: nothing here takes focus.')
})

test('the key under the fields names its ten states as headings, and the samples are pictures hidden from assistive technology', async () => {
  // Arrange
  await drawField()

  // Act
  const names = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )
  const samples = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] li'),
    (item) => item.firstElementChild,
  )

  // Assert
  expect(names).toEqual([
    'Empty',
    'Partly filled',
    'Filled',
    'Hover',
    'Focus on a segment',
    'Pressed',
    'Invalid',
    'Read-only',
    'Disabled',
    '24-hour clock',
  ])
  expect(
    samples.every((sample) => sample?.getAttribute('aria-hidden') === 'true'),
  ).toBe(true)
  expect(
    samples.every(
      (sample) =>
        sample?.querySelector(
          'button, a, input, select, [tabindex], [contenteditable]',
        ) === null,
    ),
  ).toBe(true)
})

test('the keys list names the keys a segment takes', async () => {
  // Arrange
  await drawField()

  // Act
  const keys = Array.from(
    container.querySelectorAll('kbd'),
    (key) => key.textContent,
  )

  // Assert
  expect(keys).toEqual([
    '0 to 9',
    'ArrowUp, ArrowDown',
    'PageUp, PageDown',
    'Home, End',
    'ArrowLeft, ArrowRight, Tab',
    'Backspace, Delete',
    'A, P',
  ])
})
