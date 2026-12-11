// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { holdLabelPresses } from './label-presses.ts'

/**
 * Puts markup into the document for the length of one test and starts the hold on its labels.
 *
 * @param markup - What the specimen's page holds.
 * @returns The release of the hold, which the test's end calls too.
 */
function openPage(markup: string): () => void {
  document.body.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  const release = holdLabelPresses(window)
  onTestFinished(() => {
    release()
    document.body.innerHTML = ''
  })
  return release
}

/**
 * Presses an element the way a mouse does, and says how the input of the page was focused during the press.
 *
 * @param selector - The element to press.
 * @param init - What differs from a plain press with the main button.
 * @returns The options of each focus of the page's input during the press.
 */
function focusesOfPress(
  selector: string,
  init: MouseEventInit = {},
): (FocusOptions | undefined)[] {
  const input = document.querySelector<HTMLElement>('input, button')
  const element = document.querySelector(selector)
  // A page or a selector that finds nothing is a mistake of the test
  if (input === null || element === null) {
    throw new Error(`The test page has no input or no ${selector}.`)
  }
  const focus = vi.spyOn(input, 'focus')
  element.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      ...init,
    }),
  )
  const options = focus.mock.calls.map(([option]) => option)
  focus.mockRestore()
  return options
}

test("a press on a chip that draws a hidden check box focuses the box without a scroll or a keyboard ring, so that the label's own focus near the window's foot scrolls nothing", () => {
  // Arrange
  openPage(
    '<label id="chip"><input class="vh" type="checkbox"><span>Boats</span></label>',
  )

  // Act
  const focuses = focusesOfPress('#chip span')

  // Assert
  expect(focuses[0]).toEqual({ preventScroll: true, focusVisible: false })
})

test('a press on a label that draws a radio by its `for` focuses the radio without a scroll too', () => {
  // Arrange
  openPage(
    '<input id="few" type="radio" name="size"><label id="pick" for="few">Few</label>',
  )

  // Act
  const focuses = focusesOfPress('#pick')

  // Assert
  expect(focuses[0]).toEqual({ preventScroll: true, focusVisible: false })
})

test('a press on the check box itself, on a label of a text field, or with a modifier key is left to the browser', () => {
  // Arrange
  openPage('<label id="chip"><input type="checkbox"><span>Boats</span></label>')
  const onBox = focusesOfPress('input')
  const withShift = focusesOfPress('#chip span', { shiftKey: true })
  document.body.innerHTML = '<label id="name">Name <input type="text"></label>'

  // Act
  const onTextLabel = focusesOfPress('#name')

  // Assert
  expect(onBox).not.toContainEqual({ preventScroll: true, focusVisible: false })
  expect(withShift).not.toContainEqual({
    preventScroll: true,
    focusVisible: false,
  })
  expect(onTextLabel).not.toContainEqual({
    preventScroll: true,
    focusVisible: false,
  })
})

test('a press on a label whose check box has the focus already, or after the hold is taken away, focuses nothing', () => {
  // Arrange
  const release = openPage(
    '<label id="chip"><input type="checkbox"><span>Boats</span></label>',
  )
  document.querySelector('input')?.focus()
  const focused = focusesOfPress('#chip span')
  release()

  // Act
  const released = focusesOfPress('#chip span')

  // Assert
  expect(focused).not.toContainEqual({
    preventScroll: true,
    focusVisible: false,
  })
  expect(released).not.toContainEqual({
    preventScroll: true,
    focusVisible: false,
  })
})

test('a press on a label that wraps the button of a switch focuses the button without a scroll', () => {
  // Arrange
  openPage(
    '<label id="row">Test mode <button type="button" role="switch" aria-checked="false"></button></label>',
  )

  // Act
  const focuses = focusesOfPress('#row')

  // Assert
  expect(focuses[0]).toEqual({ preventScroll: true, focusVisible: false })
})

test('a scroll of the box around a pressed label in the frames after the press is put back, so that a focus a component hands on moves nothing', () => {
  // Arrange
  openPage(
    '<main style="overflow-y: auto"><label id="row">Test mode <input type="checkbox"></label></main>',
  )
  const main = document.querySelector('main')
  const label = document.querySelector('#row')
  label?.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
  )

  // Act
  if (main !== null) {
    main.scrollTop = 256
    main.dispatchEvent(new Event('scroll'))
  }

  // Assert
  expect(main?.scrollTop).toBe(0)
})
