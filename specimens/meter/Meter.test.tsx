// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Meter from './Meter.tsx'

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
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Meter />)
  })
}

/**
 * Finds the meter: the element with the meter role.
 *
 * @returns The meter.
 * @throws When the page has none.
 */
function meter(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="meter"]')
  // A meter the page does not have is a mistake of the test
  if (found === null) {
    throw new Error('The page has no meter.')
  }
  return found
}

/**
 * Finds a button by its words.
 *
 * @param name - The button's words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent === name)
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's words.
 */
function press(name: string): void {
  act(() => {
    buttonNamed(name).click()
  })
}

/**
 * Chooses which end of the range is good, by pressing the radio of that name.
 *
 * @param name - The radio's words.
 * @throws When the page has no such radio.
 */
function chooseDirection(name: string): void {
  const radio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A radio the page does not have is a mistake of the test
  if (radio === undefined) {
    throw new Error(`The page has no radio named ${name}.`)
  }
  act(() => {
    radio.click()
  })
}

/**
 * Drags the slider to a value, as a person does, by setting it and telling the page that it changed.
 *
 * @param value - The value to set.
 * @throws When the page has no range input.
 */
function setSlider(value: number): void {
  const slider = container.querySelector<HTMLInputElement>(
    'input[type="range"]',
  )
  // A slider the page does not have is a mistake of the test
  if (slider === null) {
    throw new Error('The page has no slider.')
  }
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  act(() => {
    setValue?.call(slider, String(value))
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads the name of the region from the chip under the track.
 *
 * @returns The region's name.
 */
function regionName(): string {
  return container.querySelector('p span:not([aria-hidden])')?.textContent ?? ''
}

test('the meter starts at 62 with the meter role, a range of 0 to 100 and words for a screen reader', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const found = meter()

  // Assert
  expect(found.getAttribute('aria-valuenow')).toBe('62')
  expect(found.getAttribute('aria-valuemin')).toBe('0')
  expect(found.getAttribute('aria-valuemax')).toBe('100')
  expect(found.getAttribute('aria-valuetext')).toBe(
    '62 percent of the drive is used',
  )
  expect(found.getAttribute('aria-labelledby')).not.toBeNull()
})

test('moving the slider to 92 changes the value and names the region Even less good for a drive', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  setSlider(92)

  // Assert
  expect(meter().getAttribute('aria-valuenow')).toBe('92')
  expect(regionName()).toBe('Even less good')
})

test('the Up 5 and Down 5 buttons move the value by five and Empty and Full jump to the ends', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Up 5')
  const afterUp = meter().getAttribute('aria-valuenow')
  press('Down 5')
  press('Down 5')
  const afterDown = meter().getAttribute('aria-valuenow')
  press('Empty')
  const afterEmpty = meter().getAttribute('aria-valuenow')
  press('Full')
  const afterFull = meter().getAttribute('aria-valuenow')

  // Assert
  expect([afterUp, afterDown, afterEmpty, afterFull]).toEqual([
    '67',
    '57',
    '0',
    '100',
  ])
})

/**
 * Tells whether the fill of the track eases to its value (`data-eased`), as the Down 5, Up 5, Empty and Full buttons ask.
 *
 * @returns Whether the fill carries the mark that lets its width transition run.
 */
function fillEases(): boolean {
  return (
    container
      .querySelector('[role="meter"] [data-region]')
      ?.hasAttribute('data-eased') ?? false
  )
}

test("the fill stands on the slider's value at once, with no easing to restart at every input of a drag", async () => {
  // Arrange
  await drawSpecimen()

  // Act
  setSlider(91)

  // Assert
  expect(fillEases()).toBe(false)
})

test("the fill eases to a button's jump, and stands again on the slider's next value", async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Full')
  const afterButton = fillEases()
  setSlider(35)
  const afterSlider = fillEases()

  // Assert
  expect([afterButton, afterSlider]).toEqual([true, false])
})

test('switching to a battery makes a high value the optimum and rewords the value text', async () => {
  // Arrange
  await drawSpecimen()
  setSlider(90)

  // Act
  chooseDirection('High (a battery)')

  // Assert
  expect(regionName()).toBe('Optimum')
  expect(meter().getAttribute('aria-valuetext')).toBe('90 percent charged')
})

test('the report names the role and the five values a screen reader is given', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const terms = Array.from(
    container.querySelectorAll('section[aria-labelledby="report-heading"] dt'),
  ).map((term) => term.textContent)

  // Assert
  expect(terms).toEqual([
    'role',
    'aria-valuenow',
    'aria-valuemin',
    'aria-valuemax',
    'aria-valuetext',
    'region',
  ])
})

test('the state key names optimum, sub-optimal, even less good, empty and full', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Optimum',
    'Sub-optimal',
    'Even less good',
    'Empty',
    'Full',
  ])
})
