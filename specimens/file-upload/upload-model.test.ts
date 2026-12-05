import { expect, test } from 'vitest'

import {
  formatSize,
  initialUploadState,
  isFull,
  neighbourOf,
  phaseOf,
  refusalOf,
  statusLineOf,
  typeLabelOf,
  uploadReducer,
} from './upload-model.ts'
import type { FileFacts, Source, UploadState } from './upload-model.ts'

const MEGABYTE = 1024 * 1024

/**
 * Makes the facts of a sample file, an image of a few kilobytes unless a test says otherwise.
 *
 * @param name - The file's name.
 * @param overrides - The facts that differ from a small PNG image.
 * @returns The file's facts.
 */
function fileNamed(
  name: string,
  overrides: Partial<FileFacts> = {},
): FileFacts {
  return { name, size: 2048, type: 'image/png', ...overrides }
}

/**
 * Adds files to a state the way the specimen does.
 *
 * @param state - The state before.
 * @param source - How the files are added.
 * @param files - The files.
 * @returns The state after the add.
 */
function added(
  state: UploadState,
  source: Source,
  files: readonly FileFacts[],
): UploadState {
  return uploadReducer(state, { type: 'add', source, files })
}

/**
 * Makes a state that holds five files that were taken.
 *
 * @returns The full state.
 */
function fullState(): UploadState {
  return added(initialUploadState(), 'choose', [
    fileNamed('a.png'),
    fileNamed('b.png'),
    fileNamed('c.png'),
    fileNamed('d.png'),
    fileNamed('e.png'),
  ])
}

test('an empty list says how to add a file and is in the empty phase', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('empty')
  expect(state.items).toEqual([])
  expect(state.message).toBe(
    'Ready. Choose files, drop them on the zone, or paste them with Ctrl+V or Command+V.',
  )
})

test('choosing two files adds two rows that begin to upload and says which were chosen', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'choose', [
    fileNamed('notes.txt', { type: 'text/plain' }),
    fileNamed('wireframe.png'),
  ])

  // Assert
  expect(next.items.map((item) => [item.id, item.name, item.status])).toEqual([
    ['file-1', 'notes.txt', 'uploading'],
    ['file-2', 'wireframe.png', 'uploading'],
  ])
  expect(next.items.every((item) => item.source === 'choose')).toBe(true)
  expect(next.message).toBe('Chose notes.txt and wireframe.png. Uploading.')
  expect(phaseOf(next)).toBe('uploading')
})

test('dropping a file says it was dropped, and pasting a file says it was pasted', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const dropped = added(state, 'drop', [
    fileNamed('report.pdf', { type: 'application/pdf' }),
  ])
  const pasted = added(state, 'paste', [fileNamed('screenshot.png')])

  // Assert
  expect(dropped.message).toBe('Dropped report.pdf. Uploading.')
  expect(dropped.items[0]?.source).toBe('drop')
  expect(pasted.message).toBe('Pasted screenshot.png. Uploading.')
  expect(pasted.items[0]?.source).toBe('paste')
})

test('four files in one add are said as three names and a count', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'drop', [
    fileNamed('a.png'),
    fileNamed('b.png'),
    fileNamed('c.png'),
    fileNamed('d.png'),
  ])

  // Assert
  expect(next.message).toBe(
    'Dropped a.png, b.png, c.png and 1 more. Uploading.',
  )
})

test('three files in one add are said as a list with the last one after and', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'choose', [
    fileNamed('a.png'),
    fileNamed('b.png'),
    fileNamed('c.png'),
  ])

  // Assert
  expect(next.message).toBe('Chose a.png, b.png and c.png. Uploading.')
})

test('a file over the size limit is refused with its size and the limit said in words, and stays in the list as an error row', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'choose', [
    fileNamed('huge.png', { size: 3 * MEGABYTE }),
  ])

  // Assert
  expect(next.items[0]).toMatchObject({
    name: 'huge.png',
    status: 'error',
    progress: 0,
    error: 'It is 3 MB, over the 2 MB limit.',
  })
  expect(next.message).toBe(
    'Refused huge.png. It is 3 MB, over the 2 MB limit.',
  )
  expect(phaseOf(next)).toBe('rest')
})

test('a file of a type the form does not take is refused and the reason is said in words', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'drop', [
    fileNamed('archive.zip', { type: 'application/zip' }),
    fileNamed('mystery', { type: '' }),
  ])

  // Assert
  expect(next.items.map((item) => item.error)).toEqual([
    'It is not an image, a PDF or a text file.',
    'It is not an image, a PDF or a text file.',
  ])
  expect(next.message).toBe(
    'Refused archive.zip. It is not an image, a PDF or a text file. Refused mystery. It is not an image, a PDF or a text file.',
  )
})

test('an add that holds files the form takes and one it refuses says both, in the order the files came', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'drop', [
    fileNamed('huge.png', { size: 5 * MEGABYTE }),
    fileNamed('notes.txt', { type: 'text/plain' }),
  ])

  // Assert
  expect(next.items.map((item) => item.status)).toEqual(['error', 'uploading'])
  expect(next.message).toBe(
    'Dropped notes.txt. Uploading. Refused huge.png. It is 5 MB, over the 2 MB limit.',
  )
})

test('the type is checked before the size, so a big archive is refused for its type', () => {
  // Arrange
  const facts = fileNamed('archive.zip', {
    type: 'application/zip',
    size: 9 * MEGABYTE,
  })

  // Act
  const reason = refusalOf(facts, 0)

  // Assert
  expect(reason).toBe('It is not an image, a PDF or a text file.')
})

test('a file exactly at the size limit is taken', () => {
  // Arrange
  const facts = fileNamed('edge.png', { size: 2 * MEGABYTE })

  // Act
  const reason = refusalOf(facts, 0)

  // Assert
  expect(reason).toBeNull()
})

test('the fifth file fills the list, the zone is disabled and a sixth file in the same add is refused with the number said', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = added(state, 'drop', [
    fileNamed('a.png'),
    fileNamed('b.png'),
    fileNamed('c.png'),
    fileNamed('d.png'),
    fileNamed('e.png'),
    fileNamed('f.png'),
  ])

  // Assert
  expect(next.items.map((item) => item.status)).toEqual([
    'uploading',
    'uploading',
    'uploading',
    'uploading',
    'uploading',
    'error',
  ])
  expect(next.items[5]?.error).toBe('The list holds 5 files at most.')
  expect(isFull(next)).toBe(true)
  expect(phaseOf(next)).toBe('disabled')
})

test('a full list takes nothing and says to remove one first', () => {
  // Arrange
  const state = fullState()

  // Act
  const next = added(state, 'paste', [fileNamed('extra.png')])

  // Assert
  expect(next.items).toHaveLength(5)
  expect(next.message).toBe(
    'The list holds 5 files. Remove one before you add more.',
  )
})

test('refused rows take no place: five taken files and one refused row make a full list, four taken files and a refused one do not', () => {
  // Arrange
  const withRefusal = added(initialUploadState(), 'choose', [
    fileNamed('huge.png', { size: 4 * MEGABYTE }),
    fileNamed('a.png'),
    fileNamed('b.png'),
    fileNamed('c.png'),
    fileNamed('d.png'),
  ])

  // Act
  const fullAfterFour = isFull(withRefusal)
  const fullAfterFive = isFull(
    added(withRefusal, 'choose', [fileNamed('e.png')]),
  )

  // Assert
  expect(withRefusal.items).toHaveLength(5)
  expect(fullAfterFour).toBe(false)
  expect(fullAfterFive).toBe(true)
})

test('an add with no file says that nothing was added, for each way of adding', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const messages = (['choose', 'drop', 'paste'] as const).map(
    (source) => added(state, source, []).message,
  )

  // Assert
  expect(messages).toEqual([
    'Nothing was added. No file was chosen.',
    'Nothing was added. The drop held no file.',
    'Nothing was added. The clipboard holds no file or image.',
  ])
})

test('the rows of an add are marked New and the rows of the add before lose the mark', () => {
  // Arrange
  const first = added(initialUploadState(), 'choose', [fileNamed('a.png')])

  // Act
  const second = added(first, 'paste', [fileNamed('b.png')])

  // Assert
  expect(first.items.map((item) => item.fresh)).toEqual([true])
  expect(second.items.map((item) => item.fresh)).toEqual([false, true])
})

test('each tick moves an upload on by 20 percent, and the fifth tick finishes it and says so', () => {
  // Arrange
  let state = added(initialUploadState(), 'drop', [
    fileNamed('notes.txt', { type: 'text/plain' }),
  ])

  // Act
  const progressByTick: number[] = []
  // Five ticks of 20 percent finish an upload
  for (let tick = 0; tick < 5; tick += 1) {
    state = uploadReducer(state, { type: 'tick' })
    progressByTick.push(state.items[0]?.progress ?? -1)
  }

  // Assert
  expect(progressByTick).toEqual([20, 40, 60, 80, 100])
  expect(state.items[0]?.status).toBe('done')
  expect(state.message).toBe('notes.txt uploaded.')
  expect(phaseOf(state)).toBe('rest')
})

test('two uploads that finish in the same tick are said together', () => {
  // Arrange
  let state = added(initialUploadState(), 'choose', [
    fileNamed('a.png'),
    fileNamed('b.png'),
  ])

  // Act
  for (let tick = 0; tick < 5; tick += 1) {
    state = uploadReducer(state, { type: 'tick' })
  }

  // Assert
  expect(state.message).toBe('a.png and b.png uploaded.')
})

test('a tick leaves a refused row and a finished row as they are and keeps the last sentence while nothing finishes', () => {
  // Arrange
  const state = added(initialUploadState(), 'drop', [
    fileNamed('huge.png', { size: 3 * MEGABYTE }),
    fileNamed('a.png'),
  ])

  // Act
  const next = uploadReducer(state, { type: 'tick' })

  // Assert
  expect(next.items[0]).toEqual(state.items[0])
  expect(next.items[1]?.progress).toBe(20)
  expect(next.message).toBe(state.message)
})

test('a tick with nothing on its way returns the same state', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const next = uploadReducer(state, { type: 'tick' })

  // Assert
  expect(next).toBe(state)
})

test('removing a file that is uploading stops it and says so', () => {
  // Arrange
  const state = added(initialUploadState(), 'choose', [
    fileNamed('a.png'),
    fileNamed('b.png'),
  ])

  // Act
  const next = uploadReducer(state, { type: 'remove', id: 'file-1' })

  // Assert
  expect(next.items.map((item) => item.name)).toEqual(['b.png'])
  expect(next.message).toBe('Removed a.png. Its upload stopped.')
})

test('removing the last row says that the list is empty and returns to the empty phase', () => {
  // Arrange
  let state = added(initialUploadState(), 'choose', [fileNamed('a.png')])
  // Five ticks of 20 percent finish an upload
  for (let tick = 0; tick < 5; tick += 1) {
    state = uploadReducer(state, { type: 'tick' })
  }

  // Act
  const next = uploadReducer(state, { type: 'remove', id: 'file-1' })

  // Assert
  expect(next.message).toBe('Removed a.png. The list is empty.')
  expect(phaseOf(next)).toBe('empty')
})

test('removing a file from a full list says that files can be added again', () => {
  // Arrange
  const state = fullState()

  // Act
  const next = uploadReducer(state, { type: 'remove', id: 'file-3' })

  // Assert
  expect(next.message).toBe(
    'Removed c.png. Its upload stopped. You can add files again.',
  )
  expect(isFull(next)).toBe(false)
})

test('removing a refused row from a full list does not say that files can be added again', () => {
  // Arrange
  // A full list takes nothing, so the refused row comes from an add that began with room for one file
  const withRefusedRow = added(
    added(initialUploadState(), 'choose', [
      fileNamed('a.png'),
      fileNamed('b.png'),
      fileNamed('c.png'),
      fileNamed('d.png'),
    ]),
    'drop',
    [fileNamed('e.png'), fileNamed('huge.png', { size: 4 * MEGABYTE })],
  )

  // Act
  const next = uploadReducer(withRefusedRow, { type: 'remove', id: 'file-6' })

  // Assert
  expect(withRefusedRow.items).toHaveLength(6)
  expect(next.message).toBe('Removed huge.png.')
  expect(isFull(next)).toBe(true)
})

test('removing a row that is not in the list changes nothing', () => {
  // Arrange
  const state = added(initialUploadState(), 'choose', [fileNamed('a.png')])

  // Act
  const next = uploadReducer(state, { type: 'remove', id: 'file-99' })

  // Assert
  expect(next).toBe(state)
})

test('the id of a removed row is not given to a new row', () => {
  // Arrange
  const first = added(initialUploadState(), 'choose', [fileNamed('a.png')])
  const removed = uploadReducer(first, { type: 'remove', id: 'file-1' })

  // Act
  const next = added(removed, 'choose', [fileNamed('b.png')])

  // Assert
  expect(next.items.map((item) => item.id)).toEqual(['file-2'])
})

test('dragging files over the zone makes it the drag-over phase and leaving ends it', () => {
  // Arrange
  const state = initialUploadState()

  // Act
  const over = uploadReducer(state, { type: 'drag-over' })
  const left = uploadReducer(over, { type: 'drag-leave' })

  // Assert
  expect(phaseOf(over)).toBe('drag-over')
  expect(phaseOf(left)).toBe('empty')
})

test('a drag over a zone that is already lit, and a leave from one that is not, change nothing', () => {
  // Arrange
  const state = initialUploadState()
  const over = uploadReducer(state, { type: 'drag-over' })

  // Act
  const overAgain = uploadReducer(over, { type: 'drag-over' })
  const leaveWithoutDrag = uploadReducer(state, { type: 'drag-leave' })

  // Assert
  expect(overAgain).toBe(over)
  expect(leaveWithoutDrag).toBe(state)
})

test('a full list is not lit by a drag', () => {
  // Arrange
  const state = fullState()

  // Act
  const next = uploadReducer(state, { type: 'drag-over' })

  // Assert
  expect(next.dragOver).toBe(false)
  expect(phaseOf(next)).toBe('disabled')
})

test('a drop ends the drag-over phase', () => {
  // Arrange
  const over = uploadReducer(initialUploadState(), { type: 'drag-over' })

  // Act
  const next = added(over, 'drop', [fileNamed('a.png')])

  // Assert
  expect(next.dragOver).toBe(false)
})

test('sizes are written in bytes below a kilobyte, in kilobytes below a megabyte and in megabytes above', () => {
  // Arrange
  const sizes = [0, 999, 1024, 1536, 1048575, 1048576, 3 * MEGABYTE, 2621440]

  // Act
  const written = sizes.map((size) => formatSize(size))

  // Assert
  expect(written).toEqual([
    '0 B',
    '999 B',
    '1 KB',
    '1.5 KB',
    '1 MB',
    '1 MB',
    '3 MB',
    '2.5 MB',
  ])
})

test('a type the form knows is named, an unknown one is written as it is, and an empty one says unknown', () => {
  // Arrange
  const types = ['image/png', 'application/pdf', 'text/markdown', '']

  // Act
  const labels = types.map((type) => typeLabelOf(type))

  // Assert
  expect(labels).toEqual([
    'PNG image',
    'PDF document',
    'text/markdown',
    'Unknown type',
  ])
})

test('a row says its percent while it uploads, Done when it is done, and the reason when it was refused', () => {
  // Arrange
  const uploading = { status: 'uploading', progress: 40, error: null } as const
  const done = { status: 'done', progress: 100, error: null } as const
  const refused = {
    status: 'error',
    progress: 0,
    error: 'It is 3 MB, over the 2 MB limit.',
  } as const

  // Act
  const lines = [uploading, done, refused].map((row) => statusLineOf(row))

  // Assert
  expect(lines).toEqual([
    'Uploading 40%',
    'Done',
    'Error: It is 3 MB, over the 2 MB limit.',
  ])
})

test('the row that takes the place of a removed one is the next, else the previous, else none', () => {
  // Arrange
  const items = [{ id: 'one' }, { id: 'two' }, { id: 'three' }]

  // Act
  const afterFirst = neighbourOf(items, 'one')
  const afterLast = neighbourOf(items, 'three')
  const onlyRow = neighbourOf([{ id: 'one' }], 'one')
  const unknownRow = neighbourOf(items, 'nine')

  // Assert
  expect(afterFirst).toBe('two')
  expect(afterLast).toBe('two')
  expect(onlyRow).toBeNull()
  expect(unknownRow).toBeNull()
})
