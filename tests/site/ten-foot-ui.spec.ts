import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual review of #133 found on the two specimens of the 10-foot UI entry (L2 and L3 of #199), with the
 * review's own measures:
 *
 * - L2, the remote's screen (`ten-foot-ui--remote`): every word of the TV picture is 12px or more at every width, the
 *   screen is wider than a narrow window and follows the ring, and the screen scrolls by a wheel, a swipe and a press.
 * - L3, the touched screen (`ten-foot-ui--pointer-touch`): Close hands the focus back to the control that opened the
 *   screen, stays on the Tab path while nothing shows, and Play and My list show a hover and a press.
 *
 * Each test carries its card: what it protects, what wrong result it rejects, and what a pass does not prove.
 */

/** The remote's specimen page, with the screen at rest. */
const REMOTE = '/specimens/ten-foot-ui--remote?state=closed'

/** The touched screen's specimen page, with nothing showing. */
const TOUCHED = '/specimens/ten-foot-ui--pointer-touch?state=closed'

/** The smallest word of the screen, in px: the review's line for a word that a reader can read. */
const SMALLEST_WORD_PX = 12

/** The widths the review measured: the stage's 342px window, a phone, a tablet and a laptop. */
const PHONE_WIDTHS = [342, 390] as const

/** The widths of a window with a mouse and a keyboard. */
const DESKTOP_WIDTHS = [768, 1280] as const

/**
 * Opens a specimen page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the size of every word under the TV frame, as the review did: the font size of the parent of each text node.
 *
 * @param page - The page with the remote's specimen.
 * @returns The font size in px of each word.
 */
async function wordSizesOfScreen(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-tv-frame]')
    // A page with no frame is a mistake of the test
    if (frame === null) {
      throw new Error('The page has no TV frame.')
    }
    const sizes: number[] = []
    const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT)
    // Each text node that holds a word
    for (
      let node = walker.nextNode();
      node !== null;
      node = walker.nextNode()
    ) {
      const holder = node.parentElement
      // A text node of blanks has no word to read
      if (holder !== null && (node.textContent ?? '').trim() !== '') {
        sizes.push(Number.parseFloat(getComputedStyle(holder).fontSize))
      }
    }
    return sizes
  })
}

/**
 * Reads where the tile that holds the ring stands against the window that the screen scrolls in.
 *
 * @param page - The page with the remote's specimen.
 * @returns The ringed tile's id, its left and right edges, and the window's, in the viewport's px.
 */
async function readRing(page: Page): Promise<{
  id: string
  tileLeft: number
  tileRight: number
  windowLeft: number
  windowRight: number
}> {
  return page.evaluate(() => {
    const scroller = document.querySelector('[data-tv-window]')
    const id = scroller?.getAttribute('aria-activedescendant')
    const tile =
      id === null || id === undefined ? null : document.getElementById(id)
    // A screen with no ringed tile is a mistake of the page
    if (scroller === null || id === null || id === undefined || tile === null) {
      throw new Error('The screen names no ringed tile.')
    }
    const windowBox = scroller.getBoundingClientRect()
    const tileBox = tile.getBoundingClientRect()
    return {
      id,
      tileLeft: tileBox.left,
      tileRight: tileBox.right,
      windowLeft: windowBox.left,
      windowRight: windowBox.right,
    }
  })
}

/**
 * Says whether the ringed tile lies inside the window, with the whole of the tile's lift and ring.
 *
 * @param page - The page with the remote's specimen.
 * @returns `true` when the tile's left and right edges are between the window's.
 */
async function isRingInWindow(page: Page): Promise<boolean> {
  const ring = await readRing(page)
  return ring.tileLeft >= ring.windowLeft && ring.tileRight <= ring.windowRight
}

/**
 * Presses the Tab key until the focus is on a control, the way a keyboard reader goes to it.
 *
 * @param page - The page.
 * @param control - The control to reach.
 * @param direction - `'back'` goes to the stops before the focus (Shift+Tab); the stops after it without it.
 * @throws When forty presses do not reach it.
 */
async function tabTo(
  page: Page,
  control: Locator,
  direction: 'on' | 'back' = 'on',
): Promise<void> {
  // The page has fewer than forty stops: a control not reached by then is not on the Tab path
  for (let press = 0; press < 40; press += 1) {
    await pressTab(page, direction)
    // The focus is on the control the reader looks for
    if (
      await control.evaluate((element) => element === document.activeElement)
    ) {
      return
    }
  }
  throw new Error('Forty presses of Tab did not reach the control.')
}

/**
 * Waits until every transition and animation of the page has ended, so that a colour is read where it settles.
 *
 * @param page - The page.
 */
async function waitForMotionEnd(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })
}

/**
 * Reads the computed background colour of a button.
 *
 * @param button - The button.
 * @returns The colour as the browser computes it.
 */
async function backgroundOf(button: Locator): Promise<string> {
  return button.evaluate((element) => getComputedStyle(element).backgroundColor)
}

/**
 * Reads the computed surface shade of a button: both its background colour and its CSS filter, so a press that darkens
 * via `brightness(0.82)` is captured alongside a colour change.
 *
 * @param button - The button.
 * @returns The background colour and filter as the browser computes them.
 */
async function shadeOf(button: Locator): Promise<string> {
  return button.evaluate((element) => {
    const style = getComputedStyle(element)
    return `${style.backgroundColor} | ${style.filter}`
  })
}

/** The colour of a featured button at rest, under the mouse, and while the mouse presses it. */
interface Shades {
  readonly rest: string
  readonly hover: string
  readonly press: string
}

/**
 * Reads the colour of a featured button of the touched screen at rest, with the mouse over it and with the mouse pressing
 * it, each once its transition has ended.
 *
 * @param page - The page of the touched screen.
 * @param name - The name of the button: Play or My list.
 * @returns The three colours.
 * @throws When the button has no box on the screen.
 */
async function shadesOf(page: Page, name: string): Promise<Shades> {
  const button = page.getByRole('button', { name, exact: true })
  await page.mouse.move(0, 0)
  await waitForMotionEnd(page)
  const rest = await shadeOf(button)
  const box = await button.boundingBox()
  // A button with no box is not on the screen
  if (box === null) {
    throw new Error(`${name} has no box on the screen.`)
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await waitForMotionEnd(page)
  const hover = await shadeOf(button)
  await page.mouse.down()
  await waitForMotionEnd(page)
  const press = await shadeOf(button)
  await page.mouse.up()
  return { rest, hover, press }
}

// Each phone width gets its own tests
for (const width of PHONE_WIDTHS) {
  test.describe(`the remote's screen in a ${String(width)}px phone window`, () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { width, height: 844 },
    })

    test(`every word of the TV picture is 12px or more at ${String(width)}px, so that a phone reader can read it`, async ({
      page,
    }) => {
      // protects=the words of the TV picture can be read on a phone; fails_when=a word is drawn under 12px (the review's 3.6 to 11.3px at 342px);
      // no_claim=the picture shows every word that a TV would, only that those drawn are 12px or more
      // Arrange
      await openSpecimen(page, REMOTE)

      // Act
      const sizes = await wordSizesOfScreen(page)

      // Assert
      // The four words of the screen, the 21 titles of the tiles and the safe margin's caption
      expect(sizes).toHaveLength(26)
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_WORD_PX)
    })

    test(`the words of a selected tile and of the Now showing screen are 12px or more at ${String(width)}px`, async ({
      page,
    }) => {
      // protects=the Selected tag and the Now showing words can be read on a phone; fails_when=the tag is drawn at 2.2 units (11px);
      // no_claim=the tag's place on the tile
      // Arrange
      await openSpecimen(page, REMOTE)
      await page.getByRole('button', { name: 'OK', exact: true }).tap()

      // Act
      const sizes = await wordSizesOfScreen(page)

      // Assert
      // The 26 words, the tag on the selected tile and the three lines of the Now showing screen
      expect(sizes).toHaveLength(30)
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_WORD_PX)
    })

    test(`the page is no wider than a ${String(width)}px window, though the screen inside it is 960px wide`, async ({
      page,
    }) => {
      // protects=the wide screen scrolls inside its window and never widens the page; fails_when=the document scrolls sideways;
      // no_claim=the part of the page outside the screen
      // Arrange
      await openSpecimen(page, REMOTE)

      // Act
      const sizes = await page.evaluate(() => ({
        document:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        frame: document
          .querySelector('[data-tv-frame]')
          ?.getBoundingClientRect().width,
      }))

      // Assert
      expect(sizes).toEqual({ document: 0, frame: 960 })
    })

    test(`tapping Right on the remote to the end of the Continue watching row keeps the ringed tile in the window at ${String(width)}px`, async ({
      page,
    }) => {
      // protects=the screen follows the ring on every press of the remote; fails_when=the ring is off the window after a press;
      // no_claim=the ring's own look
      // Arrange
      await openSpecimen(page, REMOTE)
      await page.getByRole('button', { name: 'Down', exact: true }).tap()

      // Act
      // Six moves reach the last of the seven posters, and the seventh press is at the edge
      for (let press = 0; press < 7; press += 1) {
        await page.getByRole('button', { name: 'Right', exact: true }).tap()

        // Assert
        await expect.poll(async () => isRingInWindow(page)).toBe(true)
      }
      await expect(page.locator('[data-focus]')).toHaveText(
        'Focus: Old Lighthouse, Continue watching, 7 of 7',
      )
    })

    test('the Now showing screen is brought into the window, so that its words are seen', async ({
      page,
    }) => {
      // protects=the opened screen's words are in view on a phone; fails_when=the words stand in the middle of a frame that is scrolled away;
      // no_claim=the screen's own design
      // Arrange
      await openSpecimen(page, REMOTE)
      await page.getByRole('button', { name: 'Down', exact: true }).tap()
      // Press Right until the ring has crossed the whole row
      for (let press = 0; press < 6; press += 1) {
        await page.getByRole('button', { name: 'Right', exact: true }).tap()
      }

      // Act
      await page.getByRole('button', { name: 'OK', exact: true }).tap()

      // Assert
      await expect(page.getByText('Now showing', { exact: true })).toBeVisible()
      await expect
        .poll(async () =>
          page.evaluate(() => {
            const words = document
              .querySelector('[data-now-showing] p')
              ?.getBoundingClientRect()
            const scroller = document
              .querySelector('[data-tv-window]')
              ?.getBoundingClientRect()
            return (
              words !== undefined &&
              scroller !== undefined &&
              words.left >= scroller.left &&
              words.right <= scroller.right
            )
          }),
        )
        .toBe(true)
    })

    test('the screen opens panned to a ring that is deep in a row, with no scroll to watch', async ({
      page,
    }) => {
      // protects=a screen that starts open shows its ringed poster at once; fails_when=the window starts at the left edge with the ring off it;
      // no_claim=the still that the recording takes
      // Arrange
      await page.goto('/specimens/ten-foot-ui--remote?state=open')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      const ring = await readRing(page)

      // Assert
      expect(ring.id).toBe('tile-continue-5')
      expect(ring.tileLeft).toBeGreaterThanOrEqual(ring.windowLeft)
      expect(ring.tileRight).toBeLessThanOrEqual(ring.windowRight)
    })

    test('axe finds no violation in the remote at rest, with the safe margin drawn', async ({
      page,
    }) => {
      // protects=the screen at rest is understood by a reader of the page's tree; fails_when=axe reports a violation;
      // no_claim=what axe cannot judge, such as the sense of the words
      // Arrange
      await openSpecimen(page, REMOTE)
      await expect(page.locator('[data-safe-area]')).toBeVisible()

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })

    test('axe finds no violation in the remote with the ring moved along a row', async ({
      page,
    }) => {
      // protects=the screen after a pan is understood by a reader of the page's tree; fails_when=axe reports a violation;
      // no_claim=what axe cannot judge
      // Arrange
      await openSpecimen(page, REMOTE)
      await page.getByRole('button', { name: 'Down', exact: true }).tap()
      await page.getByRole('button', { name: 'Right', exact: true }).tap()
      await page.getByRole('button', { name: 'Right', exact: true }).tap()
      await expect(page.locator('[data-focus]')).toHaveText(
        'Focus: Salt Flats, Continue watching, 3 of 7',
      )

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })

    test('axe finds no violation in the remote with the Now showing screen over the TV', async ({
      page,
    }) => {
      // protects=the opened screen is understood by a reader of the page's tree; fails_when=axe reports a violation;
      // no_claim=what axe cannot judge
      // Arrange
      await openSpecimen(page, REMOTE)
      await page.getByRole('button', { name: 'OK', exact: true }).tap()
      await expect(page.getByText('Now showing', { exact: true })).toBeVisible()

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })

    test('a touch on the Safe margin button takes the dashed line off and puts it back, and axe finds no violation with it on', async ({
      page,
    }) => {
      // protects=the safe margin's switch works by touch and leaves a clean page; fails_when=the line stays or axe reports a violation;
      // no_claim=the margin's 5% is the share a TV cuts
      // Arrange
      await openSpecimen(page, REMOTE)
      const margin = page.getByRole('button', {
        name: 'Safe margin',
        exact: true,
      })
      await margin.tap()
      await expect(page.locator('[data-safe-area]')).toHaveCount(0)

      // Act
      await margin.tap()
      const results = await axeResultsOf(page)

      // Assert
      await expect(page.locator('[data-safe-area]')).toBeVisible()
      expect(results.violations).toEqual([])
    })
  })
}

test.describe(
  'the remote at a laptop or tablet width, with a mouse and a keyboard',
  { tag: '@desktop' },
  () => {
    // Each laptop and tablet width gets its own tests
    for (const width of DESKTOP_WIDTHS) {
      test.describe(`in a ${String(width)}px window`, () => {
        test.use({ viewport: { width, height: 900 } })

        test(`every word of the TV picture is 12px or more at ${String(width)}px`, async ({
          page,
        }) => {
          // protects=the words of the picture stay readable on a tablet and a laptop; fails_when=a word is drawn under 12px (1 of 26 at 1280px);
          // no_claim=the picture's words, only their size
          // Arrange
          await openSpecimen(page, REMOTE)

          // Act
          const sizes = await wordSizesOfScreen(page)

          // Assert
          expect(sizes).toHaveLength(26)
          expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_WORD_PX)
        })

        test(`the page is no wider than a ${String(width)}px window`, async ({
          page,
        }) => {
          // protects=the screen never widens the page; fails_when=the document scrolls sideways;
          // no_claim=the part of the page outside the screen
          // Arrange
          await openSpecimen(page, REMOTE)

          // Act
          const overflow = await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          )

          // Assert
          expect(overflow).toBe(0)
        })
      })
    }

    test.describe('in a 1280px window', () => {
      test.use({ viewport: { width: 1280, height: 900 } })

      test('the frame is as wide as its window and never scrolls, however far the ring goes', async ({
        page,
      }) => {
        // protects=a laptop's reader sees the whole screen with nothing to pan; fails_when=the window scrolls or the frame is not as wide as it;
        // no_claim=the screen's look
        // Arrange
        await openSpecimen(page, REMOTE)
        await page.getByRole('button', { name: 'Down', exact: true }).click()

        // Act
        for (let press = 0; press < 6; press += 1) {
          await page.getByRole('button', { name: 'Right', exact: true }).click()
        }
        const places = await page.evaluate(() => {
          const scroller = document.querySelector('[data-tv-window]')
          return {
            scrollLeft: scroller?.scrollLeft,
            clientWidth: scroller?.clientWidth,
            boxWidth: scroller?.getBoundingClientRect().width,
            frameWidth: document
              .querySelector('[data-tv-frame]')
              ?.getBoundingClientRect().width,
          }
        })

        // Assert
        // The window is 1024px with its border of 1px on each side, and the frame is as wide as what is inside it
        expect(places).toEqual({
          scrollLeft: 0,
          clientWidth: 1022,
          boxWidth: 1024,
          frameWidth: 1022,
        })
      })
    })

    test.describe('in a 768px window', () => {
      test.use({ viewport: { width: 768, height: 900 } })

      test('clicking the remote to the end of the row keeps the ringed tile in the window', async ({
        page,
      }) => {
        // protects=the screen follows the ring on every click of the remote; fails_when=the ring is off the window after a click;
        // no_claim=touch, which the phone tests hold
        // Arrange
        await openSpecimen(page, REMOTE)
        await page.getByRole('button', { name: 'Down', exact: true }).click()

        // Act
        for (let press = 0; press < 6; press += 1) {
          await page.getByRole('button', { name: 'Right', exact: true }).click()

          // Assert
          await expect.poll(async () => isRingInWindow(page)).toBe(true)
        }
      })

      test('a turn of the mouse wheel scrolls the window sideways, since it is wider than its window', async ({
        page,
      }) => {
        // protects=a mouse reader can look along the screen without the keys; fails_when=the window does not move under a horizontal wheel;
        // no_claim=the wheel of every device
        // Arrange
        await openSpecimen(page, REMOTE)
        const scroller = page.locator('[data-tv-window]')
        const box = await scroller.boundingBox()
        await page.mouse.move(
          (box?.x ?? 0) + (box?.width ?? 0) / 2,
          (box?.y ?? 0) + (box?.height ?? 0) / 2,
        )

        // Act
        await page.mouse.wheel(200, 0)

        // Assert
        await expect
          .poll(async () => scroller.evaluate((element) => element.scrollLeft))
          .toBeGreaterThan(0)
      })
    })

    test.describe('in a 390px phone window, by keyboard', () => {
      test.use({ viewport: { width: 390, height: 844 } })

      test('Tab reaches the screen, the arrows move the ring along a row and the window follows it', async ({
        page,
      }) => {
        // protects=a keyboard reader on a narrow window sees the ring after each arrow; fails_when=the ring is off the window;
        // no_claim=a screen reader's reading of the tiles
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openSpecimen(page, REMOTE)
        const screen = page.locator('[data-tv-window]')

        // Act
        await tabTo(page, screen)
        await page.keyboard.press('ArrowDown')
        // Press Right until the ring has crossed the whole row
        for (let press = 0; press < 6; press += 1) {
          await page.keyboard.press('ArrowRight')

          // Assert
          await expect.poll(async () => isRingInWindow(page)).toBe(true)
        }
        await expect(page.locator('[data-focus]')).toHaveText(
          'Focus: Old Lighthouse, Continue watching, 7 of 7',
        )
      })

      test('Enter opens the Now showing screen and Escape closes it, with the words in the window', async ({
        page,
      }) => {
        // protects=OK and Back work from the keyboard on a narrow window; fails_when=the screen does not open or close or its words are off the window;
        // no_claim=what the remote's own buttons do, which the phone tests hold
        // Arrange
        await openSpecimen(page, REMOTE)
        await tabTo(page, page.locator('[data-tv-window]'))
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('ArrowRight')

        // Act
        await page.keyboard.press('Enter')

        // Assert
        await expect(
          page.getByText('Now showing', { exact: true }),
        ).toBeVisible()
        // The window scrolls to the middle of the frame, smoothly, so the words are read once it has come to rest
        await expect
          .poll(async () =>
            page.evaluate(() => {
              const words = document
                .querySelector('[data-now-showing] p')
                ?.getBoundingClientRect()
              const scroller = document
                .querySelector('[data-tv-window]')
                ?.getBoundingClientRect()
              return words !== undefined && scroller !== undefined
                ? words.left >= scroller.left && words.right <= scroller.right
                : false
            }),
          )
          .toBe(true)
        await page.keyboard.press('Escape')
        await expect(page.locator('[data-now-showing]')).toHaveCount(0)
        await expect(page.locator('[data-outcome]')).toHaveText('Back')
      })

      test('the screen that holds the focus lies inside the viewport and draws a ring that the page did not have', async ({
        page,
      }) => {
        // protects=the Tab stop of the screen is whole in the window and shows the focus; fails_when=the stop is 960px wide (outside a 390px viewport) or draws nothing;
        // no_claim=the other stops of the page, which the site's Tab-walk holds for every specimen
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openSpecimen(page, REMOTE)
        const screen = page.locator('[data-tv-window]')
        await tabTo(page, screen)
        await page.evaluate(
          async () =>
            new Promise((resolve) => {
              requestAnimationFrame(() => {
                requestAnimationFrame(resolve)
              })
            }),
        )

        // Act
        const focused = await page.screenshot({ animations: 'disabled' })
        const box = await screen.evaluate((element) => {
          const { left, top, right, bottom } = element.getBoundingClientRect()
          return {
            left,
            top,
            right,
            bottom,
            viewportWidth: innerWidth,
            viewportHeight: innerHeight,
          }
        })
        await screen.evaluate((element) => {
          // Only an HTML element has a blur() to take the focus off
          if (element instanceof HTMLElement) {
            element.blur()
          }
        })
        const blurred = await page.screenshot({ animations: 'disabled' })

        // Assert
        expect(box.left).toBeGreaterThanOrEqual(-1)
        expect(box.top).toBeGreaterThanOrEqual(-1)
        expect(box.right).toBeLessThanOrEqual(box.viewportWidth + 1)
        expect(box.bottom).toBeLessThanOrEqual(box.viewportHeight + 1)
        expect(focused.equals(blurred)).toBe(false)
      })
    })
  },
)

test.describe('the remote in a 390px phone window, by swipe', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: proving that a finger swipe triggers native sideways container scrolling requires Chromium's DevTools touch input
  test(
    'a swipe on the screen scrolls it sideways with the finger',
    { tag: '@chromium' },
    async ({ page }) => {
      // protects=a touch reader can look along the screen by hand, as the note under it says; fails_when=the window does not move under a swipe;
      // no_claim=a swipe in Safari, which this test cannot drive (Chromium's DevTools protocol does the swipe, as touches:
      // its synthesized scroll gesture scrolled nothing on the CI runner's Linux, `swipe.ts`)
      // Arrange
      await openSpecimen(page, REMOTE)
      const scroller = page.locator('[data-tv-window]')
      const box = await scroller.boundingBox()

      // Act
      await swipe(
        page,
        {
          x: Math.round((box?.x ?? 0) + (box?.width ?? 0) / 2),
          y: Math.round((box?.y ?? 0) + (box?.height ?? 0) / 2),
        },
        { x: -240, y: 0 },
      )

      // Assert
      await expect
        .poll(async () => scroller.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(100)
    },
  )
})

test.describe('the touched screen in a 390px phone window, by touch', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a tap on Play shows the strip, and a tap on Close puts it away and gives the focus back to Play', async ({
    page,
  }) => {
    // protects=a finger can open and close the screen, and the focus comes back to what opened it; fails_when=the strip stays, or the focus falls to the page;
    // no_claim=a screen reader's announcement
    // Arrange
    await openSpecimen(page, TOUCHED)
    const strip = page.locator('[data-now-title]')

    // Act
    await page.getByRole('button', { name: 'Play', exact: true }).tap()
    await expect(strip).toHaveText('Now showing: Play')
    await page.getByRole('button', { name: 'Close', exact: true }).tap()

    // Assert
    await expect(strip).toHaveText('Nothing is showing')
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toBeFocused()
  })

  test('axe finds no violation in the touched screen with nothing showing', async ({
    page,
  }) => {
    // protects=the touched screen at rest is understood by a reader of the page's tree, with Close aria-disabled; fails_when=axe reports a violation;
    // no_claim=what axe cannot judge
    // Arrange
    await openSpecimen(page, TOUCHED)
    await expect(
      page.getByRole('button', { name: 'Close', exact: true }),
    ).toHaveAttribute('aria-disabled', 'true')

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('axe finds no violation in the touched screen with a poster showing', async ({
    page,
  }) => {
    // protects=the screen with the strip and a selected poster is understood by a reader of the page's tree; fails_when=axe reports a violation;
    // no_claim=what axe cannot judge
    // Arrange
    await openSpecimen(page, TOUCHED)
    await page.getByRole('button', { name: 'Night Ferry' }).tap()
    await expect(page.locator('[data-now-title]')).toHaveText(
      'Now showing: Night Ferry',
    )

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
})

test.describe('the touched screen, by keyboard', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('Close, pressed by Enter after Play, hands the focus back to Play', async ({
    page,
  }) => {
    // protects=a keyboard reader who closes the screen keeps their place; fails_when=the focus falls to the page body (the review's BODY);
    // no_claim=the order of the other stops of the page
    // Arrange
    await openSpecimen(page, TOUCHED)
    const play = page.getByRole('button', { name: 'Play', exact: true })
    const close = page.getByRole('button', { name: 'Close', exact: true })
    await tabTo(page, play)
    await page.keyboard.press('Enter')
    await expect(page.locator('[data-now-title]')).toHaveText(
      'Now showing: Play',
    )
    await tabTo(page, close)

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.locator('[data-now-title]')).toHaveText(
      'Nothing is showing',
    )
    await expect(play).toBeFocused()
  })

  test('Close, pressed by Enter after a poster, hands the focus back to that poster', async ({
    page,
  }) => {
    // protects=the focus returns to the poster that was opened; fails_when=the focus falls to the page body;
    // no_claim=the poster's own look
    // Arrange
    await openSpecimen(page, TOUCHED)
    const poster = page.locator('button[data-tile="continue-1"]')
    const close = page.getByRole('button', { name: 'Close', exact: true })
    await tabTo(page, poster)
    await page.keyboard.press('Enter')
    await expect(page.locator('[data-now-title]')).toHaveText(
      'Now showing: Night Ferry',
    )
    await tabTo(page, close)

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(poster).toBeFocused()
  })

  test('Close, pressed by Enter after a tab of the bar, hands the focus back to that tab', async ({
    page,
  }) => {
    // protects=the focus returns to the tab that was opened; fails_when=the focus falls to the page body;
    // no_claim=the tab bar's look
    // Arrange
    await openSpecimen(page, TOUCHED)
    const tab = page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('button', {
        name: 'Library',
      })
    const close = page.getByRole('button', { name: 'Close', exact: true })
    await tabTo(page, tab)
    await page.keyboard.press('Enter')
    await expect(page.locator('[data-now-title]')).toHaveText(
      'Now showing: Library',
    )
    await tabTo(page, close, 'back')

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(tab).toBeFocused()
  })

  test('with nothing showing Close is aria-disabled, stays on the Tab path, and Enter on it changes nothing', async ({
    page,
  }) => {
    // protects=a keyboard reader can reach Close and learn it has nothing to do; fails_when=Close leaves the Tab path (a disabled button) or does something;
    // no_claim=the words a screen reader says for it
    // Arrange
    await openSpecimen(page, TOUCHED)
    const close = page.getByRole('button', { name: 'Close', exact: true })
    const message = page.locator('[data-message]')
    const messageBefore = await message.textContent()

    // Act
    await tabTo(page, close)
    await page.keyboard.press('Enter')

    // Assert
    await expect(close).toHaveAttribute('aria-disabled', 'true')
    await expect(close).toBeFocused()
    await expect(page.locator('[data-now-title]')).toHaveText(
      'Nothing is showing',
    )
    await expect(message).toHaveText(messageBefore ?? '')
  })
})

test.describe('the touched screen, by mouse', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test(
    'a click on Close hands the focus back to Play without drawing a ring on it',
    { tag: '@desktop' },
    async ({ page }) => {
      // protects=a mouse reader who closes the screen keeps their place and sees no keyboard ring; fails_when=the focus falls to the body or a ring is drawn after a mouse press;
      // no_claim=the ring the keyboard draws, which the keyboard tests hold
      // Arrange
      await openSpecimen(page, TOUCHED)
      const play = page.getByRole('button', { name: 'Play', exact: true })
      await play.click()
      await expect(page.locator('[data-now-title]')).toHaveText(
        'Now showing: Play',
      )

      // Act
      await page.getByRole('button', { name: 'Close', exact: true }).click()

      // Assert
      await expect(page.locator('[data-now-title]')).toHaveText(
        'Nothing is showing',
      )
      await expect(play).toBeFocused()
      expect(
        await play.evaluate((element) => element.matches(':focus-visible')),
      ).toBe(false)
    },
  )

  test(
    'a mouse over Play and over My list changes the colour of each, and a press changes it again',
    { tag: '@desktop' },
    async ({ page }) => {
      // protects=Play and My list answer a mouse with a shade at rest, on hover and on press; fails_when=two of the three colours are the same (the review's unchanged white);
      // no_claim=the look under a finger, which has no hover
      // Arrange
      await openSpecimen(page, TOUCHED)

      // Act
      const shades = {
        Play: await shadesOf(page, 'Play'),
        'My list': await shadesOf(page, 'My list'),
      }

      // Assert
      for (const [name, { rest, hover, press }] of Object.entries(shades)) {
        expect(hover, `${name} hover against rest`).not.toBe(rest)
        expect(press, `${name} press against rest`).not.toBe(rest)
        expect(press, `${name} press against hover`).not.toBe(hover)
      }
    },
  )

  test(
    'for a reader who asks for less motion a press still shades Play and gives nothing',
    { tag: '@desktop' },
    async ({ page }) => {
      // protects=the press is a shade, not a movement, under reduced motion; fails_when=the press shows no shade or the button still shrinks;
      // no_claim=the 0.96 give under no preference, which the next test holds
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, TOUCHED)
      const play = page.getByRole('button', { name: 'Play', exact: true })
      const box = await play.boundingBox()
      await page.mouse.move(0, 0)
      const rest = await backgroundOf(play)
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      )
      const hover = await backgroundOf(play)

      // Act
      await page.mouse.down()
      const press = await backgroundOf(play)
      const scale = await play.evaluate(
        (element) => getComputedStyle(element).scale,
      )
      await page.mouse.up()

      // Assert
      expect(press).not.toBe(rest)
      expect(press).not.toBe(hover)
      expect(scale).toBe('none')
    },
  )

  test(
    'for a reader who allows motion a press gives Play the 0.96 of the site, and a release gives it back',
    { tag: '@desktop' },
    async ({ page }) => {
      // protects=the give of a press is the site's 0.96 and eases back; fails_when=the give is 0.95 or the button stays small after the release;
      // no_claim=the speed of the ease
      // Arrange
      await openSpecimen(page, TOUCHED)
      const play = page.getByRole('button', { name: 'Play', exact: true })
      const box = await play.boundingBox()
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      )

      // Act
      await page.mouse.down()
      await waitForMotionEnd(page)
      const pressed = await play.evaluate(
        (element) => getComputedStyle(element).scale,
      )
      await page.mouse.up()
      await waitForMotionEnd(page)
      const released = await play.evaluate(
        (element) => getComputedStyle(element).scale,
      )

      // Assert
      expect(pressed).toBe('0.96')
      expect(released).toBe('none')
    },
  )

  test(
    'axe finds no violation in the touched screen with the mouse on Play',
    { tag: '@desktop' },
    async ({ page }) => {
      // protects=the hover shade of Play keeps its words readable; fails_when=axe reports a violation (a contrast that the shade broke);
      // no_claim=the press shade, which a still page cannot hold
      // Arrange
      await openSpecimen(page, TOUCHED)
      const box = await page
        .getByRole('button', { name: 'Play', exact: true })
        .boundingBox()
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      )

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    },
  )
})
