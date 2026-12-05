import { expect, test } from 'vitest'

import { makeSamplePicture } from './sample-picture.ts'
import {
  captionOf,
  checkFile,
  formatBytes,
  initialWellState,
  phaseOf,
  wellAttributes,
  wellName,
  wellReducer,
} from './well-model.ts'
import type { Picture } from './well-model.ts'

const DROPPED_PICTURE: Picture = {
  url: 'blob:made-up-address',
  name: 'sunrise.png',
  source: 'drop',
  width: 640,
  height: 480,
  bytes: 38_400,
}

test('a PNG, JPEG, WebP and GIF under two megabytes are taken', () => {
  // Arrange
  const types = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

  // Act
  const answers = types.map((type) =>
    checkFile({ name: 'a.img', size: 1_999_999, type }),
  )

  // Assert
  expect(answers).toEqual([null, null, null, null])
})

test('a file that is no picture of those kinds is turned away with its name in the sentence', () => {
  // Arrange
  const files = [
    { name: 'notes.pdf', size: 3_000, type: 'application/pdf' },
    { name: 'logo.svg', size: 3_000, type: 'image/svg+xml' },
    { name: 'mystery', size: 3_000, type: '' },
  ]

  // Act
  const answers = files.map((file) => checkFile(file))

  // Assert
  expect(answers).toEqual([
    'notes.pdf is not a PNG, JPEG, WebP or GIF picture.',
    'logo.svg is not a PNG, JPEG, WebP or GIF picture.',
    'mystery is not a PNG, JPEG, WebP or GIF picture.',
  ])
})

test('a picture over two megabytes is turned away with its size and the limit, and one at the limit is taken', () => {
  // Arrange
  const tooLarge = { name: 'poster.png', size: 3_200_000, type: 'image/png' }
  const atLimit = { name: 'poster.png', size: 2_000_000, type: 'image/png' }

  // Act
  const answers = [checkFile(tooLarge), checkFile(atLimit)]

  // Assert
  expect(answers).toEqual(['poster.png is 3.2 MB. The most is 2.0 MB.', null])
})

test('sizes are written in kilobytes below a megabyte, at least one, and in megabytes with a decimal above', () => {
  // Arrange
  const sizes = [0, 400, 38_400, 999_999, 1_000_000, 3_200_000]

  // Act
  const words = sizes.map((size) => formatBytes(size))

  // Assert
  expect(words).toEqual(['1 KB', '1 KB', '38 KB', '1.0 MB', '1.0 MB', '3.2 MB'])
})

test('the caption says how a picture arrived, its name, its pixels and its weight, and leaves the weight out for a drawn sample', () => {
  // Arrange
  const pasted: Picture = { ...DROPPED_PICTURE, source: 'paste' }
  const sample = makeSamplePicture(3)

  // Act
  const captions = [
    captionOf(DROPPED_PICTURE),
    captionOf(pasted),
    captionOf(sample),
  ]

  // Assert
  expect(captions).toEqual([
    'Dropped: sunrise.png, 640 by 480 px, 38 KB',
    'Pasted: sunrise.png, 640 by 480 px, 38 KB',
    'Drew: sample-3.svg, 320 by 320 px',
  ])
})

test('the well starts with the picture it is given, nothing being read and no drag over it', () => {
  // Arrange
  const sample = makeSamplePicture(1)

  // Act
  const state = initialWellState(sample)

  // Assert
  expect(state.picture).toEqual(sample)
  expect(state.intake).toEqual({ kind: 'idle' })
  expect(state.isOver).toBe(false)
  expect(state.message).toBe('A sample picture is in the well.')
})

test('a drag of files lights the well up and leaving puts it out', () => {
  // Arrange
  const state = initialWellState(null)

  // Act
  const over = wellReducer(state, { type: 'drag-over' })
  const left = wellReducer(over, { type: 'drag-leave' })

  // Assert
  expect(over.isOver).toBe(true)
  expect(left.isOver).toBe(false)
})

test('a file being read puts the well in the loading state, puts the drag out and says so', () => {
  // Arrange
  const over = wellReducer(initialWellState(null), { type: 'drag-over' })

  // Act
  const loading = wellReducer(over, {
    type: 'loading',
    name: 'sunrise.png',
    source: 'drop',
  })

  // Assert
  expect(loading.intake).toEqual({
    kind: 'loading',
    name: 'sunrise.png',
    source: 'drop',
  })
  expect(loading.isOver).toBe(false)
  expect(loading.message).toBe('Reading sunrise.png on this device.')
})

test('a picture that is read fills an empty well and says how it arrived', () => {
  // Arrange
  const state = initialWellState(null)

  // Act
  const loaded = wellReducer(state, {
    type: 'loaded',
    picture: DROPPED_PICTURE,
  })

  // Assert
  expect(loaded.picture).toEqual(DROPPED_PICTURE)
  expect(loaded.intake).toEqual({ kind: 'idle' })
  expect(loaded.message).toBe('Dropped sunrise.png.')
})

test('a picture that replaces another says that it replaced one', () => {
  // Arrange
  const state = initialWellState(makeSamplePicture(1))

  // Act
  const loaded = wellReducer(state, {
    type: 'loaded',
    picture: { ...DROPPED_PICTURE, source: 'paste' },
  })

  // Assert
  expect(loaded.message).toBe(
    'Pasted sunrise.png, replacing the picture that was there.',
  )
})

test('a file that was turned away leaves the picture that was there and says why', () => {
  // Arrange
  const state = initialWellState(makeSamplePicture(1))

  // Act
  const refused = wellReducer(state, {
    type: 'refused',
    message: 'notes.pdf is not a PNG, JPEG, WebP or GIF picture.',
  })

  // Assert
  expect(refused.picture).toEqual(state.picture)
  expect(refused.intake).toEqual({
    kind: 'refused',
    message: 'notes.pdf is not a PNG, JPEG, WebP or GIF picture.',
  })
  expect(refused.message).toBe(
    'notes.pdf is not a PNG, JPEG, WebP or GIF picture.',
  )
})

test('a file the browser cannot decode is reported as one that could not be read, and the picture stays', () => {
  // Arrange
  const state = initialWellState(makeSamplePicture(1))

  // Act
  const failed = wellReducer(state, { type: 'failed', name: 'broken.png' })

  // Assert
  expect(failed.picture).toEqual(state.picture)
  expect(failed.intake).toEqual({
    kind: 'refused',
    message: 'broken.png could not be read as a picture.',
  })
})

test('removing the picture empties the well and says so', () => {
  // Arrange
  const state = initialWellState(makeSamplePicture(1))

  // Act
  const removed = wellReducer(state, { type: 'remove' })

  // Assert
  expect(removed.picture).toBeNull()
  expect(removed.message).toBe('Picture removed. The well is empty.')
})

test('the face shows a drag first, then a file being read, then the picture, then the empty well', () => {
  // Arrange
  const filled = initialWellState(makeSamplePicture(1))
  const empty = initialWellState(null)
  const loading = wellReducer(filled, {
    type: 'loading',
    name: 'a.png',
    source: 'drop',
  })
  const over = wellReducer(loading, { type: 'drag-over' })

  // Act
  const phases = [filled, empty, loading, over].map((state) => phaseOf(state))

  // Assert
  expect(phases).toEqual(['filled', 'empty', 'loading', 'over'])
})

test('the attributes of the well follow its state: filled, loading, over and refused', () => {
  // Arrange
  const filled = initialWellState(makeSamplePicture(1))
  const refused = wellReducer(filled, { type: 'refused', message: 'No.' })
  const loading = wellReducer(initialWellState(null), {
    type: 'loading',
    name: 'a.png',
    source: 'choose',
  })

  // Act
  const results = [
    filled,
    refused,
    loading,
    wellReducer(loading, { type: 'drag-over' }),
  ].map((state) => wellAttributes(state))

  // Assert
  expect(results).toEqual([
    {
      'data-filled': '',
      'data-loading': undefined,
      'data-over': undefined,
      'data-refused': undefined,
    },
    {
      'data-filled': '',
      'data-loading': undefined,
      'data-over': undefined,
      'data-refused': '',
    },
    {
      'data-filled': undefined,
      'data-loading': '',
      'data-over': undefined,
      'data-refused': undefined,
    },
    {
      'data-filled': undefined,
      'data-loading': undefined,
      'data-over': '',
      'data-refused': undefined,
    },
  ])
})

test('the well is named after its picture, or says it is empty', () => {
  // Arrange
  const picture = DROPPED_PICTURE

  // Act
  const names = [wellName(picture), wellName(null)]

  // Assert
  expect(names).toEqual([
    'Profile picture, sunrise.png',
    'Profile picture, empty',
  ])
})
