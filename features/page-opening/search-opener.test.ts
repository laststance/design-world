// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { installSearchOpener } from './search-opener.ts'

/** The page of a 404: Blume's search button in the top bar, and the field that opens the dialog. */
const PAGE_WITH_FIELD =
  '<header><button data-blume-search-open type="button">Search</button></header>' +
  '<main><button data-open-search type="button"><span>Search or describe a UI</span></button>' +
  '<button type="button">Elsewhere</button></main>'

/**
 * Counts the presses that reach Blume's search button, which is what opens its dialog.
 *
 * @returns The number of clicks so far, read through a function.
 */
function countPressesOfBlumesButton(): () => number {
  let presses = 0
  document
    .querySelector('[data-blume-search-open]')
    ?.addEventListener('click', () => {
      presses += 1
    })
  return () => presses
}

test('presses Blume’s search button, which opens the dialog, when the field is pressed', () => {
  // Arrange
  document.body.innerHTML = PAGE_WITH_FIELD
  const presses = countPressesOfBlumesButton()
  onTestFinished(installSearchOpener(document))

  // Act
  document.querySelector<HTMLElement>('[data-open-search]')?.click()

  // Assert
  expect(presses()).toBe(1)
})

test('opens the dialog when the press lands on the words inside the field', () => {
  // Arrange
  document.body.innerHTML = PAGE_WITH_FIELD
  const presses = countPressesOfBlumesButton()
  onTestFinished(installSearchOpener(document))

  // Act
  document.querySelector<HTMLElement>('[data-open-search] span')?.click()

  // Assert
  expect(presses()).toBe(1)
})

test('opens nothing when another control of the page is pressed', () => {
  // Arrange
  document.body.innerHTML = PAGE_WITH_FIELD
  const presses = countPressesOfBlumesButton()
  onTestFinished(installSearchOpener(document))

  // Act
  document.querySelector<HTMLElement>('main button:last-child')?.click()

  // Assert
  expect(presses()).toBe(0)
})

test('opens the dialog once when it is installed twice, since a second listener would open it twice', () => {
  // Arrange
  document.body.innerHTML = PAGE_WITH_FIELD
  const presses = countPressesOfBlumesButton()
  onTestFinished(installSearchOpener(document))
  onTestFinished(installSearchOpener(document))

  // Act
  document.querySelector<HTMLElement>('[data-open-search]')?.click()

  // Assert
  expect(presses()).toBe(1)
})

test('opens the dialog from a field that the page gained after the listener was installed, as a page swap of the client router brings one', () => {
  // Arrange
  document.body.innerHTML =
    '<header><button data-blume-search-open type="button">Search</button></header><main></main>'
  const presses = countPressesOfBlumesButton()
  onTestFinished(installSearchOpener(document))
  document
    .querySelector('main')
    ?.insertAdjacentHTML(
      'beforeend',
      '<button data-open-search type="button">Search or describe a UI</button>',
    )

  // Act
  document.querySelector<HTMLElement>('[data-open-search]')?.click()

  // Assert
  expect(presses()).toBe(1)
})

test('does nothing, and fails nowhere, when the page has no search button to press', () => {
  // Arrange
  document.body.innerHTML =
    '<main><button data-open-search type="button">Search or describe a UI</button></main>'
  onTestFinished(installSearchOpener(document))

  // Act
  const press = (): void => {
    document.querySelector<HTMLElement>('[data-open-search]')?.click()
  }

  // Assert
  expect(press).not.toThrow()
})

test('stops opening the dialog once the listener is removed', () => {
  // Arrange
  document.body.innerHTML = PAGE_WITH_FIELD
  const presses = countPressesOfBlumesButton()
  const remove = installSearchOpener(document)
  remove()

  // Act
  document.querySelector<HTMLElement>('[data-open-search]')?.click()

  // Assert
  expect(presses()).toBe(0)
})

test('focuses the pressed search field before opening the dialog so WebKit returns focus to it on Escape', () => {
  // Arrange
  document.body.innerHTML = PAGE_WITH_FIELD
  onTestFinished(installSearchOpener(document))
  const field = document.querySelector<HTMLElement>('[data-open-search]')

  // Act
  field?.click()

  // Assert
  expect(document.activeElement).toBe(field)
})
