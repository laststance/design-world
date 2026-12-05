import { expect, test } from 'vitest'

import { SCREEN_WIDTH } from './tv-data.ts'
import { panTargetFor } from './tv-pan.ts'

// Card of the tests below: protects=the ringed tile (or the opened screen) is in the window that the TV screen scrolls in;
// fails_when=a tile left or right of the window gives no scroll, a tile in view is moved, or a target runs past the frame;
// no_claim=the scroller's real width, which `tests/site/ten-foot-ui.spec.ts` measures in a browser

// The screen is 960 px wide (192 units of 5 px) in these tests, in a window 360 px wide: the frame can scroll 600 px

test('a tile left of the window pulls the window back so that the tile is centred', () => {
  // Arrange
  const view = {
    leftUnits: 20,
    widthUnits: 32,
    windowPx: 360,
    framePx: 960,
    scrollPx: 500,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  // The tile and its margin run from 85 to 275 px, its middle is 180 px, and the window is 360 wide
  expect(target).toBe(0)
})

test('a tile right of the window pushes the window on so that the tile is centred', () => {
  // Arrange
  const view = {
    leftUnits: 100,
    widthUnits: 32,
    windowPx: 360,
    framePx: 960,
    scrollPx: 0,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  // The tile and its margin run from 485 to 675 px, its middle is 580 px, and half the window is 180 px
  expect(target).toBe(400)
})

test('a tile that is already inside the window leaves the window where it is', () => {
  // Arrange
  const view = {
    leftUnits: 40,
    widthUnits: 32,
    windowPx: 360,
    framePx: 960,
    scrollPx: 100,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  // The tile and its margin run from 185 to 375 px, and the window shows 100 to 460 px
  expect(target).toBe(100)
})

test('a tile whose margin reaches past the window edge is centred, so that its ring is not cut off', () => {
  // Arrange
  const view = {
    leftUnits: 40,
    widthUnits: 32,
    windowPx: 360,
    framePx: 960,
    scrollPx: 190,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  // The tile itself starts at 200 px, inside the window that starts at 190 px, but its margin starts at 185 px: the
  // middle of tile and margin is 280 px, and half the window is 180 px
  expect(target).toBe(100)
})

test('a window as wide as the frame has nothing to pan, whatever the tile', () => {
  // Arrange
  const view = {
    leftUnits: 150,
    widthUnits: 32,
    windowPx: 1022,
    framePx: 1022,
    scrollPx: 0,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  expect(target).toBe(0)
})

test('the target never runs past the last pixel of the frame', () => {
  // Arrange
  const view = {
    leftUnits: 170,
    widthUnits: 22,
    windowPx: 360,
    framePx: 960,
    scrollPx: 0,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  // Centring the tile would need 640 px; the frame ends at 600
  expect(target).toBe(600)
})

test('a box wider than the window is centred on its own middle, which is how the opened screen is brought into view', () => {
  // Arrange
  const view = {
    leftUnits: 0,
    widthUnits: SCREEN_WIDTH,
    windowPx: 360,
    framePx: 960,
    scrollPx: 0,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  expect(target).toBe(300)
})

test('a window measured as zero wide (a page not laid out yet) gives no scroll', () => {
  // Arrange
  const view = {
    leftUnits: 100,
    widthUnits: 32,
    windowPx: 0,
    framePx: 0,
    scrollPx: 0,
  }

  // Act
  const target = panTargetFor(view)

  // Assert
  expect(target).toBe(0)
})
