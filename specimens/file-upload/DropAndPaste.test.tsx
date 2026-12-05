// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import DropAndPaste from './DropAndPaste.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const MEGABYTE = 1024 * 1024

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<DropAndPaste />)
  })
}

/**
 * Makes a file of a given size without allocating its bytes.
 *
 * @param name - The file's name.
 * @param type - The file's MIME type.
 * @param size - The file's size in bytes.
 * @returns The file.
 */
function fileOf(name: string, type: string, size = 2048): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

/**
 * Makes a data carrier that holds files, as a browser's drag or paste does.
 *
 * @param files - The files.
 * @param types - What the carrier lists as its types.
 * @returns The carrier.
 */
function carrierOf(files: File[], types: string[] = ['Files']): DataTransfer {
  const data = new DataTransfer()
  files.forEach((file) => data.items.add(file))
  // happy-dom does not list Files among the types of a carrier that holds a file, as a browser does
  Object.defineProperty(data, 'types', { value: types })
  return data
}

/**
 * Finds the real file input.
 *
 * @returns The input.
 * @throws When the specimen has none.
 */
function fileInput(): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')
  // A specimen without its input is a mistake the test must show
  if (input === null) {
    throw new Error('The specimen has no file input.')
  }
  return input
}

/**
 * Chooses files in the file input, as the picker does: the input holds them and fires a change.
 *
 * @param files - The files the picker returns.
 */
function choose(files: File[]): void {
  const input = fileInput()
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  act(() => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/**
 * Dispatches a drag event of the given type on an element, and says whether the page cancelled it.
 *
 * @param target - The element the pointer is over.
 * @param type - `dragenter`, `dragover`, `dragleave` or `drop`.
 * @param data - What the drag carries.
 * @returns The event, so that the test can read `defaultPrevented` and the drop effect.
 */
function drag(
  target: Element,
  type: 'dragenter' | 'dragover' | 'dragleave' | 'drop',
  data: DataTransfer,
): Event {
  const event = new DragEvent(type, { bubbles: true, cancelable: true })
  // happy-dom drops `dataTransfer` from the event's init, so the carrier is set on the event itself
  Object.defineProperty(event, 'dataTransfer', { value: data })
  act(() => {
    target.dispatchEvent(event)
  })
  return event
}

/**
 * Pastes into the page, as the browser does on Ctrl+V or Command+V.
 *
 * @param data - What the clipboard holds.
 * @returns The event, so that the test can read `defaultPrevented`.
 */
function paste(data: DataTransfer): Event {
  const event = new ClipboardEvent('paste', {
    bubbles: true,
    cancelable: true,
    clipboardData: data,
  })
  act(() => {
    document.body.dispatchEvent(event)
  })
  return event
}

/**
 * Finds the zone that takes dropped files.
 *
 * @returns The zone.
 * @throws When the specimen has none.
 */
function zone(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[data-drop-zone]')
  // A specimen without its zone is a mistake the test must show
  if (found === null) {
    throw new Error('The specimen has no drop zone.')
  }
  return found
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
 * Reads the name of the state the specimen is in.
 *
 * @returns The text of the state line.
 */
function phaseText(): string {
  return container.querySelector('[data-upload-phase]')?.textContent ?? ''
}

/**
 * Reads the file name of each row of the list, in order.
 *
 * @returns The names.
 */
function rowNames(): string[] {
  return Array.from(
    container.querySelectorAll('[data-file-id]'),
    (row) => row.querySelector('p')?.firstChild?.textContent ?? '',
  )
}

/**
 * Finds the Remove button of a file by its accessible name.
 *
 * @param fileName - The name of the file.
 * @returns The button.
 * @throws When no row has the file.
 */
function removeButtonOf(fileName: string): HTMLElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === `Remove ${fileName}`,
  )
  // A file the list does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The list has no Remove button for ${fileName}.`)
  }
  return button
}

test('the specimen opens on a real file input that takes several files, a Choose files label, an empty list and the ready sentence', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const input = fileInput()
  const label = container.querySelector(`label[for="${input.id}"]`)

  // Assert
  expect(input.multiple).toBe(true)
  expect(input.disabled).toBe(false)
  expect(label?.textContent).toBe('Choose files')
  expect(phaseText()).toBe('Empty')
  expect(container.querySelector('[data-empty-list]')?.textContent).toBe(
    'No files yet. Choose, drop or paste one and it shows here.',
  )
  expect(statusText()).toBe(
    'Ready. Choose files, drop them on the zone, or paste them with Ctrl+V or Command+V.',
  )
})

test('choosing two files lists each with its name, size and type, says so in the live region, and empties the input', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  choose([
    fileOf('meeting-notes.txt', 'text/plain', 4300),
    fileOf('wireframe.png', 'image/png', 184320),
  ])

  // Assert
  expect(rowNames()).toEqual(['meeting-notes.txt', 'wireframe.png'])
  const facts = Array.from(
    container.querySelectorAll('[data-file-id] p:nth-of-type(2)'),
    (paragraph) => paragraph.textContent,
  )
  expect(facts).toEqual([
    '4.2 KB · Text file · Chosen',
    '180 KB · PNG image · Chosen',
  ])
  expect(statusText()).toBe(
    'Chose meeting-notes.txt and wireframe.png. Uploading.',
  )
  expect(phaseText()).toBe('Uploading')
  expect(fileInput().value).toBe('')
})

test('dragging files over the zone lights it up and names the state, and leaving puts it back', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([fileOf('wireframe.png', 'image/png')])

  // Act
  const enter = drag(zone(), 'dragenter', data)
  const litState = phaseText()
  const litTitle = container.querySelector('#zone-title')?.textContent
  const hasMark = zone().hasAttribute('data-drag-over')
  drag(zone(), 'dragleave', data)

  // Assert
  expect(enter.defaultPrevented).toBe(true)
  expect(litState).toBe('Drag over')
  expect(litTitle).toBe('Release to add the files')
  expect(hasMark).toBe(true)
  expect(phaseText()).toBe('Empty')
  expect(zone().hasAttribute('data-drag-over')).toBe(false)
})

test('a drag that crosses a child of the zone does not turn the light off until it leaves the zone', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([fileOf('wireframe.png', 'image/png')])
  const child = container.querySelector('#zone-title')
  // A pointer that enters the zone, then its title, leaves the zone only after two leaves
  drag(zone(), 'dragenter', data)
  drag(child ?? zone(), 'dragenter', data)

  // Act
  drag(zone(), 'dragleave', data)
  const afterFirstLeave = phaseText()
  drag(child ?? zone(), 'dragleave', data)

  // Assert
  expect(afterFirstLeave).toBe('Drag over')
  expect(phaseText()).toBe('Empty')
})

test('a drag of text lights nothing up and is left to the browser', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([], ['text/plain'])

  // Act
  const enter = drag(zone(), 'dragenter', data)
  const over = drag(zone(), 'dragover', data)
  const leave = drag(zone(), 'dragleave', data)
  const drop = drag(zone(), 'drop', data)

  // Assert
  expect(
    [enter, over, leave, drop].map((event) => event.defaultPrevented),
  ).toEqual([false, false, false, false])
  expect(phaseText()).toBe('Empty')
})

test('dropping files on the zone lists them, says they were dropped and ends the lit state', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([
    fileOf('report.pdf', 'application/pdf', 52000),
    fileOf('budget.csv', 'text/csv', 900),
  ])
  drag(zone(), 'dragenter', data)

  // Act
  const drop = drag(zone(), 'drop', data)

  // Assert
  expect(drop.defaultPrevented).toBe(true)
  expect(rowNames()).toEqual(['report.pdf', 'budget.csv'])
  expect(statusText()).toBe('Dropped report.pdf and budget.csv. Uploading.')
  expect(zone().hasAttribute('data-drag-over')).toBe(false)
})

test('the zone answers a file drag with a copy cursor and the window answers a drag elsewhere with none, and neither lets the file open', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([fileOf('wireframe.png', 'image/png')])

  // Act
  const overZone = drag(zone(), 'dragover', data)
  const zoneEffect = data.dropEffect
  const outside = drag(document.body, 'dragover', data)
  const outsideEffect = data.dropEffect
  const dropOutside = drag(document.body, 'drop', data)

  // Assert
  expect(overZone.defaultPrevented).toBe(true)
  expect(zoneEffect).toBe('copy')
  expect(outside.defaultPrevented).toBe(true)
  expect(outsideEffect).toBe('none')
  expect(dropOutside.defaultPrevented).toBe(true)
  expect(rowNames()).toEqual([])
})

test('a drag of text elsewhere on the page is left alone by the window', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([], ['text/plain'])

  // Act
  const outside = drag(document.body, 'dragover', data)

  // Assert
  expect(outside.defaultPrevented).toBe(false)
})

test('pasting an image adds it as a pasted file, says so, and keeps the browser from pasting it again', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf(
    [fileOf('screenshot.png', 'image/png', 90000)],
    ['Files'],
  )

  // Act
  const event = paste(data)

  // Assert
  expect(event.defaultPrevented).toBe(true)
  expect(rowNames()).toEqual(['screenshot.png'])
  expect(statusText()).toBe('Pasted screenshot.png. Uploading.')
  expect(
    container.querySelector('[data-file-id] p:nth-of-type(2)')?.textContent,
  ).toBe('87.9 KB · PNG image · Pasted')
})

test('pasting text adds nothing, says that the clipboard holds no file or image, and leaves the paste to the browser', async () => {
  // Arrange
  await drawSpecimen()
  const data = carrierOf([], ['text/plain'])

  // Act
  const event = paste(data)

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(rowNames()).toEqual([])
  expect(statusText()).toBe(
    'Nothing was added. The clipboard holds no file or image.',
  )
})

test('a paste after the specimen is gone adds nothing', async () => {
  // Arrange
  await drawSpecimen()
  act(() => {
    root.unmount()
  })
  root = createRoot(container)

  // Act
  const event = paste(carrierOf([fileOf('late.png', 'image/png')]))

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(container.querySelector('[data-file-id]')).toBeNull()
})

test('an upload fills its bar by 20 percent a tick, finishes after five, and says so', async () => {
  // Arrange
  await drawSpecimen()
  choose([fileOf('meeting-notes.txt', 'text/plain', 4300)])

  // Act
  const percentsByTick: (string | null | undefined)[] = []
  // Five ticks of 20 percent finish an upload
  for (let tick = 0; tick < 5; tick += 1) {
    act(() => {
      vi.advanceTimersByTime(350)
    })
    percentsByTick.push(
      container
        .querySelector('[role="progressbar"]')
        ?.getAttribute('aria-valuenow'),
    )
  }

  // Assert
  expect(percentsByTick).toEqual(['20', '40', '60', '80', '100'])
  expect(statusText()).toBe('meeting-notes.txt uploaded.')
  expect(container.querySelector('[data-status-line]')?.textContent).toBe(
    'Done',
  )
  expect(
    container.querySelector('[data-file-id]')?.getAttribute('data-status'),
  ).toBe('done')
  expect(phaseText()).toBe('Rest')
})

test('each progress bar is named after its file', async () => {
  // Arrange
  await drawSpecimen()
  choose([fileOf('wireframe.png', 'image/png')])

  // Act
  const bar = container.querySelector('[role="progressbar"]')
  const labelId = bar?.getAttribute('aria-labelledby') ?? ''
  const name = container.querySelector(`[id="${labelId}"]`)?.textContent

  // Assert
  expect(name).toBe('Upload of wireframe.png')
})

test('a file over the size limit is an error row with the reason in words, no bar and no place taken', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  choose([fileOf('floor-plan.png', 'image/png', 3 * MEGABYTE)])

  // Assert
  const row = container.querySelector('[data-file-id]')
  expect(row?.getAttribute('data-status')).toBe('error')
  expect(row?.querySelector('[data-status-line]')?.textContent).toBe(
    'Error: It is 3 MB, over the 2 MB limit.',
  )
  expect(row?.querySelector('[role="progressbar"]')).toBeNull()
  expect(statusText()).toBe(
    'Refused floor-plan.png. It is 3 MB, over the 2 MB limit.',
  )
  expect(container.querySelector('[data-file-count]')?.textContent).toBe(
    '0 of 5 files',
  )
})

test('every Remove button is named after its file, and pressing one takes the row out and says so', async () => {
  // Arrange
  await drawSpecimen()
  choose([fileOf('a.png', 'image/png'), fileOf('b.png', 'image/png')])

  // Act
  act(() => {
    removeButtonOf('a.png').click()
  })

  // Assert
  expect(rowNames()).toEqual(['b.png'])
  expect(statusText()).toBe('Removed a.png. Its upload stopped.')
})

test('after a removal focus goes to the Remove button of the next row, then the previous one, then the file input', async () => {
  // Arrange
  await drawSpecimen()
  choose([
    fileOf('a.png', 'image/png'),
    fileOf('b.png', 'image/png'),
    fileOf('c.png', 'image/png'),
  ])
  removeButtonOf('b.png').focus()

  // Act
  act(() => {
    removeButtonOf('b.png').click()
  })
  const afterMiddle = document.activeElement?.textContent
  act(() => {
    removeButtonOf('c.png').click()
  })
  const afterLast = document.activeElement?.textContent
  act(() => {
    removeButtonOf('a.png').click()
  })

  // Assert
  expect(afterMiddle).toBe('Remove c.png')
  expect(afterLast).toBe('Remove a.png')
  expect(document.activeElement).toBe(fileInput())
  expect(statusText()).toBe(
    'Removed a.png. Its upload stopped. The list is empty.',
  )
})

test('a full list disables the input, names the state Disabled, says the list is full and ignores a drag, and a removal enables it again', async () => {
  // Arrange
  await drawSpecimen()
  choose([
    fileOf('a.png', 'image/png'),
    fileOf('b.png', 'image/png'),
    fileOf('c.png', 'image/png'),
    fileOf('d.png', 'image/png'),
    fileOf('e.png', 'image/png'),
  ])

  // Act
  const data = carrierOf([fileOf('f.png', 'image/png')])
  const enter = drag(zone(), 'dragenter', data)
  const over = drag(zone(), 'dragover', data)
  const fullState = phaseText()
  const fullTitle = container.querySelector('#zone-title')?.textContent
  const fullCount = container.querySelector('[data-file-count]')?.textContent
  const inputDisabled = fileInput().disabled
  const dropEffect = data.dropEffect
  drag(zone(), 'drop', data)
  const afterDrop = statusText()
  act(() => {
    removeButtonOf('c.png').click()
  })

  // Assert
  expect(enter.defaultPrevented).toBe(true)
  expect(over.defaultPrevented).toBe(true)
  expect(dropEffect).toBe('none')
  expect(fullState).toBe('Disabled')
  expect(fullTitle).toBe('The list is full')
  expect(fullCount).toBe('5 of 5 files, the list is full')
  expect(inputDisabled).toBe(true)
  expect(afterDrop).toBe(
    'The list holds 5 files. Remove one before you add more.',
  )
  expect(fileInput().disabled).toBe(false)
  expect(statusText()).toBe(
    'Removed c.png. Its upload stopped. You can add files again.',
  )
})

test('the rows of the last add carry the New mark and the earlier rows lose it', async () => {
  // Arrange
  await drawSpecimen()
  choose([fileOf('a.png', 'image/png')])

  // Act
  choose([fileOf('b.png', 'image/png')])

  // Assert
  const marks = Array.from(
    container.querySelectorAll('[data-file-id]'),
    (row) => row.hasAttribute('data-fresh'),
  )
  expect(marks).toEqual([false, true])
  expect(container.querySelectorAll('[data-file-id] span')).not.toHaveLength(0)
})

test('the key names the eleven states, each with a sample, and the samples hold nothing that takes focus or repeats an id', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )
  const focusableInSamples = container.querySelectorAll(
    '[aria-hidden="true"] :is(button, input, a[href], [tabindex])',
  )
  const ids = Array.from(container.querySelectorAll('[id]'), (node) => node.id)

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
    'Empty',
    'Drag over',
    'Uploading',
    'Done',
    'Error',
    'Just added',
  ])
  expect(focusableInSamples).toHaveLength(0)
  expect(new Set(ids).size).toBe(ids.length)
})
