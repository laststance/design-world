// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import CodeAndLinks from './CodeAndLinks.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>

beforeEach(() => {
  vi.useFakeTimers()
  writeText = vi.fn(async (_text: string) => Promise.resolve())
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  window.getSelection()?.removeAllRanges()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<CodeAndLinks />)
  })
}

/**
 * Finds a button by its accessible name: its `aria-label`, or else the words it shows.
 *
 * @param name - The name.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent.trim()) ===
      name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Finds the button that shows words starting with a text, whatever phase it is in.
 *
 * @param start - The start of the words.
 * @returns The button.
 * @throws When no button starts so.
 */
function buttonShowing(start: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim().startsWith(start),
  )
  // A start the specimen does not show is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button that shows ${start}.`)
  }
  return button
}

/**
 * Flips the switch that makes every copy refuse, the way a click on it does: the hidden checkbox that the switch drives
 * is clicked.
 *
 * @throws When the page has no switch.
 */
async function flipBlockSwitch(): Promise<void> {
  const checkbox = container.querySelector<HTMLElement>(
    'label input[type="checkbox"]',
  )
  // A switch the specimen does not draw is a mistake of the test
  if (checkbox === null) {
    throw new Error('The specimen has no switch.')
  }
  await act(async () => {
    checkbox.click()
  })
}

/**
 * Reads the live regions of the page: what each section's status line says now.
 *
 * @returns One text for each section, in the order of the page.
 */
function statusLines(): string[] {
  return Array.from(container.querySelectorAll('[role="status"]')).map(
    (line) => line.textContent,
  )
}

/**
 * Lets time pass in the page and lets React draw what the timers did.
 *
 * @param milliseconds - How long.
 */
async function wait(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

test('pressing the icon button writes the command, shows copying for 400 ms, then Copied, and returns to idle after 2 seconds', async () => {
  // Arrange
  await drawSpecimen()
  const button = buttonNamed('Copy install command')

  // Act
  await act(async () => {
    button.click()
  })
  const whileCopying = {
    phase: button.getAttribute('data-phase'),
    busy: button.getAttribute('aria-busy'),
  }
  await wait(400)
  const whenCopied = button.getAttribute('data-phase')
  const lineWhenCopied = statusLines()[0]
  await wait(2000)

  // Assert
  expect(writeText).toHaveBeenCalledWith(
    'garden-cli grow --plot north-bed --seeds 12',
  )
  expect(whileCopying).toEqual({ phase: 'copying', busy: 'true' })
  expect(whenCopied).toBe('copied')
  expect(lineWhenCopied).toBe('Copied the install command to the clipboard.')
  expect(button.getAttribute('data-phase')).toBe('idle')
  expect(statusLines()[0]).toBe('')
})

test('the icon button keeps one accessible name in every phase, so that a name change is not announced twice', async () => {
  // Arrange
  await drawSpecimen()
  const button = buttonNamed('Copy install command')

  // Act
  await act(async () => {
    button.click()
  })
  const nameWhileCopying = button.getAttribute('aria-label')
  await wait(400)
  const nameWhenCopied = button.getAttribute('aria-label')

  // Assert
  expect(nameWhileCopying).toBe('Copy install command')
  expect(nameWhenCopied).toBe('Copy install command')
})

test('the labelled button shows Copying…, then Copied, then its own words again', async () => {
  // Arrange
  await drawSpecimen()
  const button = buttonShowing('Copy invite link')

  // Act
  await act(async () => {
    button.click()
  })
  const whileCopying = button.textContent.trim()
  await wait(400)
  const whenCopied = button.textContent.trim()
  await wait(2000)

  // Assert
  expect(whileCopying).toBe('Copying…')
  expect(whenCopied).toBe('Copied')
  expect(button.textContent.trim()).toBe('Copy invite link')
  expect(writeText).toHaveBeenCalledWith(
    'https://garden.example/join/k7d2-91fa',
  )
})

test('a second press while the copy is running writes the clipboard once', async () => {
  // Arrange
  await drawSpecimen()
  const button = buttonNamed('Copy install command')

  // Act
  await act(async () => {
    button.click()
  })
  await act(async () => {
    button.click()
  })
  await wait(400)

  // Assert
  expect(writeText).toHaveBeenCalledTimes(1)
})

test('with the clipboard blocked a press ends in Copy failed, says what to do by hand and selects the text', async () => {
  // Arrange
  await drawSpecimen()
  await flipBlockSwitch()
  const button = buttonShowing('Copy invite link')

  // Act
  await act(async () => {
    button.click()
  })
  await wait(400)

  // Assert
  expect(writeText).not.toHaveBeenCalled()
  expect(button.textContent.trim()).toBe('Copy failed')
  expect(button.getAttribute('data-phase')).toBe('failed')
  expect(statusLines()[1]).toBe(
    'Could not copy the invite link. It is selected: press Ctrl+C or Command+C to copy it.',
  )
  const field = container.querySelector<HTMLInputElement>(
    'input[aria-label="Invite link"]',
  )
  expect(field?.selectionStart).toBe(0)
  expect(field?.selectionEnd).toBe(37)
})

test('after a refused copy on a phone the line tells to touch and hold the text, not to press keys the phone has none of', async () => {
  // Arrange
  const realMatchMedia = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const list = realMatchMedia(query)
    return Object.defineProperty(list, 'matches', {
      value: query === '(pointer: coarse)',
    })
  })
  await drawSpecimen()
  await flipBlockSwitch()

  // Act
  await act(async () => {
    buttonShowing('Copy invite link').click()
  })
  await wait(400)

  // Assert
  expect(statusLines()[1]).toBe(
    'Could not copy the invite link. It is selected: touch and hold it, then choose Copy.',
  )
})

test('a failed copy selects the command in the code block, and resets after 6 seconds', async () => {
  // Arrange
  await drawSpecimen()
  await flipBlockSwitch()
  const button = buttonNamed('Copy install command')

  // Act
  await act(async () => {
    button.click()
  })
  await wait(400)
  const selected = window.getSelection()?.toString()
  await wait(6000)

  // Assert
  expect(selected).toBe('garden-cli grow --plot north-bed --seeds 12')
  expect(button.getAttribute('data-phase')).toBe('idle')
})

test('Copy code is disabled while the field is empty, turns on when a code is made and off when it is cleared', async () => {
  // Arrange
  await drawSpecimen()
  const copyCode = buttonShowing('Copy code')

  // Act
  const disabledAtStart = copyCode.disabled
  await act(async () => {
    buttonNamed('Make a code').click()
  })
  const enabledWithCode = !copyCode.disabled
  const fieldValue = container.querySelector<HTMLInputElement>(
    'input[aria-label="Invite code"]',
  )?.value
  await act(async () => {
    buttonNamed('Clear the code').click()
  })

  // Assert
  expect(disabledAtStart).toBe(true)
  expect(enabledWithCode).toBe(true)
  expect(fieldValue).toBe('SPR-4821')
  expect(copyCode.disabled).toBe(true)
})

test('the made code is what Copy code writes to the clipboard', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Make a code').click()
  })

  // Act
  await act(async () => {
    buttonShowing('Copy code').click()
  })
  await wait(400)

  // Assert
  expect(writeText).toHaveBeenCalledWith('SPR-4821')
  expect(statusLines()[2]).toBe('Copied the invite code to the clipboard.')
})
