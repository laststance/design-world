// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ProfilePictureWell from './ProfilePictureWell.tsx'

/** What the stand-in for the browser's decoder and for the loading hold lets a test do. */
const reading = vi.hoisted(() => ({
  releases: [] as (() => void)[],
  shouldFailToDecode: false,
}))

vi.mock('./picture-dom.ts', () => ({
  LOADING_HOLD_MS: 400,
  measurePicture: vi.fn(async () => {
    // A file the browser cannot decode rejects
    if (reading.shouldFailToDecode) {
      throw new Error('not a picture')
    }
    return { width: 640, height: 480 }
  }),
  wait: vi.fn(
    async () =>
      new Promise<void>((resolve) => {
        reading.releases.push(resolve)
      }),
  ),
}))

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
let blobCount = 0

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  reading.releases = []
  reading.shouldFailToDecode = false
  blobCount = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    blobCount += 1
    return `blob:made-up-${blobCount}`
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ProfilePictureWell />)
  })
}

/**
 * Finds the well's file input.
 *
 * @returns The input.
 * @throws When the specimen has no file input.
 */
function wellInput(): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')
  // The specimen always has its file input
  if (input === null) {
    throw new Error('The specimen has no file input.')
  }
  return input
}

/**
 * Finds the box of the well, which takes the drag.
 *
 * @returns The box.
 * @throws When the specimen has no well.
 */
function wellBox(): HTMLElement {
  const box = wellInput().closest<HTMLElement>('[role="group"]')
  // The input stands in its label, inside the well's box
  if (box === null) {
    throw new Error('The input has no well.')
  }
  return box
}

/**
 * Makes a stand-in file of a type and a size.
 *
 * @param name - The file's name.
 * @param type - The file's MIME type.
 * @param size - The size to report in bytes.
 * @returns The file.
 */
function makeFile(name: string, type: string, size = 1_000): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

/**
 * Sends a drag or a drop event that carries a made-up data carrier.
 *
 * @param target - The element the event goes to.
 * @param type - The event's name.
 * @param carries - What the drag carries: files, or only text.
 * @returns The event, so that a test can ask whether it was cancelled.
 */
async function sendDrag(
  target: EventTarget,
  type: 'dragenter' | 'dragleave' | 'dragover' | 'drop',
  carries: readonly File[] | 'text',
): Promise<Event> {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      dropEffect: 'none',
      files: carries === 'text' ? [] : carries,
      items: [],
      types: carries === 'text' ? ['text/plain'] : ['Files'],
    },
  })
  await act(async () => {
    target.dispatchEvent(event)
  })
  return event
}

/**
 * Sends a paste event that carries a made-up clipboard.
 *
 * @param files - The files on the clipboard; none for a paste of text.
 * @returns The event, so that a test can ask whether it was cancelled.
 */
async function sendPaste(files: readonly File[]): Promise<Event> {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: {
      files,
      items: [],
      types: files.length === 0 ? ['text/plain'] : ['Files'],
    },
  })
  await act(async () => {
    document.dispatchEvent(event)
  })
  return event
}

/**
 * Lets the files that are being read finish the hold that keeps the loading state on screen.
 */
async function finishReading(): Promise<void> {
  await act(async () => {
    reading.releases.splice(0).forEach((release) => {
      release()
    })
  })
}

/**
 * Reads the status line.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Finds a button by its words.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button has the words.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Reads the caption under the well.
 *
 * @returns The caption's text.
 */
function caption(): string {
  return wellBox().nextElementSibling?.textContent ?? ''
}

test('the well starts with a drawn sample picture, named on its input and written under it, and Remove is on', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const name = wellInput().getAttribute('aria-label')

  // Assert
  expect(name).toBe('Profile picture, sample-1.svg')
  expect(caption()).toBe('Drew: sample-1.svg, 320 by 320 px')
  expect(buttonNamed('Remove picture').disabled).toBe(false)
  expect(wellInput().getAttribute('accept')).toBe(
    'image/png,image/jpeg,image/webp,image/gif',
  )
  expect(wellBox().hasAttribute('data-filled')).toBe(true)
})

test('Delete on the well takes the picture away, says so, and turns Remove off', async () => {
  // Arrange
  await drawSpecimen()
  const press = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Delete',
  })

  // Act
  await act(async () => {
    wellInput().dispatchEvent(press)
  })

  // Assert
  expect(press.defaultPrevented).toBe(true)
  expect(caption()).toBe('No picture.')
  expect(wellInput().getAttribute('aria-label')).toBe('Profile picture, empty')
  expect(statusLine()).toBe('Last action: Picture removed. The well is empty.')
  expect(buttonNamed('Remove picture').disabled).toBe(true)
  expect(wellBox().textContent).toContain('Drop, paste or press Enter')
})

test('Delete on an empty well and a key that is not Delete do nothing', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Remove picture').click()
  })
  const press = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Delete',
  })
  const other = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'a',
  })

  // Act
  await act(async () => {
    wellInput().dispatchEvent(press)
    wellInput().dispatchEvent(other)
  })

  // Assert
  expect(press.defaultPrevented).toBe(false)
  expect(other.defaultPrevented).toBe(false)
})

test('a drag of files over the well makes it the drop target with its sheet, and leaving puts it out', async () => {
  // Arrange
  await drawSpecimen()
  const file = makeFile('sunrise.png', 'image/png')

  // Act
  const enter = await sendDrag(wellBox(), 'dragenter', [file])
  const wasOver = wellBox().hasAttribute('data-over')
  const sheetWords = wellBox().textContent
  const over = await sendDrag(wellBox(), 'dragover', [file])
  await sendDrag(wellBox(), 'dragleave', [file])

  // Assert
  expect(enter.defaultPrevented).toBe(true)
  expect(over.defaultPrevented).toBe(true)
  expect(wasOver).toBe(true)
  expect(sheetWords).toContain('Drop to use this picture')
  expect(wellBox().hasAttribute('data-over')).toBe(false)
})

test('a drag that crosses a child of the well keeps it lit until the drag has left every child', async () => {
  // Arrange
  await drawSpecimen()
  const file = makeFile('sunrise.png', 'image/png')

  // Act
  await sendDrag(wellBox(), 'dragenter', [file])
  await sendDrag(wellInput(), 'dragenter', [file])
  await sendDrag(wellBox(), 'dragleave', [file])
  const stillOver = wellBox().hasAttribute('data-over')
  await sendDrag(wellInput(), 'dragleave', [file])

  // Assert
  expect(stillOver).toBe(true)
  expect(wellBox().hasAttribute('data-over')).toBe(false)
})

test('a drag of text lights nothing and is left to the browser', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const enter = await sendDrag(wellBox(), 'dragenter', 'text')
  const over = await sendDrag(wellBox(), 'dragover', 'text')
  const leave = await sendDrag(wellBox(), 'dragleave', 'text')
  const drop = await sendDrag(wellBox(), 'drop', 'text')

  // Assert
  expect(wellBox().hasAttribute('data-over')).toBe(false)
  expect(
    [enter, over, leave, drop].map((event) => event.defaultPrevented),
  ).toEqual([false, false, false, false])
})

test('a dropped picture is read first, with the loading sheet, then fills the well and says that it replaced one', async () => {
  // Arrange
  await drawSpecimen()
  const file = makeFile('sunrise.png', 'image/png', 38_400)

  // Act
  await sendDrag(wellBox(), 'dragenter', [file])
  await sendDrag(wellBox(), 'drop', [file])
  const whileReading = wellBox().textContent
  const wasLoading = wellBox().hasAttribute('data-loading')
  const statusWhileReading = statusLine()
  await finishReading()

  // Assert
  expect(whileReading).toContain('Reading the file')
  expect(wasLoading).toBe(true)
  expect(statusWhileReading).toBe(
    'Last action: Reading sunrise.png on this device.',
  )
  expect(caption()).toBe('Dropped: sunrise.png, 640 by 480 px, 38 KB')
  expect(statusLine()).toBe(
    'Last action: Dropped sunrise.png, replacing the picture that was there.',
  )
  expect(container.querySelector('img')?.getAttribute('src')).toBe(
    'blob:made-up-1',
  )
  expect(wellBox().hasAttribute('data-over')).toBe(false)
})

test('a drop that carries no file does nothing but put the drag out', async () => {
  // Arrange
  await drawSpecimen()
  const emptyDrop = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(emptyDrop, 'dataTransfer', {
    value: { files: [], items: [], types: ['Files'] },
  })
  await sendDrag(wellBox(), 'dragenter', [makeFile('a.png', 'image/png')])

  // Act
  await act(async () => {
    wellBox().dispatchEvent(emptyDrop)
  })

  // Assert
  expect(wellBox().hasAttribute('data-over')).toBe(false)
  expect(caption()).toBe('Drew: sample-1.svg, 320 by 320 px')
})

test('a pasted picture fills the well and says that it was pasted, and a paste of text is left alone', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const textPaste = await sendPaste([])
  const picturePaste = await sendPaste([
    makeFile('image.png', 'image/png', 120_000),
  ])
  await finishReading()

  // Assert
  expect(textPaste.defaultPrevented).toBe(false)
  expect(picturePaste.defaultPrevented).toBe(true)
  expect(caption()).toBe('Pasted: image.png, 640 by 480 px, 120 KB')
})

test('a pasted picture with no name gets the name pasted-picture', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await sendPaste([makeFile('', 'image/png')])
  await finishReading()

  // Assert
  expect(caption()).toBe('Pasted: pasted-picture, 640 by 480 px, 1 KB')
})

test('a file of the wrong kind is turned away in words, the picture stays, and the input is described by the sentence', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await sendDrag(wellBox(), 'drop', [makeFile('notes.pdf', 'application/pdf')])

  // Assert
  expect(container.textContent).toContain(
    'notes.pdf is not a PNG, JPEG, WebP or GIF picture.',
  )
  expect(wellBox().hasAttribute('data-refused')).toBe(true)
  expect(caption()).toBe('Drew: sample-1.svg, 320 by 320 px')
  expect(statusLine()).toBe(
    'Last action: notes.pdf is not a PNG, JPEG, WebP or GIF picture.',
  )
  const describedBy = wellInput().getAttribute('aria-describedby') ?? ''
  const sentenceId = describedBy.split(' ')[1] ?? ''
  expect(document.getElementById(sentenceId)?.textContent).toContain(
    'notes.pdf',
  )
  expect(reading.releases).toHaveLength(0)
})

test('a picture over two megabytes is turned away with its size and the limit', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await sendPaste([makeFile('poster.png', 'image/png', 3_200_000)])

  // Assert
  expect(statusLine()).toBe(
    'Last action: poster.png is 3.2 MB. The most is 2.0 MB.',
  )
})

test('a file the browser cannot decode is reported as one that could not be read, and the picture stays', async () => {
  // Arrange
  await drawSpecimen()
  reading.shouldFailToDecode = true

  // Act
  await sendPaste([makeFile('broken.png', 'image/png')])
  await finishReading()

  // Assert
  expect(statusLine()).toBe(
    'Last action: broken.png could not be read as a picture.',
  )
  expect(caption()).toBe('Drew: sample-1.svg, 320 by 320 px')
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:made-up-1')
})

test('a file given while another is being read wins: the first is dropped when it is done', async () => {
  // Arrange
  await drawSpecimen()
  await sendPaste([makeFile('first.png', 'image/png')])
  await sendPaste([makeFile('second.png', 'image/png')])

  // Act
  await finishReading()

  // Assert
  expect(caption()).toBe('Pasted: second.png, 640 by 480 px, 1 KB')
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:made-up-1')
})

test('a stale file that cannot be decoded says nothing, so that only the newest file may report', async () => {
  // Arrange
  await drawSpecimen()
  reading.shouldFailToDecode = true
  await sendPaste([makeFile('first.png', 'image/png')])
  reading.shouldFailToDecode = false
  await sendPaste([makeFile('second.png', 'image/png')])

  // Act
  await finishReading()

  // Assert
  expect(caption()).toBe('Pasted: second.png, 640 by 480 px, 1 KB')
  expect(statusLine()).not.toContain('could not be read')
})

test('a file chosen with the picker fills the well, and the input is emptied so that the same file can be chosen again', async () => {
  // Arrange
  await drawSpecimen()
  const file = makeFile('chosen.jpg', 'image/jpeg', 90_000)
  Object.defineProperty(wellInput(), 'files', { value: [file] })

  // Act
  await act(async () => {
    wellInput().dispatchEvent(new Event('change', { bubbles: true }))
  })
  await finishReading()

  // Assert
  expect(caption()).toBe('Chosen: chosen.jpg, 640 by 480 px, 90 KB')
  expect(wellInput().value).toBe('')
})

test('a picker that was cancelled hands over no file and changes nothing', async () => {
  // Arrange
  await drawSpecimen()
  Object.defineProperty(wellInput(), 'files', { value: [] })

  // Act
  await act(async () => {
    wellInput().dispatchEvent(new Event('change', { bubbles: true }))
  })

  // Assert
  expect(caption()).toBe('Drew: sample-1.svg, 320 by 320 px')
})

test('Choose a file presses the file input, which opens the picker', async () => {
  // Arrange
  await drawSpecimen()
  const press = vi.spyOn(HTMLInputElement.prototype, 'click')

  // Act
  await act(async () => {
    buttonNamed('Choose a file').click()
  })

  // Assert
  expect(press).toHaveBeenCalledTimes(1)
})

test('Draw a sample picture gives the well the next sample, and Remove picture empties it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    buttonNamed('Draw a sample picture').click()
  })
  const afterSample = caption()
  await act(async () => {
    buttonNamed('Remove picture').click()
  })

  // Assert
  expect(afterSample).toBe('Drew: sample-2.svg, 320 by 320 px')
  expect(caption()).toBe('No picture.')
})

test('a file dropped beside the well is kept from opening in the page, and a drag of text beside it is not', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const fileDrop = await sendDrag(document.body, 'drop', [
    makeFile('a.png', 'image/png'),
  ])
  const textDrop = await sendDrag(document.body, 'drop', 'text')

  // Assert
  expect(fileDrop.defaultPrevented).toBe(true)
  expect(textDrop.defaultPrevented).toBe(false)
})

test('the key of states names every state of the well', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Empty',
    'Hover',
    'Keyboard focus',
    'Drop target',
    'Loading',
    'Dropped',
    'Pasted',
    'Replaced',
    'Wrong kind of file',
    'Too large',
    'Removed',
    'Remove is off',
    'Touch',
  ])
})
