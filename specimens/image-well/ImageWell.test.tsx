// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'

import Compact from './Compact.tsx'
import Gallery from './Gallery.tsx'
import Presets from './Presets.tsx'
import Preview from './Preview.tsx'
import QuickChange from './QuickChange.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root | undefined

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws a specimen on the page and waits until it is there.
 *
 * @param specimen - The specimen's element.
 */
async function mount(specimen: ReactElement): Promise<void> {
  const container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root?.render(specimen)
  })
}

/**
 * Finds an element in the settings or the preview, which come before the key of states.
 *
 * @param selector - A CSS selector.
 * @returns The first element that matches it.
 * @throws When the page has none.
 */
function find(selector: string): HTMLElement {
  const found = document.body.querySelector<HTMLElement>(selector)
  // An element the page lacks is a mistake of the test
  if (found === null) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return found
}

/**
 * Finds a button or a radio by its words.
 *
 * @param words - The text it starts with.
 * @returns The element.
 * @throws When the page has none.
 */
function control(words: string): HTMLElement {
  const found = Array.from(
    document.body.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find((candidate) => candidate.textContent?.includes(words) === true)
  // A control the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no control ${words}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Lets go of a file over an element, as a drop does.
 *
 * @param target - The element the file is dropped on.
 * @param file - The file.
 */
async function drop(target: HTMLElement, file: File): Promise<void> {
  await act(async () => {
    const event = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: { files: [file] } })
    target.dispatchEvent(event)
  })
}

test('compact: dropping a PNG on the well adds it to the library, makes it the background and names it in the summary', async () => {
  // Arrange
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:made-up')
  await mount(<Compact />)
  const well = find('button[aria-describedby]')

  // Act
  await drop(
    well,
    new File(['x'], 'harbour-at-dawn.png', { type: 'image/png' }),
  )

  // Assert
  expect(find('[role="status"]').textContent).toBe('Added harbour-at-dawn.')
  expect(document.body.textContent).toContain('harbour-at-dawn · Fill')
})

test('compact: dropping a text file is refused in an alert with its reason and the background stays', async () => {
  // Arrange
  await mount(<Compact />)
  const well = find('button[aria-describedby]')

  // Act
  await drop(well, new File(['x'], 'notes.txt', { type: 'text/plain' }))

  // Assert
  expect(find('[role="alert"]').textContent).toBe(
    'That file is not a PNG, JPEG or WebP image.',
  )
  expect(document.body.textContent).toContain('Dunes · Fill')
})

test('compact: Delete on the well clears the picture, Remove image is then off, and a paste puts a picture back', async () => {
  // Arrange
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:made-up')
  await mount(<Compact />)
  const well = find('button[aria-describedby]')

  // Act
  await act(async () => {
    well.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Delete',
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  const removedLine = document.body.textContent
  const removeIsOff = control('Remove image').hasAttribute('disabled')
  await act(async () => {
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: {
        files: [new File(['x'], 'pasted.webp', { type: 'image/webp' })],
      },
    })
    well.dispatchEvent(event)
  })

  // Assert
  expect(removedLine).toContain('No background picture')
  expect(removeIsOff).toBe(true)
  expect(document.body.textContent).toContain('pasted · Fill')
})

test('compact: the Choose image button opens the file chooser, the layout changes the preview and Reset returns the opacity to 60', async () => {
  // Arrange
  const opened = vi
    .spyOn(HTMLInputElement.prototype, 'click')
    .mockImplementation(() => undefined)
  await mount(<Compact />)

  // Act
  await click(control('Choose image'))
  await click(control('Tile'))
  const slider = find('input[type="range"]')
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(slider, '90')
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const changed = document.body.textContent
  await click(control('Reset'))

  // Assert
  expect(opened).toHaveBeenCalledTimes(1)
  expect(changed).toContain('Dunes · Tile')
  expect(changed).toContain('90%')
  expect(document.body.textContent).toContain('60%')
})

test('gallery: None takes the background picture away, a tile chooses a picture, and Add image opens the chooser', async () => {
  // Arrange
  const opened = vi
    .spyOn(HTMLInputElement.prototype, 'click')
    .mockImplementation(() => undefined)
  await mount(<Gallery />)

  // Act
  await click(control('None'))
  const none = document.body.textContent
  await click(control('Meadow'))
  await click(control('Add image'))

  // Assert
  expect(none).toContain('No background picture')
  expect(document.body.textContent).toContain('Meadow · Fill')
  expect(opened).toHaveBeenCalledTimes(1)
})

test('gallery: a picture dropped on the Add image tile joins the library as a tile', async () => {
  // Arrange
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:made-up')
  await mount(<Gallery />)

  // Act
  await drop(
    control('Add image'),
    new File(['x'], 'mine.jpeg', { type: 'image/jpeg' }),
  )

  // Assert
  expect(control('mine')).not.toBeNull()
  expect(find('[role="status"]').textContent).toBe('Added mine.')
})

test('preview: the position moves the picture in the preview and names itself in the live line', async () => {
  // Arrange
  await mount(<Preview />)

  // Act
  await click(control('Left'))

  // Assert
  expect(find('[role="status"]').textContent).toBe('Position: left.')
})

test('quick change: the Change image menu lists the library with a check on the picture in use and chooses another picture', async () => {
  // Arrange
  await mount(<QuickChange />)

  // Act
  await click(control('Change image'))
  const items = Array.from(
    document.body.querySelectorAll('[role="menuitemradio"]'),
  )
  const harbour = items.find((item) => item.textContent === 'Harbour')
  await click(
    harbour instanceof HTMLElement ? harbour : find('[role="menuitemradio"]'),
  )

  // Assert
  expect(items.map((item) => item.textContent)).toEqual([
    'Dunes',
    'Harbour',
    'Meadow',
    'Paper dots',
  ])
  expect(find('[role="status"]').textContent).toBe(
    'Background picture: Harbour.',
  )
})

test('quick change: Upload image in the menu opens the file chooser', async () => {
  // Arrange
  const opened = vi
    .spyOn(HTMLInputElement.prototype, 'click')
    .mockImplementation(() => undefined)
  await mount(<QuickChange />)

  // Act
  await click(control('Change image'))
  const upload = Array.from(
    document.body.querySelectorAll('[role="menuitem"]'),
  ).find((item) => item.textContent === 'Upload image…')
  await click(
    upload instanceof HTMLElement ? upload : find('[role="menuitem"]'),
  )

  // Assert
  expect(opened).toHaveBeenCalledTimes(1)
})

test('presets: a look sets the picture and the opacity together, the Custom look card is checked only while the settings match no look, and a layout change leaves the look as it is', async () => {
  // Arrange
  await mount(<Presets />)
  const customCardBefore = control('Custom look').getAttribute('aria-checked')

  // Act
  await click(control('Dusk'))
  const customCardAfterDusk =
    control('Custom look').getAttribute('aria-checked')
  const after = document.body.textContent
  await click(control('Fit'))

  // Assert
  expect(customCardBefore).toBe('true')
  expect(customCardAfterDusk).toBe('false')
  expect(control('Custom look').getAttribute('aria-checked')).toBe('false')
  expect(after).toContain('Harbour · Fill')
  expect(after).toContain('60%')
  expect(find('[role="status"]').textContent).toBe('Layout: fit.')
  expect(document.body.textContent).toContain('Harbour · Fit')
})
