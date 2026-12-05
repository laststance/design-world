// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { installHomeParts, partsTriedWords } from './home-parts.ts'

/** The stage as `HomeParts.astro` draws it, with three parts and a bar that counts two: a switch, a slider and a stepper. */
const STAGE = `
  <section data-home-parts>
    <div data-part="stepper">
      <a href="/atlas/components/stepper">Stepper</a>
      <div data-stepper data-min="1" data-max="3">
        <button data-step="-1" disabled type="button">Fewer</button>
        <output>1</output>
        <button data-step="1" type="button">More</button>
      </div>
    </div>
    <div data-part="slider"><input id="water" type="range" value="4"></div>
    <div data-part="switch"><input id="reminders" role="switch" type="checkbox"></div>
    <div data-part="progress-bar">
      <span data-tried-words role="status">0 of 3 parts tried</span>
      <progress max="3" value="0"></progress>
    </div>
    <div>
      <div data-caption="intro" data-active>Intro</div>
      <div data-caption="stepper">Stepper caption</div>
      <div data-caption="slider">Slider caption</div>
      <div data-caption="switch">Switch caption</div>
      <div data-caption="progress-bar">Progress bar caption</div>
    </div>
  </section>
  <button id="elsewhere" type="button">Elsewhere</button>`

/**
 * Puts the stage in the page and starts the listeners, which the test ends with.
 *
 * @returns The function that removes the listeners again.
 */
function openStage(): () => void {
  document.body.innerHTML = STAGE
  const remove = installHomeParts(document)
  onTestFinished(remove)
  return remove
}

/**
 * Finds an element of the stage that the test acts on.
 *
 * @param selector - A selector of the stage.
 * @returns The element.
 * @throws When the stage has no such element.
 */
function find(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector)
  // A selector that finds nothing is a mistake of the test, not a result
  if (found === null) {
    throw new Error(`The stage has no ${selector}.`)
  }
  return found
}

/**
 * Lists the captions that are drawn: the ones marked as named.
 *
 * @returns The `data-caption` of each caption that is lit.
 */
function litCaptions(): string[] {
  return [...document.querySelectorAll<HTMLElement>('[data-caption]')]
    .filter((caption) => caption.hasAttribute('data-active'))
    .map((caption) => caption.dataset.caption ?? '')
}

/**
 * Makes a control of the stage change as a reader's press, tap or key does: the browser says the value changed.
 *
 * @param selector - The control.
 */
function change(selector: string): void {
  find(selector).dispatchEvent(new Event('input', { bubbles: true }))
}

test('names a part, and shows its caption in place of the intro, when a mouse pointer passes over it', () => {
  // Arrange
  openStage()

  // Act
  find('#water').dispatchEvent(
    new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
  )

  // Assert
  expect(find('[data-part="slider"]').hasAttribute('data-active')).toBe(true)
  expect(litCaptions()).toEqual(['slider'])
})

test('names no part when a finger only touches down on the page as it scrolls past, but names the part the finger presses', () => {
  // Arrange
  openStage()

  // Act
  find('#water').dispatchEvent(
    new PointerEvent('pointerover', { bubbles: true, pointerType: 'touch' }),
  )
  const litByTheTouchOver = litCaptions()
  find('#water').dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
  )

  // Assert
  expect(litByTheTouchOver).toEqual(['intro'])
  expect(litCaptions()).toEqual(['slider'])
})

test('names the part that takes the keyboard’s focus, and only that part, as the focus moves from one part to the next', () => {
  // Arrange
  openStage()

  // Act
  find('#water').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  find('#reminders').dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

  // Assert
  expect(litCaptions()).toEqual(['switch'])
  expect(
    [...document.querySelectorAll('[data-part][data-active]')].map((part) =>
      part.getAttribute('data-part'),
    ),
  ).toEqual(['switch'])
})

test('keeps the caption of the part last reached when the pointer leaves it, so that the caption never blanks between two parts', () => {
  // Arrange
  openStage()
  find('#water').dispatchEvent(
    new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
  )

  // Act
  find('#elsewhere').dispatchEvent(
    new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
  )

  // Assert
  expect(litCaptions()).toEqual(['slider'])
})

test('fills the bar by the number of different parts the reader has changed, and says it in words', () => {
  // Arrange
  openStage()

  // Act
  change('#water')
  change('#water')
  const afterOnePartChangedTwice = find('progress').getAttribute('value')
  change('#reminders')

  // Assert
  expect(afterOnePartChangedTwice).toBe('1')
  expect(find('progress').getAttribute('value')).toBe('2')
  expect(find('[data-tried-words]').textContent).toBe('2 of 3 parts tried')
})

test('counts a part as tried when its stepper takes a step, and not when the reader only presses the link to its entry', () => {
  // Arrange
  openStage()
  // A press on a link would leave the page: the test keeps it here
  document.addEventListener('click', (event) => event.preventDefault(), {
    once: true,
  })

  // Act
  find('a').click()
  const afterTheLink = find('progress').getAttribute('value')
  find('[data-step="1"]').click()

  // Assert
  expect(afterTheLink).toBe('0')
  expect(find('progress').getAttribute('value')).toBe('1')
})

test('steps the stepper by one within its smallest and largest value, and disables the button that has reached its end', () => {
  // Arrange
  openStage()
  const more = find('[data-step="1"]')
  const fewer = find('[data-step="-1"]')

  // Act
  more.click()
  more.click()
  const atTheLargest = [
    find('output').textContent,
    more.hasAttribute('disabled'),
    fewer.hasAttribute('disabled'),
  ]
  fewer.click()

  // Assert
  expect(atTheLargest).toEqual(['3', true, false])
  expect(find('output').textContent).toBe('2')
  expect(more.hasAttribute('disabled')).toBe(false)
})

test('hands the keyboard’s place to the other button when the button that was pressed reaches its end and is disabled', () => {
  // Arrange
  openStage()
  const more = find('[data-step="1"]')
  more.focus()

  // Act
  more.click()
  more.click()

  // Assert
  expect(document.activeElement).toBe(find('[data-step="-1"]'))
})

test('does nothing for a press outside the stage', () => {
  // Arrange
  openStage()

  // Act
  find('#elsewhere').click()
  find('#elsewhere').dispatchEvent(new Event('input', { bubbles: true }))

  // Assert
  expect(litCaptions()).toEqual(['intro'])
  expect(find('progress').getAttribute('value')).toBe('0')
})

test('steps once and not twice when it is started twice, since a second set of listeners would double every step', () => {
  // Arrange
  document.body.innerHTML = STAGE
  onTestFinished(installHomeParts(document))
  onTestFinished(installHomeParts(document))

  // Act
  find('[data-step="1"]').click()

  // Assert
  expect(find('output').textContent).toBe('2')
})

test('answers a stage that the page gained after the listeners were started, as a page swap of the client router brings one', () => {
  // Arrange
  document.body.innerHTML = ''
  onTestFinished(installHomeParts(document))
  document.body.innerHTML = STAGE

  // Act
  find('[data-step="1"]').click()

  // Assert
  expect(find('output').textContent).toBe('2')
  expect(litCaptions()).toEqual(['stepper'])
})

test('answers no more once the listeners are removed', () => {
  // Arrange
  const remove = openStage()

  // Act
  remove()
  find('[data-step="1"]').click()

  // Assert
  expect(find('output').textContent).toBe('1')
  expect(litCaptions()).toEqual(['intro'])
})

test('words the count with the noun in the right number', () => {
  // Arrange
  const counts: [number, number][] = [
    [0, 5],
    [2, 5],
    [1, 1],
  ]

  // Act
  const words = counts.map(([tried, total]) => partsTriedWords(tried, total))

  // Assert
  expect(words).toEqual([
    '0 of 5 parts tried',
    '2 of 5 parts tried',
    '1 of 1 part tried',
  ])
})
