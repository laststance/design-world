import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { recordedVariants } from './recorded-variants.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

/**
 * Holds what the four visual reviews of #186 measured on the specimens of batch 8 (J3 to J9 of their record): each test
 * takes the measure the review took and wants it to come out right. A page of the specimens that holds the same promise
 * for its own sake has its test in its own spec.
 */

/**
 * Opens a specimen page and waits until its island has run and its faces are in.
 *
 * @param page - The page.
 * @param address - The specimen's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/** A box on the page, as Playwright measures it. */
interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Tells whether two boxes share any part of the page.
 *
 * @param first - One box.
 * @param second - The other box.
 * @returns Whether they overlap.
 */
function areAtOnce(first: Box, second: Box): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  )
}

/**
 * Tells whether a box lies wholly inside another.
 *
 * @param inner - The box that should be inside.
 * @param outer - The box that holds it.
 * @returns Whether every edge of the inner box is within the outer one.
 */
function isInside(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/**
 * Lists the words and the figures of the page that an open `role="menu"` lies over: an element with words of its own, a
 * drawing or a picture whose middle shows the menu. A menu that says `data-covers-by-design` is left out.
 *
 * @param page - The page with the specimen open.
 * @returns One line for each element covered, none for a page whose menu covers no word and no figure.
 */
async function wordsUnderMenus(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const menus = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menu"]'),
    ).filter(
      (menu) =>
        menu.getBoundingClientRect().width > 0 &&
        !menu.hasAttribute('data-covers-by-design'),
    )
    // What a reader reads or looks at: an element with words of its own, a drawing or a picture
    const shown = Array.from(
      document.querySelectorAll<HTMLElement>('body *'),
    ).filter((element) => {
      const box = element.getBoundingClientRect()
      const hasWords = Array.from(element.childNodes).some(
        (node) =>
          node.nodeType === Node.TEXT_NODE &&
          (node.textContent ?? '').trim() !== '',
      )
      return (
        box.width > 0 &&
        box.height > 0 &&
        (hasWords || ['svg', 'canvas', 'img'].includes(element.localName))
      )
    })
    return menus.flatMap((menu) =>
      shown
        .filter((element) => !menu.contains(element) && !element.contains(menu))
        .filter((element) => {
          const box = element.getBoundingClientRect()
          const top = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          )
          // An element whose middle shows the menu, or what is in it, is covered by it
          return top !== null && menu.contains(top)
        })
        .map(
          (element) =>
            `${element.localName}: ${(element.textContent ?? '').trim().slice(0, 24)}`,
        ),
    )
  })
}

// J3 and its class: a menu that lies open over other controls on arrival
test.describe('a menu on arrival', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('the app shortcut home screen arrives with no menu open and every icon name under the finger that reads it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/app-shortcut--home-screen')

    // Act
    const arrival = await page.evaluate(() => {
      const names = [
        'Sorrelnib',
        'Curlewbox',
        'Pocketbook',
        'Beacon',
        'Orchard',
        'Sprout',
      ]
      const buttons = Array.from(document.querySelectorAll('button'))
      return {
        menus: document.querySelectorAll('[role="menu"]').length,
        // Whether the element at the middle of each icon is that icon's own button
        reachable: names.map((name) => {
          const button = buttons.find((candidate) =>
            candidate.textContent.includes(name),
          )
          const box = button?.getBoundingClientRect()
          return box === undefined
            ? false
            : (button?.contains(
                document.elementFromPoint(
                  box.left + box.width / 2,
                  box.top + box.height / 2,
                ),
              ) ?? false)
        }),
      }
    })

    // Assert
    expect(arrival.menus).toBe(0)
    expect(arrival.reachable).toEqual([true, true, true, true, true, true])
  })

  // One test for each variant that arrives open, so that a menu laid over its own page is found in whichever it is
  for (const variant of recordedVariants().filter(
    ({ stillState }) => stillState === 'open',
  )) {
    test(`${variant.id} arrives with no open menu over a control that is not the menu's own`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/${variant.id}`)

      // Act
      const covered = await page.evaluate(() => {
        const menus = Array.from(
          document.querySelectorAll<HTMLElement>('[role="menu"]'),
        ).filter((menu) => menu.getBoundingClientRect().width > 0)
        const controls = Array.from(
          document.querySelectorAll<HTMLElement>(
            'button, a[href], input, select, textarea, [role="button"]',
          ),
        )
        return menus.flatMap((menu) =>
          controls
            .filter((control) => !menu.contains(control))
            .filter((control) => {
              const box = control.getBoundingClientRect()
              const top = document.elementFromPoint(
                box.left + box.width / 2,
                box.top + box.height / 2,
              )
              // A control whose middle shows the menu, or what is in it, is covered by it
              return box.width > 0 && top !== null && menu.contains(top)
            })
            .map(
              (control) =>
                control.getAttribute('aria-label') ??
                control.textContent.trim(),
            ),
        )
      })

      // Assert
      expect(covered).toEqual([])
    })

    // The scan of production, finding `v1-scan-P01-2`: the donut chart's palette menu lay over the whole ring and the
    // legend, and no control, so the control test above passed
    test(`${variant.id} arrives with no open menu over the words or the figures of the page, unless the menu says it covers them by design`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, `/specimens/${variant.id}`)

      // Act
      const covered = await wordsUnderMenus(page)

      // Assert
      expect(covered).toEqual([])
    })
  }

  // The proof of the measure above: the donut chart asked to start open lies over the ring and the legend
  test("the words and the figures that the donut chart's open palette menu lies over are found, so that the measure above sees a menu over a chart", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(
      page,
      '/specimens/donut-chart--palette-menu-with-ramps?state=open',
    )

    // Act
    const covered = await wordsUnderMenus(page)

    // Assert
    expect(covered.length).toBeGreaterThan(3)
  })
})

// J4: the hint of the on-screen keyboard and its Hide keyboard key, in the 342 px stage of a phone
test.describe('in the stage of a phone, 342 px wide', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 342, height: 844 },
  })

  test('the hint of the keyboard and its Hide keyboard key never overlap, whichever field raised it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/virtual-keyboard--contact-card')
    const names = [
      'Note',
      'Email',
      'Website',
      'Phone',
      'PIN code',
      'Search notes',
    ]
    const overlaps: boolean[] = []

    // Act
    // Each field in turn raises the keyboard it asks for, and the bar above the keys is measured
    for (const name of names) {
      await page.getByLabel(name, { exact: true }).click()
      const zone = page.locator('section[aria-label="On-screen keyboard"]')
      const chip = await zone.locator('code').boundingBox()
      const key = await zone
        .getByRole('button', { name: 'Hide keyboard' })
        .boundingBox()
      const card = await zone.boundingBox()
      overlaps.push(
        chip === null ||
          key === null ||
          card === null ||
          areAtOnce(chip, key) ||
          !isInside(chip, card) ||
          !isInside(key, card),
      )
    }

    // Assert
    expect(overlaps).toEqual([false, false, false, false, false, false])
  })

  test('every task name of the tree grid stands on one line, so that no name breaks word by word', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/tree-grid--project-tasks')

    // Act
    // Opening every closed parent shows all twelve tasks, the deepest ones with the most indent
    const closedChevron = page.locator(
      '[role="row"][aria-expanded="false"] button',
    )
    // Each press opens one parent and may show another closed one under it
    while ((await closedChevron.count()) > 0) {
      await closedChevron.first().click()
    }
    const lines = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="rowheader"]')).map(
        (cell) => {
          const name = Array.from(cell.querySelectorAll('span')).find(
            (span) =>
              span.children.length === 0 &&
              span.textContent.length > 3 &&
              span.textContent !== 'Archived',
          )
          const range = document.createRange()
          // A row with no name leaves the range empty
          if (name !== undefined) {
            range.selectNodeContents(name)
          }
          // The lines a name takes are the distinct tops of its boxes
          return new Set(
            Array.from(range.getClientRects()).map((box) =>
              Math.round(box.top),
            ),
          ).size
        },
      ),
    )

    // Assert
    expect(lines.length).toBeGreaterThanOrEqual(8)
    expect(lines.every((count) => count === 1)).toBe(true)
  })
})

// J6, calendar: the month's name stays on one line between the arrows and Today, in every month
for (const width of [342, 390, 768, 1280]) {
  test(`the month of the calendar is one line high at ${String(width)} px, whichever month it names`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, '/specimens/calendar--booking-month')
    const heights: number[] = []

    // Act
    // A whole year, so that the widest name ("September 2027") and the narrowest are both measured
    for (let month = 0; month < 12; month += 1) {
      heights.push(
        await page
          .getByRole('heading', { level: 2 })
          .first()
          .evaluate((heading) =>
            Math.round(heading.getBoundingClientRect().height),
          ),
      )
      await page.getByRole('button', { name: /^Next month/u }).click()
    }

    // Assert
    expect(heights).toEqual(Array.from({ length: 12 }, () => 24))
  })
}

// J7: the blame view's file fades at each edge that holds more of it
test.describe('the file of the blame view', () => {
  /**
   * Reads how far each fade of the file's region shows, at a place of its scroll.
   *
   * @param page - The page.
   * @param place - Where to scroll sideways: a number of pixels, or `end`.
   * @returns The opacity of the left and of the right fade.
   */
  async function fadesAt(
    page: Page,
    place: number | 'end',
  ): Promise<{ readonly left: string; readonly right: string }> {
    return page.locator('#bv-region').evaluate(async (region, target) => {
      region.scrollLeft = target === 'end' ? region.scrollWidth : target
      // The scroll has been taken in and the animation driven by it has run a frame
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve)
        })
      })
      const left = region.querySelector('.edge-l')
      const right = region.querySelector('.edge-r')
      return {
        left: left === null ? '' : getComputedStyle(left).opacity,
        right: right === null ? '' : getComputedStyle(right).opacity,
      }
    }, place)
  }

  test('the right edge fades while the file starts and the left edge does not, so that the cut code says there is more', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, '/specimens/blame-view--file')

    // Act
    const atStart = await fadesAt(page, 0)

    // Assert
    expect(atStart).toEqual({ left: '0', right: '1' })
  })

  test('the fades follow the scroll for a reader who allows motion: both show in the middle, the right one is gone at the end', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, '/specimens/blame-view--file')
    const followsScroll = await page.evaluate(() =>
      CSS.supports('animation-timeline', 'scroll()'),
    )

    // Act
    const inTheMiddle = await fadesAt(page, 200)
    const atTheEnd = await fadesAt(page, 'end')

    // Assert
    // A browser that cannot drive an animation by a scroll keeps the fades as they begin
    expect(inTheMiddle).toEqual(
      followsScroll ? { left: '1', right: '1' } : { left: '0', right: '1' },
    )
    expect(atTheEnd).toEqual(
      followsScroll ? { left: '1', right: '0' } : { left: '0', right: '1' },
    )
  })

  test.describe('for a reader who asks for less motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the fades stay as they begin while the file scrolls', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await openSpecimen(page, '/specimens/blame-view--file')

      // Act
      const inTheMiddle = await fadesAt(page, 200)
      const atTheEnd = await fadesAt(page, 'end')

      // Assert
      expect(inTheMiddle).toEqual({ left: '0', right: '1' })
      expect(atTheEnd).toEqual({ left: '0', right: '1' })
    })
  })

  test('the region keeps its own focus ring whole beside the fades, with no scroll bar under a fade', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, '/specimens/blame-view--file')

    // Act
    await page.locator('#bv-region').focus()
    const look = await page.locator('#bv-region').evaluate((region) => ({
      outline: getComputedStyle(region).outlineStyle,
      mask: getComputedStyle(region).maskImage,
      // The fades are inside the region's own window: neither is wider than the window's own edge
      edgesAreInside: Array.from(region.querySelectorAll('.edge')).every(
        (edge) => {
          const box = edge.getBoundingClientRect()
          const window = region.getBoundingClientRect()
          return box.left >= window.left && box.right <= window.right
        },
      ),
    }))

    // Assert
    expect(look).toEqual({
      outline: 'solid',
      mask: 'none',
      edgesAreInside: true,
    })
  })
})

// J8: the navigation rail's window opens and closes as a transition, and the rail itself is never squeezed
test.describe('the navigation rail', () => {
  /**
   * Presses Menu and reads the widths of the rail's window and of the rail every frame for the time asked.
   *
   * @param page - The page.
   * @param milliseconds - How long to read.
   * @returns Each frame's width of the window and of the rail, in whole pixels.
   */
  async function framesAfterMenu(
    page: Page,
    milliseconds: number,
  ): Promise<{ readonly window: number; readonly rail: number }[]> {
    return page.evaluate(
      async (duration) =>
        new Promise((resolve) => {
          const rail = document.querySelector('nav[aria-label="Main"]')
          const window = rail?.parentElement
          const menu = document.querySelector('button[aria-label="Menu"]')
          const frames: { window: number; rail: number }[] = []
          const start = performance.now()
          const read = (): void => {
            frames.push({
              window: Math.round(window?.getBoundingClientRect().width ?? 0),
              rail: Math.round(rail?.getBoundingClientRect().width ?? 0),
            })
            // Frames are read until the time asked has passed
            if (performance.now() - start < duration) {
              requestAnimationFrame(read)
            } else {
              resolve(frames)
            }
          }
          // The press comes first, so that the first frame is the one it starts
          if (menu instanceof HTMLElement) {
            menu.click()
          }
          requestAnimationFrame(read)
        }),
      milliseconds,
    )
  }

  /**
   * Presses Menu and films the transition it starts: the width of the rail's window and of the rail in each picture, one
   * for each 40 ms of the transition's own length, so that a machine that draws few frames (the iPhone's WebKit on the
   * runner drew none between the two forms while closing) cannot lose a width the transition passes through. The rail
   * is read by its layout width and by the width it is drawn at, which a `scale` squeezes and the layout width does not tell.
   *
   * @param page - The page.
   * @returns Each picture's width of the window, and of the rail laid out and drawn, in whole pixels, from the first picture of the transition to the one after it ended.
   */
  async function filmAfterMenu(page: Page): Promise<
    {
      readonly window: number
      readonly rail: number
      readonly railDrawn: number
    }[]
  > {
    const pictures = await filmOfTransitionsWhile(
      page,
      'nav[aria-label="Main"], :has(> nav[aria-label="Main"])',
      async () => {
        await page
          .locator('button[aria-label="Menu"]')
          .evaluate((menu: HTMLElement) => {
            menu.click()
          })
      },
    )
    // The first picture is the page before the press, in the form it was in
    return pictures.slice(1).map(([window, rail]) => ({
      window: window?.widthPx ?? 0,
      rail: rail?.widthPx ?? 0,
      railDrawn: rail?.drawnWidthPx ?? 0,
    }))
  }

  // A phone, where the open rail lies over the pane, and a laptop, where it pushes the pane
  for (const width of [390, 1280]) {
    test(`opens and closes through more than one width of its window at ${String(width)} px, with the rail itself whole in every frame`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, '/specimens/navigation-rail--workspace')

      // Act
      const opening = await filmAfterMenu(page)
      const closing = await filmAfterMenu(page)
      const between = (frames: { window: number }[]): number[] =>
        frames
          .map((frame) => frame.window)
          .filter((value) => value > 80 && value < 224)

      // Assert
      // The window passes through widths between the two forms, one way and the other
      expect(between(opening).length).toBeGreaterThanOrEqual(1)
      expect(between(closing).length).toBeGreaterThanOrEqual(1)
      expect(opening.at(-1)).toEqual({ window: 224, rail: 224, railDrawn: 224 })
      expect(closing.at(-1)).toEqual({ window: 80, rail: 80, railDrawn: 80 })
      // The rail is as wide as its form in every frame, laid out and drawn: nothing is squeezed on the way
      expect(new Set(opening.map((frame) => frame.rail))).toEqual(
        new Set([224]),
      )
      expect(new Set(opening.map((frame) => frame.railDrawn))).toEqual(
        new Set([224]),
      )
      expect(new Set(closing.map((frame) => frame.rail))).toEqual(new Set([80]))
      expect(new Set(closing.map((frame) => frame.railDrawn))).toEqual(
        new Set([80]),
      )
    })
  }

  test.describe('for a reader who asks for less motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('opens and closes in one step, with no width between the two forms', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSpecimen(page, '/specimens/navigation-rail--workspace')

      // Act
      const opening = await framesAfterMenu(page, 400)
      const closing = await framesAfterMenu(page, 400)
      const widths = new Set(
        [...opening, ...closing].map((frame) => frame.window),
      )

      // Assert
      expect(widths).toEqual(new Set([80, 224]))
    })
  })

  test('turns round from where it is when Menu is pressed again in the middle of a move', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, '/specimens/navigation-rail--workspace')

    // Act
    const reading = await page.evaluate(
      async () =>
        new Promise<{
          before: number
          from: number
          to: number
          settled: number
        }>((resolve) => {
          const window = document.querySelector(
            'nav[aria-label="Main"]',
          )?.parentElement
          const menu = document.querySelector('button[aria-label="Menu"]')
          const read = (): number =>
            Math.round(window?.getBoundingClientRect().width ?? 0)
          // The page has no Menu button or no rail window
          if (
            !(menu instanceof HTMLElement) ||
            !(window instanceof HTMLElement)
          ) {
            resolve({ before: 0, from: 0, to: 0, settled: 0 })
            return
          }
          menu.click()
          const pressedAt = performance.now()
          // The second press comes once the rail is at least half of the way out (152 of the 80 to 224px), which the move's
          // own width says: a count of milliseconds fell before the move had begun on a phone's engine that is slow to start it
          const pressAgain = (): void => {
            const before = read()
            const isHalfWayOut = before >= 152 && before < 224
            // Not yet half of the way: the next frame asks again, for a second at most
            if (!isHalfWayOut && performance.now() - pressedAt < 1000) {
              requestAnimationFrame(pressAgain)
              return
            }
            // The class of the narrow form starts the turned move, and the move's own timeline says where it goes on
            // from: the first keyframe of the width's transition. A snap has no transition, and a move that jumps to
            // either form first starts there
            const observer = new MutationObserver(() => {
              // Other class changes pass until React gives the window the class of the narrow form
              if (!window.classList.contains('w-20')) {
                return
              }
              observer.disconnect()
              const turn = window
                .getAnimations()
                .find(
                  (animation): animation is CSSTransition =>
                    animation instanceof CSSTransition &&
                    animation.transitionProperty === 'width',
                )
              const keyframes =
                turn?.effect instanceof KeyframeEffect
                  ? turn.effect.getKeyframes()
                  : []
              const widthAt = (index: number): number => {
                const width = keyframes.at(index)?.width
                return typeof width === 'string'
                  ? Math.round(parseFloat(width))
                  : -1
              }
              // The turned move is over when every transition of the page has ended, whatever the clock says
              void Promise.allSettled(
                document
                  .getAnimations()
                  .map(async (animation) => animation.finished),
              ).then(() => {
                resolve({
                  before,
                  from: widthAt(0),
                  to: widthAt(-1),
                  settled: read(),
                })
              })
            })
            observer.observe(window, {
              attributes: true,
              attributeFilter: ['class'],
            })
            menu.click()
          }
          requestAnimationFrame(pressAgain)
        }),
    )

    // Assert
    const { before, from, to, settled } = reading
    // It was at least half of the way out, and the press turned the width's own transition round from where the rail
    // stood (its first keyframe) to the narrow form, without a jump to either form, and it ended collapsed
    expect(before).toBeGreaterThanOrEqual(152)
    expect(before).toBeLessThan(224)
    expect(Math.abs(from - before)).toBeLessThanOrEqual(24)
    expect(to).toBe(80)
    expect(settled).toBe(80)
  })
})

// J9: the copy button's glyph swap, from the method of the contextual icon
test.describe('the glyph of the copy button', () => {
  /**
   * Presses the invite-link copy button and reads its incoming glyph in the first frame.
   *
   * @param page - The page.
   * @returns The glyph's first scale and opacity, and the duration of its transition.
   */
  async function glyphOnArrival(page: Page): Promise<{
    readonly scale: number
    readonly opacity: number
    readonly duration: string
  }> {
    const style = await page
      .getByRole('button', { name: /Copy invite link/u })
      .evaluate(async (button) => {
        // The press comes first, so that the next frame is the glyph's first
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        await new Promise((resolve) => {
          requestAnimationFrame(resolve)
        })
        // The glyph of the busy ring is the one that arrives at the press, in a cell of its own beside the three that are away
        const computed = getComputedStyle(
          button.querySelector('[data-glyph="copying"]') ?? button,
        )
        return {
          scale: computed.scale,
          opacity: computed.opacity,
          duration: computed.transitionDuration,
        }
      })
    return {
      // A glyph at rest has no scale of its own
      scale: style.scale === 'none' ? 1 : Number.parseFloat(style.scale),
      opacity: Number.parseFloat(style.opacity),
      duration: style.duration,
    }
  }

  /**
   * Presses the invite-link copy button and reads where the incoming glyph's transitions start and how long they take,
   * from the transitions' own timeline. A computed style in the first frame is the same thing in Chromium, but Firefox
   * has not sampled a `scale` transition that began in that frame and reads it as `none`, so the frame is no measure.
   *
   * @param page - The page.
   * @returns The scale and the opacity the glyph starts from, and the length of the transitions in milliseconds.
   */
  async function glyphTransitionOnArrival(page: Page): Promise<{
    readonly scale: number
    readonly opacity: number
    readonly durationsMs: readonly number[]
  }> {
    return page
      .getByRole('button', { name: /Copy invite link/u })
      .evaluate(async (button) => {
        // The press comes first, so that the next frame is the glyph's first
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        await new Promise((resolve) => {
          requestAnimationFrame(resolve)
        })
        // The glyph of the busy ring arrives at the press, in a cell of its own beside the three that are away
        const transitions = (
          button.querySelector('[data-glyph="copying"]') ?? button
        )
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
        // The first keyframe of a transition is the value it starts from
        const startOf = (property: string): number => {
          const transition = transitions.find(
            (candidate) => candidate.transitionProperty === property,
          )
          const keyframe =
            transition?.effect instanceof KeyframeEffect
              ? transition.effect.getKeyframes()[0]
              : undefined
          return Number.parseFloat(String(keyframe?.[property] ?? 'NaN'))
        }
        return {
          scale: startOf('scale'),
          opacity: startOf('opacity'),
          durationsMs: transitions.map((transition) =>
            Number(transition.effect?.getTiming().duration),
          ),
        }
      })
  }

  test('arrives from a quarter of its size and no opacity over 300 ms, as the method of the contextual icon says', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/copy-button--code-and-links')

    // Act
    const arrival = await glyphTransitionOnArrival(page)

    // Assert
    expect(arrival.scale).toBeLessThanOrEqual(0.3)
    expect(arrival.opacity).toBeLessThanOrEqual(0.1)
    // The scale, the opacity and the blur: three transitions of 300 ms
    expect(arrival.durationsMs).toEqual([300, 300, 300])
  })

  test.describe('for a reader who asks for less motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('arrives whole in the first frame', async ({ page }) => {
      // Arrange
      await openSpecimen(page, '/specimens/copy-button--code-and-links')

      // Act
      const arrival = await glyphOnArrival(page)

      // Assert
      expect(arrival).toEqual({ scale: 1, opacity: 1, duration: '0s' })
    })
  })
})
