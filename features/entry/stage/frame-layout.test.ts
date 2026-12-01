import { expect, test } from 'vitest'

import { frameLayout } from './frame-layout.ts'

/** The window of a web variant. */
const WIDE_WINDOW = { widthPx: 1024, heightPx: 576 }

/** The window of a mobile variant. */
const PHONE_WINDOW = { widthPx: 390, heightPx: 844 }

test('scales a web window to the stage width under a fine pointer, at 1280, 1440 and 720 px wide pages', () => {
  // Arrange
  const stageWidthsPx = [615, 710, 672]

  // Act
  const layouts = stageWidthsPx.map((stageWidthPx) =>
    frameLayout({ stageWidthPx, window: WIDE_WINDOW, pointerIsFine: true }),
  )

  // Assert
  expect(layouts).toEqual([
    { mode: 'scaled', scale: 0.6005859375 },
    { mode: 'scaled', scale: 0.693359375 },
    { mode: 'scaled', scale: 0.65625 },
  ])
})

test('never scales a window above its own size on a stage wider than it', () => {
  // Arrange
  const stageWidthPx = 1240

  // Act
  const layout = frameLayout({
    stageWidthPx,
    window: WIDE_WINDOW,
    pointerIsFine: true,
  })

  // Assert
  expect(layout).toEqual({ mode: 'scaled', scale: 1 })
})

test('scales a window at exactly 0.6, the smallest scale it may have', () => {
  // Arrange
  const stageWidthPx = 614.4

  // Act
  const layout = frameLayout({
    stageWidthPx,
    window: WIDE_WINDOW,
    pointerIsFine: true,
  })

  // Assert
  expect(layout).toEqual({ mode: 'scaled', scale: 0.6 })
})

test('does not scale a window on a stage narrower than 0.6 of it, so no control inside is shrunk', () => {
  // Arrange
  const stageWidthsPx = [614, 342]

  // Act
  const layouts = stageWidthsPx.map((stageWidthPx) =>
    frameLayout({ stageWidthPx, window: WIDE_WINDOW, pointerIsFine: true }),
  )

  // Assert
  expect(layouts).toEqual([{ mode: 'unscaled' }, { mode: 'unscaled' }])
})

test('does not scale a window under a coarse pointer, even on a wide stage', () => {
  // Arrange
  const stageWidthPx = 900

  // Act
  const layout = frameLayout({
    stageWidthPx,
    window: WIDE_WINDOW,
    pointerIsFine: false,
  })

  // Assert
  expect(layout).toEqual({ mode: 'unscaled' })
})

test('shows a mobile window at its own size on a wide stage and scales it on a narrower one', () => {
  // Arrange
  const stageWidthsPx = [615, 312, 200]

  // Act
  const layouts = stageWidthsPx.map((stageWidthPx) =>
    frameLayout({ stageWidthPx, window: PHONE_WINDOW, pointerIsFine: true }),
  )

  // Assert
  expect(layouts).toEqual([
    { mode: 'scaled', scale: 1 },
    { mode: 'scaled', scale: 0.8 },
    { mode: 'unscaled' },
  ])
})
