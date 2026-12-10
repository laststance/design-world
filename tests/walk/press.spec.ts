import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The controls a press is looked for at, wherever they are on the page. */
const CONTROLS = [
  '.stage-tab',
  '.stage-tabs-step',
  '.stage-tool',
  '.entry-top :is(a, button)',
  '.link-rows li',
  '[data-blume-header] :is(a, button)',
  // "You are here" slides to its row as a picture; a press on it would only open the page the reader is on
  '[data-blume-nav-tree] a:not([aria-current])',
  // A group of the page tree opens and closes by a press on its summary, which is no link
  '[data-blume-nav-tree] summary',
]

/**
 * How long the controls are looked at once the browser has its picture of a switch or a change of page: longer than
 * anything moves.
 */
const WATCH_MS = 900

/**
 * Looks, in every frame from a moment on, at what lies under the middle of each control the window shows, and keeps
 * the controls a press would not have reached: one that something else lies over, and one the window showed when the
 * watch began that has lost its box since (gone from the page, hidden, or of no size) with no control of the same
 * words drawn in its stead, which no press can reach at all.
 *
 * A control that a panel which scrolls has scrolled past its own edge is not shown: the page tree of a site with many
 * entries scrolls, and a row it has scrolled above its top edge lies under the top bar, where no press reaches it. Nor is
 * a row that has scrolled under the name of its group or area, which the tree keeps stuck at its top, nor one that has
 * gone under that name, no longer drawn and taking no press (`components/page-tree.css`).
 *
 * A look made while the browser takes its picture for a view transition does not count: from the moment a transition
 * is asked for until it is ready to move, the browser holds the rendering and gives every press to the root of the
 * document, whatever the page holds. How long that takes is the machine's doing (a runner with a slow processor needs
 * many frames for it), so the watch asks the transition itself, and goes on for {@link WATCH_MS} after its last
 * picture: a watch that began before the picture was taken still sees everything that moves.
 *
 * @param page - The page.
 * @param from - The event of the document the watch starts at, or nothing to start it at once.
 * @returns What gives, once the watch is over, how many looks at a control the window showed counted and the controls
 * that were missed, each with the milliseconds since the start.
 */
async function watchPresses(
  page: Page,
  from?: string,
): Promise<() => Promise<{ looks: number; missed: string[] }>> {
  await page.evaluate(
    ([controls, watchMs, event]) => {
      const result = { looks: 0, missed: [] as string[], isOver: false }
      Reflect.set(window, 'watchedPresses', result)
      // The view transitions whose picture the browser is still taking: each from its start until it is ready to
      // move, or is given up
      let picturesBeingTaken = 0
      // A browser without view transitions takes no picture
      if ('startViewTransition' in document) {
        const startViewTransition = document.startViewTransition.bind(document)
        document.startViewTransition = (...update) => {
          const transition = startViewTransition(...update)
          picturesBeingTaken += 1
          const isTaken = (): void => {
            picturesBeingTaken -= 1
          }
          transition.ready.then(isTaken, isTaken)
          return transition
        }
      }
      const isBetween = (value: number, limit: number): boolean =>
        value > 0 && value < limit
      // Whether a panel that scrolls hides the point: a row scrolled past the page tree's own edge is no row the window
      // shows, though its middle lies inside the window (under the top bar)
      const isScrolledOut = (
        control: Element,
        x: number,
        y: number,
      ): boolean => {
        // Each ancestor, up to the document, is a frame that may hide the control
        for (
          let frame = control.parentElement;
          frame !== null && frame !== document.documentElement;
          frame = frame.parentElement
        ) {
          const { overflowX, overflowY } = getComputedStyle(frame)
          const { left, right, top, bottom } = frame.getBoundingClientRect()
          // Only a frame that scrolls hides what lies beyond its edge
          if (
            /auto|scroll/u.test(`${overflowX} ${overflowY}`) &&
            (x < left || x > right || y < top || y > bottom)
          ) {
            return true
          }
        }
        return false
      }
      // Whether the window shows the middle of a control, and what a press there would reach instead of it, if it
      // would not reach it
      // Whether a row of the page tree has gone under the names it keeps stuck at its top: a name lies over the point,
      // or the row is no longer drawn and takes no press, which it does from the moment the names reach its words
      // (page-tree.css). Either is out of the window's view as a row scrolled past the panel's top edge is
      const isUnderStuckName = (
        control: Element,
        hit: Element | null,
      ): boolean => {
        const name = hit?.closest('[data-blume-nav-tree] summary') ?? null
        const isHiddenUnderTheNames =
          control.closest('[data-blume-nav-tree]') !== null &&
          getComputedStyle(control).pointerEvents === 'none'
        return (
          isHiddenUnderTheNames ||
          (name !== null &&
            !name.contains(control) &&
            getComputedStyle(name).position === 'sticky')
        )
      }
      const pressOn = (
        control: Element,
      ): { isShown: boolean; instead: string | null } => {
        const { left, top, width, height } = control.getBoundingClientRect()
        const [x, y] = [left + width / 2, top + height / 2]
        const hit = document.elementFromPoint(x, y)
        const isShown =
          control.checkVisibility({ visibilityProperty: true }) &&
          isBetween(x, innerWidth) &&
          isBetween(y, innerHeight) &&
          !isScrolledOut(control, x, y) &&
          !isUnderStuckName(control, hit)
        // In a row of an index only its link takes a press, wherever the row is pressed
        const link = control.matches('.link-rows li')
          ? control.querySelector('a')
          : control
        return {
          isShown,
          instead:
            isShown && link?.contains(hit) !== true
              ? String(hit?.tagName)
              : null,
        }
      }
      // Whether a control is drawn at all: in the page, visible (`visibility` too: a step of the tabs that has faded out
      // stays in the page, hidden), and of some size
      const hasBox = (control: Element): boolean => {
        const { width, height } = control.getBoundingClientRect()
        return (
          control.isConnected &&
          control.checkVisibility({ visibilityProperty: true }) &&
          width > 0 &&
          height > 0
        )
      }
      const wordsOf = (control: Element): string =>
        control.textContent.trim().slice(0, 30)
      // The controls the window showed at the first look, with their words: each must keep its box while things move,
      // or have a control of the same words drawn in its stead (the part of the variant now on the stage takes the
      // place of the part of the one that left)
      const shownAtFirst = new Map<Element, string>()
      const lookAtControls = (
        isFirstLook: boolean,
      ): { looks: number; missed: string[] } => {
        const all = [...document.querySelectorAll(String(controls))]
        let looks = 0
        const covered = all.flatMap((control) => {
          const { isShown, instead } = pressOn(control)
          // Only a control the window shows is looked at
          if (isShown) {
            looks += 1
          }
          // The first look notes what the window shows: each must keep its box from then on
          if (isShown && isFirstLook) {
            shownAtFirst.set(control, wordsOf(control))
          }
          return instead === null ? [] : [`${wordsOf(control)}: ${instead}`]
        })
        const drawnWords = new Set(all.filter(hasBox).map(wordsOf))
        const gone = [...shownAtFirst].flatMap(([control, words]) =>
          hasBox(control) || drawnWords.has(words) ? [] : [`${words}: gone`],
        )
        return { looks, missed: [...covered, ...gone] }
      }
      const start = (): void => {
        const startMs = performance.now()
        let watchedSinceMs = startMs
        let isFirstLook = true
        const look = (): void => {
          const nowMs = performance.now()
          const { looks, missed } = lookAtControls(isFirstLook)
          isFirstLook = false
          // While the browser takes its picture no press reaches anything, and the watch's time begins anew
          if (picturesBeingTaken > 0) {
            watchedSinceMs = nowMs
          } else {
            result.looks += looks
            result.missed.push(
              ...missed.map(
                (words) => `${words} at ${Math.round(nowMs - startMs)} ms`,
              ),
            )
          }
          result.isOver = nowMs - watchedSinceMs >= Number(watchMs)
          // Every frame is looked at until the watch's time is up
          if (!result.isOver) {
            requestAnimationFrame(look)
          }
        }
        look()
      }
      // The watch starts when the document gives the event the test names, or at once where it names none
      if (event === undefined) {
        start()
      } else {
        document.addEventListener(String(event), start, { once: true })
      }
    },
    [CONTROLS.join(', '), WATCH_MS, from] as const,
  )
  return async () => {
    await page.waitForFunction(
      () => Reflect.get(window, 'watchedPresses').isOver === true,
    )
    return page.evaluate(() => Reflect.get(window, 'watchedPresses'))
  }
}

/**
 * Waits until nothing on the page moves.
 *
 * @param page - The page.
 */
async function arrived(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        // An animation that a scroll drives (a row of the page tree under its names) follows where a box stands and
        // never ends on a clock: it is no movement to wait for
        .filter(
          (animation) =>
            !(animation.timeline && 'source' in animation.timeline),
        )
        .map(async (animation) => animation.finished),
    )
  })
}

test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 1280, height: 720 },
})

test('while the stage moves to another variant, a press reaches every control of the page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await arrived(page)

  // Act
  const watched = await watchPresses(page)
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  const { looks, missed } = await watched()

  // Assert
  expect(looks).toBeGreaterThan(50)
  expect(missed).toEqual([])
})

test('a control that goes from the page while the stage moves to another variant is a press missed, not a look that found nothing in its way', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await arrived(page)

  // Act
  const watched = await watchPresses(page)
  // The Inline tab goes as the stage switches, and stays away until the watch is over: a browser that draws slowly
  // (and draws nothing while it takes its picture of the stage) still has frames that count while it is away
  await page.evaluate(() => {
    const inlineTab = document.querySelector<HTMLElement>(
      '[data-variant-tab="drawer--inline"]',
    )
    document
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
    inlineTab?.style.setProperty('display', 'none')
  })
  const { missed } = await watched()

  // Assert
  expect([
    ...new Set(missed.map((line) => line.replace(/ at \d+ ms$/, ''))),
  ]).toEqual(['Inline: gone'])
})

// The three changes of page a reader makes: into an entry, out of it, and from one to another
for (const { from, press } of [
  {
    from: '/atlas/components',
    press: 'main a[href="/atlas/components/drawer"]',
  },
  {
    from: '/atlas/components/drawer',
    press: '[data-blume-nav-tree] a[href="/atlas/components"]',
  },
  {
    from: '/atlas/components/drawer',
    press: '.entry-near a[href="/atlas/components/modal"]',
  },
]) {
  test(`from the moment the next page is there, a press reaches every control of it (from ${from}, by ${press})`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(from)
    await arrived(page)

    // Act
    const watched = await watchPresses(page, 'astro:after-swap')
    await page.locator(press).locator('visible=true').first().click()
    const { looks, missed } = await watched()

    // Assert
    expect(looks).toBeGreaterThan(50)
    expect(missed).toEqual([])
  })
}

test.describe('on a device with a touch screen', () => {
  // Each engine's own touch emulation, the same in all three: the screen is the one pointer, coarse, as a tablet's,
  // which shows the stage's strip as a laptop with a touch screen does; the press comes from the mouse, a trackpad's
  test.use({ hasTouch: true })

  test('"Leave the specimen" answers a press held on it as every button does, in every engine: its face darkens and its label gives a little, while the specimen keeps the focus', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-phase', 'ready')
    await page.getByRole('button', { name: 'Operate the specimen' }).click()
    await expect(view).toHaveAttribute('data-entered', '')
    const leave = page.getByRole('button', { name: 'Leave the specimen' })

    // Act
    await leave.hover()
    // The control's face and its label, and where the focus is, under the pointer before it goes down
    const atRest = await leave.evaluate((control) => ({
      face: getComputedStyle(control).filter,
      label:
        control.firstElementChild === null
          ? null
          : getComputedStyle(control.firstElementChild).scale,
      focus: document.activeElement?.className ?? null,
    }))
    await page.mouse.down()
    // The same while the pointer is down on it, once the press has eased in (the shade and the give run over 150ms)
    const whilePressed = await leave.evaluate(async (control) => {
      await Promise.allSettled(
        control
          .getAnimations({ subtree: true })
          .map(async (movement) => movement.finished),
      )
      return {
        face: getComputedStyle(control).filter,
        label:
          control.firstElementChild === null
            ? null
            : getComputedStyle(control.firstElementChild).scale,
        focus: document.activeElement?.className ?? null,
      }
    })
    await page.mouse.up()

    // Assert
    expect({ atRest, whilePressed }).toEqual({
      atRest: { face: 'none', label: 'none', focus: 'stage-frame' },
      whilePressed: {
        face: 'brightness(0.82)',
        label: '0.96',
        focus: 'stage-frame',
      },
    })
  })
})
