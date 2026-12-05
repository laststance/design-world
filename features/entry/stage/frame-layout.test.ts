import { expect, test } from 'vitest'

import { frameLayout } from './frame-layout.ts'

/** The window of a web variant. */
const WIDE_WINDOW = { widthPx: 1024, heightPx: 576 }

/** The window of a mobile variant. */
const PHONE_WINDOW = { widthPx: 390, heightPx: 844 }

test('scales a web window to the stage width under a fine pointer, at 1280, 1440 and 1380 px wide pages', () => {
  // Arrange
  const stageWidthsPx = [920, 1000, 960]

  // Act
  const layouts = stageWidthsPx.map((stageWidthPx) =>
    frameLayout({ stageWidthPx, window: WIDE_WINDOW, pointerIsFine: true }),
  )

  // Assert
  expect(layouts).toEqual([
    { mode: 'scaled', scale: 0.8984375 },
    { mode: 'scaled', scale: 0.9765625 },
    { mode: 'scaled', scale: 0.9375 },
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

test('scales a window at exactly 0.85, the smallest scale it may have, so that 12px text is drawn at 10.2px', () => {
  // Arrange
  const stageWidthPx = 870.4

  // Act
  const layout = frameLayout({
    stageWidthPx,
    window: WIDE_WINDOW,
    pointerIsFine: true,
  })

  // Assert
  expect(layout).toEqual({ mode: 'scaled', scale: 0.85 })
})

test('does not scale a window on a stage narrower than 0.85 of it, so that no text of it is drawn under 0.85 of its size', () => {
  // Arrange
  const stageWidthsPx = [870, 664, 342]

  // Act
  const layouts = stageWidthsPx.map((stageWidthPx) =>
    frameLayout({ stageWidthPx, window: WIDE_WINDOW, pointerIsFine: true }),
  )

  // Assert
  expect(layouts).toEqual([
    { mode: 'unscaled' },
    { mode: 'unscaled' },
    { mode: 'unscaled' },
  ])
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
  const stageWidthsPx = [615, 342, 312]

  // Act
  const layouts = stageWidthsPx.map((stageWidthPx) =>
    frameLayout({ stageWidthPx, window: PHONE_WINDOW, pointerIsFine: true }),
  )

  // Assert
  expect(layouts).toEqual([
    { mode: 'scaled', scale: 1 },
    { mode: 'scaled', scale: 0.8769230769230769 },
    { mode: 'unscaled' },
  ])
})
