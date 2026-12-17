import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/**
 * Eight layout and token specimens of the mui-storybook content, the second half of the findings of group O of the
 * visual review of #185 (issue #212): the radial menu's key and exit (O5, N8), the lightbox's key and row of controls
 * (O5), the off canvas pictures (O6), the button's state captions (O7), the easing card's words (O8), the composer's
 * lines (O10) and the one name for a 1280px window (O11). Each test reads one of the review's own measures.
 */

// Nothing is read mid-animation: the viewer scales in and the pictures fade, so a measure would catch them on the way.
// The tests of the wheel's motion set their own preference.
test.use({ reducedMotion: 'reduce' })

/** The windows the specimens are read in: a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

/** The window of the stage's phone frame, which the key's rows and the lightbox's row of controls must also fit. */
const STAGE_WINDOW = { width: 342, height: 844 } as const

/** The windows of the tests that look at what a line of words holds: the three above and the stage's. */
const WINDOWS_AND_STAGE = [STAGE_WINDOW, ...WINDOWS] as const

/** The windows' size and the specimen page's name, for a title of a test. */
type Window = { readonly width: number; readonly height: number }

/**
 * Opens one specimen on its own page and waits until it has run.
 *
 * @param page - The page.
 * @param variant - The variant's id, such as `radial-menu--wheel`.
 * @param size - The window.
 */
async function openSpecimen(
  page: Page,
  variant: string,
  size: Window,
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(`/specimens/${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Tells whether the page is wider than its window, which a phone shows as a sideways scroll.
 *
 * @param page - The page.
 * @returns Whether the document scrolls sideways.
 */
async function isWiderThanWindow(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
}

/**
 * Finds the key of states under a specimen, by the role and name of its region.
 *
 * @param page - The page.
 * @returns The key's section.
 */
function statesKeyOf(page: Page): Locator {
  return page.getByRole('region', { name: 'States' })
}

/**
 * Presses Tab from the start of the page until the focus leaves the document, and counts the stops that lie inside a
 * picture (an `aria-hidden` box), which the key's pictures must never be.
 *
 * @param page - The page.
 * @returns How many stops stood inside a picture.
 */
async function tabStopsInPictures(page: Page): Promise<number> {
  await page.evaluate(() => {
    // Only an element has focus to give up
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  })
  let count = 0
  // The longest page of these specimens has fewer than sixty stops; the bound keeps a loop that never ends out
  for (let press = 0; press < 60; press += 1) {
    await page.keyboard.press('Tab')
    const isInPicture = await page.evaluate(
      () => document.activeElement?.closest('[aria-hidden="true"]') !== null,
    )
    // A stop inside a picture is the fault
    if (isInPicture) {
      count += 1
    }
  }
  return count
}

/**
 * Reads the pixel of a screenshot at each point, as the review sampled them: the colours the screen shows.
 *
 * @param page - The page, which decodes the picture.
 * @param picture - A screenshot of an element, one pixel to a CSS pixel.
 * @param points - Where to read, in CSS pixels from the element's top left.
 * @returns One `[red, green, blue]` for each point.
 */
async function pixelsAt(
  page: Page,
  picture: Buffer,
  points: readonly { readonly x: number; readonly y: number }[],
): Promise<number[][]> {
  return page.evaluate(
    async ({ base64, spots }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${base64}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')
      // A canvas without a context cannot be read
      if (context === null) {
        throw new Error('The page gave no canvas context')
      }
      context.drawImage(image, 0, 0)
      return spots.map(({ x, y }) =>
        Array.from(
          context.getImageData(Math.round(x), Math.round(y), 1, 1).data,
        ).slice(0, 3),
      )
    },
    { base64: picture.toString('base64'), spots: points },
  )
}

/**
 * Works out the contrast ratio of two colours as WCAG 2 says: the lighter's luminance plus 0.05 over the darker's plus
 * 0.05.
 *
 * @param first - `[red, green, blue]`, 0 to 255.
 * @param second - `[red, green, blue]`, 0 to 255.
 * @returns The ratio, 1 to 21.
 */
function contrastOf(
  first: readonly number[],
  second: readonly number[],
): number {
  const luminance = (colour: readonly number[]): number => {
    const [red = 0, green = 0, blue = 0] = colour.map((channel) => {
      const unit = channel / 255
      return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  )
  return (lighter + 0.05) / (darker + 0.05)
}

// ---------------------------------------------------------------------------------------------------------------
// O5: the radial menu's key of states, and N8: the wheel leaves as it enters
// ---------------------------------------------------------------------------------------------------------------

/** The looks of the wheel the key names, in the order the page gives them. */
const WHEEL_LOOKS = [
  'Closed',
  'Open, full circle',
  'Open, half circle',
  'Open, quarter circle',
  'Hover',
  'Focus',
  'Press',
  'Chosen',
] as const

// One test for each window, the stage's frame included
for (const size of WINDOWS_AND_STAGE) {
  test(`the radial menu page has a States key that names every look of the wheel, with no picture a Tab stop and no sideways scroll, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'radial-menu--wheel', size)

    // Act
    const key = statesKeyOf(page)
    const names = await key.getByRole('heading', { level: 3 }).allTextContents()
    const stopsInPictures = await tabStopsInPictures(page)

    // Assert
    await expect(key.locator('h2')).toHaveText('States')
    await expect(key.locator('h2')).toBeVisible()
    expect(names).toEqual([...WHEEL_LOOKS])
    expect(stopsInPictures).toBe(0)
    expect(await isWiderThanWindow(page)).toBe(false)
  })
}

/** One frame of the closing wheel, read on the browser's own frame clock. */
interface ExitFrame {
  /** Milliseconds since the key was pressed. */
  readonly at: number
  /** Whether the menu is still in the page. */
  readonly isMenuInPage: boolean
  /** Whether the menu is inert, out of the keyboard and the screen reader. */
  readonly isMenuInert: boolean
  /** The lowest opacity of the items, or `null` when there is no menu. */
  readonly lowestOpacity: number | null
}

/**
 * Opens the wheel with Tools and waits until its items have travelled out and show in full.
 *
 * The tests of the wheel's closing call it before they press Escape.
 *
 * @param page - The page, on the wheel.
 */
async function openWheel(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Tools' }).click()
  await expect(page.getByRole('menuitem', { name: 'Brush' })).toBeFocused()
  // The trip out has ended once every item shows in full
  await expect
    .poll(async () =>
      page
        .getByRole('menuitem')
        .evaluateAll((items) =>
          Math.min(
            ...items.map((item) => Number(getComputedStyle(item).opacity)),
          ),
        ),
    )
    .toBe(1)
}

/** The wheel a task after Escape, with the fade of each item read from its own timeline. */
interface WheelAfterEscape {
  /** Whether the menu is still in the page. */
  readonly isMenuInPage: boolean
  /** Whether the menu is inert, out of the keyboard and the screen reader. */
  readonly isMenuInert: boolean
  /** The length of each item's opacity transition, in ms. */
  readonly fadeMs: readonly number[]
  /** The opacity each item's transition goes to. */
  readonly fadesTo: readonly string[]
  /** Each item's opacity with its fade sought to the middle of its length: between its ends for a fade, at one for a jump. */
  readonly halfwayOpacity: readonly number[]
}

/**
 * Presses Escape on the open wheel and reads the menu in the key's own task, as soon as React has written the close:
 * whether it is in the page and inert, and the fade of each item from its own timeline (the length of its opacity
 * transition, the opacity it goes to and the opacity halfway), so that the answer does not depend on how far a slow
 * machine has drawn the fade by then.
 *
 * A `MutationObserver` reads it: its callback is a microtask of the task that wrote the close, which no frame and no
 * stall of the runner comes before, where a read a task later could find a fade that the document's timeline, which no
 * held clock holds, had ended in a stall (#1081).
 *
 * The test of the wheel's closing calls it with the page's clock held, so that the menu's timer of 200 ms waits for the
 * test's turns.
 *
 * @param page - The page, its wheel open ({@link openWheel}).
 * @returns The wheel as the key leaves it.
 */
async function wheelAfterEscape(page: Page): Promise<WheelAfterEscape> {
  // The reader stands in the page before the key is pressed (this call has returned): the key travels to the page by
  // another road than a script
  await page.evaluate(() => {
    Reflect.set(
      window,
      'wheelAfterEscape',
      new Promise<WheelAfterEscape>((resolve) => {
        const menu = document.querySelector('[role="menu"]')
        // With no menu open there is no close to read
        if (menu === null) {
          resolve({
            isMenuInPage: false,
            isMenuInert: false,
            fadeMs: [],
            fadesTo: [],
            halfwayOpacity: [],
          })
          return
        }
        const observer = new MutationObserver(() => {
          // Only the draw that makes the menu inert, or takes it out of the page, is the close
          if (menu.isConnected && !menu.hasAttribute('inert')) {
            return
          }
          observer.disconnect()
          const fades = Array.from(
            menu.querySelectorAll('[role="menuitem"]'),
          ).map((item) =>
            item
              .getAnimations()
              .find(
                (animation) =>
                  animation instanceof CSSTransition &&
                  animation.transitionProperty === 'opacity',
              ),
          )
          resolve({
            isMenuInPage: menu.isConnected,
            isMenuInert: menu.hasAttribute('inert'),
            fadeMs: fades.map((fade) =>
              Number(fade?.effect?.getTiming().duration ?? 0),
            ),
            fadesTo: fades.map((fade) =>
              fade?.effect instanceof KeyframeEffect
                ? String(fade.effect.getKeyframes().at(-1)?.opacity ?? '')
                : '',
            ),
            halfwayOpacity: fades.map((fade) => {
              const item =
                fade?.effect instanceof KeyframeEffect
                  ? fade.effect.target
                  : null
              // An item with no fade has no middle to read
              if (fade === undefined || !(item instanceof Element)) {
                return -1
              }
              // The fade is sought to its middle on its own timeline, read, and given back its place
              const startedAt = fade.currentTime
              fade.currentTime =
                Number(fade.effect?.getTiming().duration ?? 0) / 2
              const opacity = Number(getComputedStyle(item).opacity)
              fade.currentTime = startedAt
              return opacity
            }),
          })
        })
        // The menu's own attributes and its items', and the page's children, where a menu taken out would go
        observer.observe(document.body, {
          attributes: true,
          childList: true,
          subtree: true,
        })
      }),
    )
  })
  await page.keyboard.press('Escape')
  return page.evaluate(async () => {
    const read: Promise<WheelAfterEscape> = Reflect.get(
      window,
      'wheelAfterEscape',
    )
    return read
  })
}

/**
 * Opens the wheel, then presses Escape and reads the menu on every frame for 600 ms.
 *
 * @param page - The page, on the wheel.
 * @returns One entry for each frame since the press.
 */
async function traceWheelClosing(page: Page): Promise<ExitFrame[]> {
  await openWheel(page)
  // The recorder stands in the page before the key is pressed (this call has returned): the key travels to the page by
  // another road than a script, and one that arrived first would find no listener and leave the trace waiting for ever
  await page.evaluate(() => {
    Reflect.set(
      window,
      'wheelTrace',
      new Promise<ExitFrame[]>((resolve) => {
        const frames: ExitFrame[] = []
        addEventListener(
          'keydown',
          () => {
            const startedAt = performance.now()
            const sample = (): void => {
              const elapsed = performance.now() - startedAt
              const menu = document.querySelector('[role="menu"]')
              const opacities = Array.from(
                menu?.querySelectorAll('[role="menuitem"]') ?? [],
              ).map((item) => Number(getComputedStyle(item).opacity))
              frames.push({
                at: Math.round(elapsed),
                isMenuInPage: menu !== null,
                isMenuInert: menu?.hasAttribute('inert') ?? false,
                lowestOpacity:
                  opacities.length === 0 ? null : Math.min(...opacities),
              })
              // Frames are read for 600 ms, then the trace is handed over
              if (elapsed < 600) {
                requestAnimationFrame(sample)
                return
              }
              resolve(frames)
            }
            requestAnimationFrame(sample)
          },
          { capture: true, once: true },
        )
      }),
    )
  })
  await page.keyboard.press('Escape')
  return page.evaluate(async () => {
    const trace: Promise<ExitFrame[]> = Reflect.get(window, 'wheelTrace')
    return trace
  })
}

test.describe('the wheel closing where motion is welcome', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the wheel is still in the page one frame after Escape, out of the keyboard, with its items fading, and is gone only after they have gone back', async ({
    page,
  }) => {
    // Arrange
    // The menu leaves on a timer of 200 ms, which the test holds and turns: read on frames of the wall's clock, a loaded
    // runner can draw the first frame after Escape past the 200 ms, when the menu is gone (#1081). The items' fade runs on
    // the browser's own clock, so it is read a task after the key, where it has just begun
    await page.clock.install()
    await openSpecimen(page, 'radial-menu--wheel', WINDOWS[2])
    await openWheel(page)
    await holdThePageClock(page)
    const menu = page.locator('[role="menu"]')

    // Act
    const atTheKey = await wheelAfterEscape(page)
    await turnThePageClock(page, 16)
    const afterOneFrame = await menu.count()
    await turnThePageClock(page, 134)
    const after150Ms = await menu.count()
    await turnThePageClock(page, 300)

    // Assert
    expect(atTheKey).toEqual({
      isMenuInPage: true,
      isMenuInert: true,
      fadeMs: [200, 200, 200, 200, 200, 200],
      fadesTo: ['0', '0', '0', '0', '0', '0'],
      halfwayOpacity: expect.any(Array),
    })
    // Each item halfway through its fade stands between its ends, as a fade does and a jump at its end does not
    expect(
      atTheKey.halfwayOpacity.filter(
        (opacity) => !(opacity > 0.02 && opacity < 0.98),
      ),
    ).toEqual([])
    expect(afterOneFrame).toBe(1)
    expect(after150Ms).toBe(1)
    await expect(menu).toHaveCount(0)
  })

  test('the items fade over at least 100 ms, on opacity and not on everything', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'radial-menu--wheel', WINDOWS[2])
    await page.getByRole('button', { name: 'Tools' }).click()

    // Act
    const motion = await page
      .getByRole('menuitem', { name: 'Brush' })
      .evaluate((item) => {
        const style = getComputedStyle(item)
        const properties = style.transitionProperty.split(', ')
        const seconds = style.transitionDuration
          .split(', ')
          .map((duration) => Number.parseFloat(duration))
        return {
          properties,
          // A list of durations shorter than the properties' repeats from its start, as CSS reads it (one duration serves them all)
          opacitySeconds:
            seconds[properties.indexOf('opacity') % seconds.length],
        }
      })

    // Assert
    // The properties are named, one by one (the hover and the press of an item move its border and its ground too), and
    // never `all`
    expect(motion.properties).toEqual([
      'translate',
      'opacity',
      'border-color',
      'background-color',
    ])
    expect(motion.opacitySeconds).toBeGreaterThanOrEqual(0.1)
  })
})

test.describe('the wheel closing under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the wheel is gone on the first frame after Escape, with nothing moving', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'radial-menu--wheel', WINDOWS[2])

    // Act
    const frames = await traceWheelClosing(page)

    // Assert
    expect(frames[0]?.isMenuInPage).toBe(false)
    expect(frames.every((frame) => !frame.isMenuInPage)).toBe(true)
  })
})

test('the wheel opens by mouse, closes by Escape and by a choice with focus back on Tools, and an item is a 44px target', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'radial-menu--wheel', WINDOWS[2])
  const tools = page.getByRole('button', { name: 'Tools' })

  // Act
  await tools.click()
  const brush = await page
    .getByRole('menuitem', { name: 'Brush' })
    .boundingBox()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('menuitem', { name: 'Erase' })).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(tools).toBeFocused()
  expect(brush?.height).toBeGreaterThanOrEqual(44)
  expect(brush?.width).toBeGreaterThanOrEqual(44)
})

test.describe(
  'the wheel on a phone with a touch screen',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    })

    test('a tap on Tools opens the wheel and a tap on an item chooses it and names it', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/specimens/radial-menu--wheel')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      await page.getByRole('button', { name: 'Tools' }).tap()
      await page.getByRole('menuitem', { name: 'Shape' }).tap()

      // Assert
      await expect(page.getByRole('status')).toHaveText('Chose Shape.')
      expect(await isWiderThanWindow(page)).toBe(false)
    })
  },
)

// ---------------------------------------------------------------------------------------------------------------
// O5: the lightbox's key of states and its row of controls at 390
// ---------------------------------------------------------------------------------------------------------------

/** The looks of the gallery and its viewer the key names, in the order the page gives them. */
const GALLERY_LOOKS = [
  'Closed',
  'Open',
  'Zoomed',
  'First picture',
  'Last picture',
  'Hover',
  'Focus',
  'Press',
] as const

// One test for each window, the stage's frame included
for (const size of WINDOWS_AND_STAGE) {
  test(`the lightbox page has a States key that names every look of the gallery and its viewer, with no picture a Tab stop, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'lightbox--gallery-overlay', size)

    // Act
    const key = statesKeyOf(page)
    const names = await key.getByRole('heading', { level: 3 }).allTextContents()
    const stopsInPictures = await tabStopsInPictures(page)

    // Assert
    await expect(key.locator('h2')).toHaveText('States')
    await expect(key.locator('h2')).toBeVisible()
    expect(names).toEqual([...GALLERY_LOOKS])
    expect(stopsInPictures).toBe(0)
    expect(await isWiderThanWindow(page)).toBe(false)
  })
}

/** The four buttons of the viewer's row and where each stands. */
interface ControlRow {
  readonly previous: { x: number; y: number; width: number; height: number }
  readonly zoomOut: { x: number; y: number; width: number; height: number }
  readonly zoomIn: { x: number; y: number; width: number; height: number }
  readonly next: { x: number; y: number; width: number; height: number }
  readonly viewer: { x: number; y: number; width: number; height: number }
}

/**
 * Opens the viewer on the first picture and reads where its row of controls stands.
 *
 * @param page - The page, on the lightbox.
 * @returns The boxes of the four buttons and of the viewer.
 */
async function openViewerAndReadRow(page: Page): Promise<ControlRow> {
  await page.getByRole('button', { name: 'Open Ember' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const boxOf = async (name: string): Promise<ControlRow['previous']> => {
    const box = await dialog.getByRole('button', { name }).boundingBox()
    // A button that has no box is not on the screen
    if (box === null) {
      throw new Error(`The viewer shows no button named ${name}`)
    }
    return box
  }
  const viewer = await dialog.boundingBox()
  // A viewer that has no box is not on the screen
  if (viewer === null) {
    throw new Error('The viewer is not on the screen')
  }
  return {
    previous: await boxOf('Previous'),
    zoomOut: await boxOf('Zoom out'),
    zoomIn: await boxOf('Zoom in'),
    next: await boxOf('Next'),
    viewer,
  }
}

// One test for each window, the stage's frame included
for (const size of WINDOWS_AND_STAGE) {
  test(`the viewer's Previous, Zoom out, Zoom in and Next stand in one row with Previous and Next at its two ends, each 44px by 44px, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'lightbox--gallery-overlay', size)

    // Act
    const row = await openViewerAndReadRow(page)

    // Assert
    const tops = [row.previous.y, row.zoomOut.y, row.zoomIn.y, row.next.y]
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1)
    expect(row.previous.x).toBeLessThan(row.zoomOut.x)
    expect(row.zoomOut.x).toBeLessThan(row.zoomIn.x)
    expect(row.zoomIn.x).toBeLessThan(row.next.x)
    // The two ends of the row are the viewer's padding (12px) in from its edges
    expect(row.previous.x - row.viewer.x).toBeLessThanOrEqual(14)
    expect(
      row.viewer.x + row.viewer.width - (row.next.x + row.next.width),
    ).toBeLessThanOrEqual(14)
    // Every button of the row is a 44px target each way
    for (const box of [row.previous, row.zoomOut, row.zoomIn, row.next]) {
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    expect(await isWiderThanWindow(page)).toBe(false)
  })
}

test('the lightbox works by mouse and keyboard: a tile opens the viewer, the arrow keys and Zoom in change it, Escape closes it and focus goes back to the tile', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'lightbox--gallery-overlay', WINDOWS[2])
  const tile = page.getByRole('button', { name: 'Open Moss' })

  // Act
  await tile.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('3 of 8')
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText('4 of 8')
  const widthOf = async (): Promise<number> =>
    dialog
      .getByRole('img')
      .evaluate((picture) => picture.getBoundingClientRect().width)
  const ownSize = await widthOf()
  await dialog.getByRole('button', { name: 'Zoom in' }).click()
  const zoomedSize = await widthOf()
  await page.keyboard.press('Escape')

  // Assert
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Open Dusk' })).toBeFocused()
  expect(zoomedSize).toBeCloseTo(ownSize * 1.5, 0)
})

test.describe(
  'the lightbox on a phone with a touch screen',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    })

    test('a tap on a tile opens the viewer, a tap on Next shows the second picture and a tap on Close shuts it', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/specimens/lightbox--gallery-overlay')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      await page.getByRole('button', { name: 'Open Ember' }).tap()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Next' }).tap()
      await expect(dialog).toContainText('2 of 8')
      await dialog.getByRole('button', { name: 'Close' }).tap()

      // Assert
      await expect(dialog).toBeHidden()
    })
  },
)

// ---------------------------------------------------------------------------------------------------------------
// O6: the off canvas pictures tell their three states apart
// ---------------------------------------------------------------------------------------------------------------

/** The pictures of the key, the word each says and where the panel's near edge stands in it. */
const EDGE_PICTURES = [
  { sample: 'open-left', word: 'Left', side: 'left' },
  { sample: 'open-right', word: 'Right', side: 'right' },
  { sample: 'open-bottom', word: 'Bottom', side: 'bottom' },
  { sample: 'persistent', word: 'Form', side: 'right' },
] as const

/**
 * Reads the colour of a picture's panel and of the ground beside it, six pixels either side of the panel's near edge.
 *
 * @param page - The page.
 * @param sample - The picture's `data-sample`.
 * @param side - The side the panel stands on.
 * @returns The panel's colour, then the ground's.
 */
async function panelAndGroundOf(
  page: Page,
  sample: string,
  side: 'left' | 'right' | 'bottom',
): Promise<[number[], number[]]> {
  const picture = page.locator(`[data-sample="${sample}"]`)
  await picture.scrollIntoViewIfNeeded()
  const frame = await picture.boundingBox()
  const panel = await picture
    .locator('[data-sample-part="panel"]')
    .boundingBox()
  // A picture or a panel that has no box is not on the screen
  if (frame === null || panel === null) {
    throw new Error(`The picture ${sample} has no panel on the screen`)
  }
  const middleY = panel.y + panel.height / 2 - frame.y
  const nearX = panel.x + (side === 'left' ? panel.width : 0) - frame.x
  const inside = side === 'left' ? -6 : 6
  const points =
    side === 'bottom'
      ? [
          { x: panel.x - frame.x + 10, y: middleY },
          { x: panel.x - frame.x + 10, y: panel.y - frame.y - 6 },
        ]
      : [
          { x: nearX + inside, y: middleY },
          { x: nearX - inside, y: middleY },
        ]
  const shot = await picture.screenshot({ scale: 'css' })
  const [panelColour = [], groundColour = []] = await pixelsAt(
    page,
    shot,
    points,
  )
  return [panelColour, groundColour]
}

// One test for each window
for (const size of WINDOWS) {
  test(`each open picture of the off canvas key shows its panel at 3:1 or more against its ground and says its side in a word, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'off-canvas--edges', size)

    // Act
    const found: string[] = []
    // Each picture is read on its own
    for (const { sample, word, side } of EDGE_PICTURES) {
      const [panel, ground] = await panelAndGroundOf(page, sample, side)
      const text = await page.locator(`[data-sample="${sample}"]`).innerText()
      const contrast = contrastOf(panel, ground)
      // A panel under 3:1 against its ground, or a picture without its word, is the fault
      if (contrast < 3 || !text.includes(word)) {
        found.push(`${sample}: ${contrast.toFixed(2)}:1, says "${text}"`)
      }
    }

    // Assert
    expect(found).toEqual([])
  })
}

test('the three states of the off canvas key (open from the left, open from the right, closed) say three different words', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'off-canvas--edges', WINDOWS[2])

  // Act
  const words = await Promise.all(
    ['open-left', 'open-right', 'closed'].map(async (sample) =>
      page.locator(`[data-sample="${sample}"]`).innerText(),
    ),
  )

  // Assert
  expect(words).toEqual(['Left', 'Right', 'Closed'])
})

// ---------------------------------------------------------------------------------------------------------------
// O7: the floating button's four states are named under each button
// ---------------------------------------------------------------------------------------------------------------

/**
 * Finds the card that holds the four buttons held in their states.
 *
 * @param page - The page.
 * @returns The card.
 */
function statesCardOf(page: Page): Locator {
  return page.locator('section.cell').filter({
    has: page.getByRole('heading', { name: 'Hover, focus and press' }),
  })
}

// One test for each window, the stage's frame included
for (const size of WINDOWS_AND_STAGE) {
  test(`each of the four buttons of "Hover, focus and press" has its state under it, Rest, Hover, Focus and Press, centred on the button, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'floating-action-button--app-screens', size)
    const card = statesCardOf(page)
    await card.scrollIntoViewIfNeeded()

    // Act
    const captions = await card.locator('figcaption').allTextContents()
    const places = await card.locator('figure').evaluateAll((figures) =>
      figures.map((figure) => {
        const button = figure.querySelector('.fab')
        const caption = figure.querySelector('figcaption')
        // A figure without its button or its caption is a fault that no place can excuse
        if (button === null || caption === null) {
          return { isBelow: false, offset: Number.POSITIVE_INFINITY }
        }
        const buttonBox = button.getBoundingClientRect()
        const captionBox = caption.getBoundingClientRect()
        const buttonMiddle = buttonBox.left + buttonBox.width / 2
        const captionMiddle = captionBox.left + captionBox.width / 2
        return {
          isBelow: captionBox.top >= buttonBox.bottom + 6,
          offset: Math.abs(captionMiddle - buttonMiddle),
        }
      }),
    )

    // Assert
    expect(captions).toEqual(['Rest', 'Hover', 'Focus', 'Press'])
    expect(places.every((place) => place.isBelow)).toBe(true)
    expect(places.every((place) => place.offset <= 1)).toBe(true)
    expect(await isWiderThanWindow(page)).toBe(false)
  })
}

test.describe('the floating button answering the reader', () => {
  test.use({ reducedMotion: 'reduce' })

  // A touch screen has no hover, so the pointer's answer is read where a mouse is
  test(
    'the floating button answers the pointer with a lighter face, and a press by mouse reports what it opened',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(
        page,
        'floating-action-button--app-screens',
        WINDOWS[2],
      )
      const button = page.locator('.ph .fab').first()
      const colourOf = async (): Promise<string> =>
        button.evaluate((node) => getComputedStyle(node).backgroundColor)
      const rest = await colourOf()

      // Act
      await button.hover()
      const hovered = await colourOf()
      await button.click()

      // Assert
      expect(rest).toBe('rgb(245, 165, 36)')
      expect(hovered).toBe('rgb(255, 194, 71)')
      await expect(page.locator('#o-mail').first()).toBeVisible()
    },
  )

  // Safari does not put a link on the Tab path by default, so the keyboard's ring is read in Chromium
  test(
    'the floating button shows the keyboard its ring: a solid outline when the focus comes back to it by Tab',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(
        page,
        'floating-action-button--app-screens',
        WINDOWS[2],
      )
      const button = page.locator('.ph .fab').first()

      // Act
      await button.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      const ring = await page.evaluate(() => {
        const focused = document.activeElement
        return focused === null
          ? 'none'
          : getComputedStyle(focused).outlineStyle
      })

      // Assert
      await expect(button).toBeFocused()
      expect(ring).toBe('solid')
    },
  )
})

// ---------------------------------------------------------------------------------------------------------------
// O8: the easing card's words name the control that is there
// ---------------------------------------------------------------------------------------------------------------

/**
 * Reads how far the first dot has travelled along its track: 0 at the start, 1 at the end.
 *
 * @param page - The page.
 * @returns The share of the track.
 */
async function dotTravelOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const dot = document.querySelector('.dot.dec')?.getBoundingClientRect()
    const track = document.querySelector('.track')?.getBoundingClientRect()
    // A page without its dot has nothing to read
    if (!dot || !track) {
      throw new Error('The page has no dot on its track')
    }
    return (dot.left - track.left - 4) / (track.width - 28)
  })
}

test.describe('the easing card under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  // One test for each window
  for (const size of WINDOWS) {
    test(`the "Run all curves" card says to press Run all dots, and Space, a click do what it says, at ${String(size.width)}px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'easing--named-curves', size)
      const run = page.getByRole('checkbox', { name: 'Run all dots' })
      const card = page.locator('section.cell', { hasText: 'Run all curves' })

      // Act
      await run.focus()
      await page.keyboard.press('Space')
      const afterSpace = await dotTravelOf(page)
      const isOnAfterSpace = await run.isChecked()
      await page.keyboard.press('Space')
      const afterSecondSpace = await dotTravelOf(page)
      await page.locator('label.pick').click()
      const afterClick = await dotTravelOf(page)

      // Assert
      await expect(card.locator('.note')).toHaveText(
        'Press Run all dots and the four dots travel at once. Press it again and they come back. Every dot takes the same 700 ms, so only the shape differs.',
      )
      expect(isOnAfterSpace).toBe(true)
      expect(afterSpace).toBeCloseTo(1, 1)
      expect(afterSecondSpace).toBeCloseTo(0, 1)
      expect(afterClick).toBeCloseTo(1, 1)
    })
  }

  test('Run all dots shows that it is on: a ring drawn in its face that fills when it is on and empties when it is off, beside the check box state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'easing--named-curves', WINDOWS[2])
    const label = page.locator('label.pick')
    const markOf = async (): Promise<{
      content: string
      backgroundColor: string
      borderColor: string
    }> =>
      label.evaluate((node) => {
        const before = getComputedStyle(node, '::before')
        return {
          content: before.content,
          backgroundColor: before.backgroundColor,
          borderColor: before.borderColor,
        }
      })
    const faceOf = async (): Promise<string> =>
      label.evaluate((node) => getComputedStyle(node).boxShadow)
    const offMark = await markOf()
    const offFace = await faceOf()

    // Act
    await label.click()
    const onMark = await markOf()
    const onFace = await faceOf()

    // Assert
    await expect(
      page.getByRole('checkbox', { name: 'Run all dots' }),
    ).toBeChecked()
    expect(offMark).toEqual({
      content: '""',
      backgroundColor: 'rgba(0, 0, 0, 0)',
      borderColor: 'rgb(122, 122, 122)',
    })
    expect(onMark).toEqual({
      content: '""',
      backgroundColor: 'rgb(124, 183, 255)',
      borderColor: 'rgb(124, 183, 255)',
    })
    expect(onFace).not.toBe(offFace)
  })
})

test.describe(
  'the easing card on a phone with a touch screen',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    })

    test('a tap on Run all dots sends the four dots and a second tap brings them back', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/specimens/easing--named-curves')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      await page.locator('label.pick').tap()
      const afterFirstTap = await dotTravelOf(page)
      await page.locator('label.pick').tap()
      const afterSecondTap = await dotTravelOf(page)

      // Assert
      expect(afterFirstTap).toBeCloseTo(1, 1)
      expect(afterSecondTap).toBeCloseTo(0, 1)
    })
  },
)

// ---------------------------------------------------------------------------------------------------------------
// O10: the composer shows whole lines
// ---------------------------------------------------------------------------------------------------------------

// One test for each window, the stage's frame included
for (const size of WINDOWS_AND_STAGE) {
  test(`no composer sample of the social timeline cuts a line of its text: each box is tall enough for all of it, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'feed-layout--social-timeline', size)

    // Act
    const boxes = await page
      .locator('textarea[readonly]')
      .evaluateAll((areas) =>
        areas.map((area) => ({
          id: area.id,
          clientHeight: area.clientHeight,
          scrollHeight: area.scrollHeight,
        })),
      )

    // Assert
    expect(boxes.map((box) => box.id)).toEqual(['t2', 't3'])
    // Each box holds all of its text
    for (const box of boxes) {
      expect(box.scrollHeight).toBeLessThanOrEqual(box.clientHeight)
    }
    expect(await isWiderThanWindow(page)).toBe(false)
  })
}

// One test for each window, the stage's frame included
for (const size of WINDOWS_AND_STAGE) {
  test(`the composer states are a picture whole: Tab goes from the timeline's last Like past their Post to the next control, and their note names the timeline's box as the live one, at ${String(size.width)}px (#1045)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'feed-layout--social-timeline', size)
    const composerStates = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Composer states' }) })
    await page.getByRole('button', { name: 'Like 7', exact: true }).focus()

    // Act
    await pressTab(page)

    // Assert
    await expect(
      page.getByRole('link', { name: 'Feed layout', exact: false }),
    ).toBeFocused()
    await expect(
      composerStates.getByText('Two pictures of the box.', { exact: false }),
    ).toBeVisible()
    await expect(
      composerStates.getByText('The box in the timeline takes typing', {
        exact: false,
      }),
    ).toBeVisible()
  })
}

test('the over-the-limit sample keeps Post off and its box clear of the button, at 1280px', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'feed-layout--social-timeline', WINDOWS[2])
  const compose = page.locator('.compose').filter({ has: page.locator('#t3') })

  // Act
  const box = await compose.locator('textarea').boundingBox()
  const post = await compose.getByRole('button', { name: 'Post' }).boundingBox()

  // Assert
  await expect(compose.getByRole('button', { name: 'Post' })).toBeDisabled()
  expect(
    (post?.y ?? 0) - ((box?.y ?? 0) + (box?.height ?? 0)),
  ).toBeGreaterThanOrEqual(6)
})

// ---------------------------------------------------------------------------------------------------------------
// O11: one name for each width across the two specimens
// ---------------------------------------------------------------------------------------------------------------

/**
 * Reads the name of the window the page is in, as the breakpoints specimen and the panels specimen say it.
 *
 * @param page - The page, in the window to read.
 * @param variant - `breakpoints--named-widths` or `responsive-layout--panels`.
 * @param selector - The elements that name the window; the shown one is read.
 * @returns The words of the one that shows.
 */
async function nameOfWindowIn(
  page: Page,
  variant: string,
  selector: string,
): Promise<string> {
  await page.goto(`/specimens/${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const shown = page.locator(selector).filter({ visible: true })
  await expect(shown).toHaveCount(1)
  return (await shown.innerText()).trim()
}

// One test for each window and the name both specimens must give it
for (const [size, name] of [
  [WINDOWS[0], 'phone'],
  [WINDOWS[1], 'tablet'],
  [WINDOWS[2], 'laptop'],
] as const) {
  test(`a ${String(size.width)}px window is a ${name} in both the breakpoints specimen and the panels specimen`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)

    // Act
    const inBreakpoints = await nameOfWindowIn(
      page,
      'breakpoints--named-widths',
      '.lv',
    )
    const inPanels = await nameOfWindowIn(
      page,
      'responsive-layout--panels',
      '.f-p, .f-t, .f-d',
    )

    // Assert
    expect(inBreakpoints).toBe(name)
    expect(inPanels.startsWith(name)).toBe(true)
    expect(inPanels).not.toMatch(/desktop/iu)
  })
}
