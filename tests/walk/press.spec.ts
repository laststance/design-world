import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { pageHasAnswered } from '../site/page-clock.ts'

/** The controls a press is looked for at, wherever they are on the page, by the part of the page they belong to. */
const CONTROLS = {
  stageTabs: '.stage-tab',
  stageTabsSteps: '.stage-tabs-step',
  stageTools: '.stage-tool',
  entryTop: '.entry-top :is(a, button)',
  linkRows: '.link-rows li',
  topBar: '[data-blume-header] :is(a, button)',
  // "You are here" slides to its row as a picture; a press on it would only open the page the reader is on
  pageTreeRows: '[data-blume-nav-tree] a:not([aria-current])',
  // A group of the page tree opens and closes by a press on its summary, which is no link
  pageTreeGroups: '[data-blume-nav-tree] summary',
}

/** A part of the page whose controls a press is looked for at. */
type ControlPart = keyof typeof CONTROLS

/**
 * One run of a watch's looks of one kind, however many frames it took: `picture` while the browser took its picture
 * for a view transition (no press reaches a control then, and the look does not count), `look` for a look that counted.
 */
type WatchMoment = 'picture' | 'look'

/** When a watch starts, where it does not start at once. */
interface WatchStart {
  /** The event of the document the watch starts at. */
  at: string
  /**
   * The event of the document by which `at` must have come. Where none is named, `at` must have come by the time the
   * watch's result is asked for (an event that the test's own action gives at once, as a click).
   */
  by?: string
}

/** What a watch saw, once it is over. */
interface PressWatch {
  /**
   * The words of each control the window showed at the first look that counted, by its part of the page, in the page's
   * order. Empty when no look counted: the watch never started, or the window showed no control.
   */
  shown: Partial<Record<ControlPart, string[]>>
  /** The watch's looks in order, a run of looks of one kind once. Empty when the watch never started. */
  moments: WatchMoment[]
  /** The controls a press would not have reached, each with the milliseconds since the start. */
  missed: string[]
}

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
 * What the watch saw proves its reach, never how many frames it looked at, which is the runner's doing (#749): the
 * words of the controls its first counted look found, and its moments, which show a look counted after the last
 * picture. A watch that never started, or whose window showed no control, gives no words. The tests of the page's
 * presses call it, each around the one move it watches.
 *
 * @param page - The page.
 * @param start - The events the watch starts at and must have started by, or nothing to start it at once.
 * @returns What gives, once the watch is over, what it saw ({@link PressWatch}).
 *
 * @example
 * ```ts
 * const watched = await watchPresses(page, { at: 'astro:after-swap', by: 'astro:page-load' })
 * await page.locator('main a').first().click()
 * const { shown, moments, missed } = await watched() // moments: ['picture', 'look'], missed: []
 * ```
 */
async function watchPresses(
  page: Page,
  start?: WatchStart,
): Promise<() => Promise<PressWatch>> {
  await page.evaluate(
    ([controlParts, watchMs, startAt, startBy]) => {
      const result: {
        shown: Record<string, string[]>
        moments: string[]
        missed: string[]
        isStarted: boolean
        isOver: boolean
      } = {
        shown: {},
        moments: [],
        missed: [],
        isStarted: false,
        isOver: false,
      }
      Reflect.set(window, 'watchedPresses', result)
      const controls = controlParts.map(([, selector]) => selector).join(', ')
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
      /** What a look read of a frame round a control: whether it scrolls, and its box. */
      interface FrameRead {
        isScrolling: boolean
        box: DOMRect
      }
      // Whether a panel that scrolls hides the point: a row scrolled past the page tree's own edge is no row the window
      // shows, though its middle lies inside the window (under the top bar). A look reads each frame once, however many
      // controls it holds (`frames`): the page tree's rows share their ancestors
      const isScrolledOut = (
        control: Element,
        x: number,
        y: number,
        frames: Map<Element, FrameRead>,
      ): boolean => {
        // Each ancestor, up to the document, is a frame that may hide the control
        for (
          let frame = control.parentElement;
          frame !== null && frame !== document.documentElement;
          frame = frame.parentElement
        ) {
          let seen = frames.get(frame)
          // A frame this look has not read yet is read now, once
          if (seen === undefined) {
            const { overflowX, overflowY } = getComputedStyle(frame)
            seen = {
              isScrolling: /auto|scroll/u.test(`${overflowX} ${overflowY}`),
              box: frame.getBoundingClientRect(),
            }
            frames.set(frame, seen)
          }
          const { left, right, top, bottom } = seen.box
          // Only a frame that scrolls hides what lies beyond its edge
          if (
            seen.isScrolling &&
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
        frames: Map<Element, FrameRead>,
      ): { isShown: boolean; instead: string | null } => {
        const { left, top, width, height } = control.getBoundingClientRect()
        const [x, y] = [left + width / 2, top + height / 2]
        // A control whose middle lies outside the window is not shown, and nothing else is asked of it: the page tree's
        // rows below the window are hundreds on an area's index (#768)
        if (!isBetween(x, innerWidth) || !isBetween(y, innerHeight)) {
          return { isShown: false, instead: null }
        }
        const hit = document.elementFromPoint(x, y)
        const isShown =
          control.checkVisibility({ visibilityProperty: true }) &&
          !isScrolledOut(control, x, y, frames) &&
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
      // A control's words, or its name where it shows none (the search button shows an icon)
      const wordsOf = (control: Element): string =>
        control.textContent.trim().slice(0, 30) ||
        (control.getAttribute('aria-label') ?? '')
      // The controls the window showed at the first look, with their words: each must keep its box while things move,
      // or have a control of the same words drawn in its stead (the part of the variant now on the stage takes the
      // place of the part of the one that left)
      const shownAtFirst = new Map<Element, string>()
      const lookAtControls = (
        isFirstLook: boolean,
      ): { shown: Element[]; missed: string[] } => {
        const all = [...document.querySelectorAll(controls)]
        const shown: Element[] = []
        // The frames round the controls, each read once in this look
        const frames = new Map<Element, FrameRead>()
        const covered = all.flatMap((control) => {
          const { isShown, instead } = pressOn(control, frames)
          // Only a control the window shows is looked at
          if (isShown) {
            shown.push(control)
          }
          // The first look notes what the window shows: each must keep its box from then on
          if (isShown && isFirstLook) {
            shownAtFirst.set(control, wordsOf(control))
          }
          return instead === null ? [] : [`${wordsOf(control)}: ${instead}`]
        })
        // The words of every control drawn, read only when a control of the first look has lost its box
        let drawnWords: Set<string> | null = null
        const isDrawnElsewhere = (words: string): boolean => {
          drawnWords ??= new Set(all.filter(hasBox).map(wordsOf))
          return drawnWords.has(words)
        }
        const gone = [...shownAtFirst].flatMap(([control, words]) =>
          hasBox(control) || isDrawnElsewhere(words) ? [] : [`${words}: gone`],
        )
        return { shown, missed: [...covered, ...gone] }
      }
      // The words of the controls a look found, by the part of the page each belongs to
      const wordsByPart = (shown: Element[]): Record<string, string[]> => {
        const byPart: Record<string, string[]> = {}
        // Each control goes under the first part whose controls it is among
        for (const control of shown) {
          const part = String(
            controlParts.find(([, selector]) => control.matches(selector))?.[0],
          )
          byPart[part] = [...(byPart[part] ?? []), wordsOf(control)]
        }
        return byPart
      }
      const begin = (): void => {
        const startMs = performance.now()
        let watchedSinceMs = startMs
        let isFirstLook = true
        result.isStarted = true
        const look = (): void => {
          const nowMs = performance.now()
          const { shown, missed } = lookAtControls(isFirstLook)
          isFirstLook = false
          const moment = picturesBeingTaken > 0 ? 'picture' : 'look'
          // The first look that counts notes the words of what the window shows, the proof of the watch's reach
          if (moment === 'look' && !result.moments.includes('look')) {
            result.shown = wordsByPart(shown)
          }
          // A run of looks of one kind is one moment, however many frames the runner drew for it
          if (result.moments.at(-1) !== moment) {
            result.moments.push(moment)
          }
          // While the browser takes its picture no press reaches anything, and the watch's time begins anew
          if (moment === 'picture') {
            watchedSinceMs = nowMs
          } else {
            result.missed.push(
              ...missed.map(
                (words) => `${words} at ${Math.round(nowMs - startMs)} ms`,
              ),
            )
          }
          result.isOver = nowMs - watchedSinceMs >= watchMs
          // Every frame is looked at until the watch's time is up
          if (!result.isOver) {
            requestAnimationFrame(look)
          }
        }
        look()
      }
      // The watch starts when the document gives the event the test names, or at once where it names none
      if (startAt === undefined) {
        begin()
      } else {
        document.addEventListener(startAt, begin, { once: true })
      }
      // A watch whose event has not come by the event it must come by never starts: it is over, having seen nothing
      if (startBy !== undefined) {
        document.addEventListener(
          startBy,
          () => {
            result.isOver ||= !result.isStarted
          },
          { once: true },
        )
      }
    },
    [Object.entries(CONTROLS), WATCH_MS, start?.at, start?.by] as const,
  )
  return async () => {
    // Where no event is named that the start must come by, it must have come by now: a watch that has not started is
    // over, having seen nothing, and the test's assertion says so at once rather than when the test runs out of time
    if (start?.by === undefined) {
      await page.evaluate(() => {
        const watch = Reflect.get(window, 'watchedPresses')
        watch.isOver ||= !watch.isStarted
      })
    }
    await page.waitForFunction(
      () => Reflect.get(window, 'watchedPresses').isOver === true,
    )
    return page.evaluate(() => {
      const { shown, moments, missed } = Reflect.get(window, 'watchedPresses')
      return { shown, moments, missed }
    })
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
  const watched = await watchPresses(page, { at: 'click' })
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  const watch = await watched()

  // Assert
  expect(watch).toEqual({
    // What the watch's first counted look found: the top bar, the names the page tree keeps stuck at its top, and the
    // stage's tabs and tools. The page tree's rows are left out: each entry added to the area moves them
    shown: expect.objectContaining({
      topBar: [
        'Design World',
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
        'About',
        'Search or describe a UI',
        'Connect your agent',
      ],
      pageTreeGroups: ['Atlas', 'Components'],
      stageTabs: [
        'Overlay',
        'Push',
        'Inline',
        'Secondary drawer on an edge ha',
      ],
      stageTools: ['Accessibility tree', 'Open in a new tab', 'All variants'],
    }),
    // The browser took its picture of the switch and the watch looked after it, however many frames either took
    moments: ['picture', 'look'],
    missed: [],
  })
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
  const watched = await watchPresses(page, { at: 'click' })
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

// The three changes of page a reader makes: into an entry, out of it, and from one to another, each with what the next
// page's window shows at the watch's first counted look. Named are the controls that no entry added to the area moves:
// the top bar, the names the page tree keeps stuck at its top, and an entry's stage (its tabs change with its own
// variants only). The page tree's rows and the area index's rows are left out: each new entry moves them
for (const { from, press, shows } of [
  {
    from: '/atlas/components',
    press: 'main a[href="/atlas/components/drawer"]',
    shows: {
      topBar: [
        'Design World',
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
        'About',
        'Search or describe a UI',
        'Connect your agent',
      ],
      pageTreeGroups: ['Atlas', 'Components'],
      stageTabs: [
        'Overlay',
        'Push',
        'Inline',
        'Secondary drawer on an edge ha',
      ],
      stageTools: ['Accessibility tree', 'Open in a new tab', 'All variants'],
    },
  },
  {
    from: '/atlas/components/drawer',
    press: '[data-blume-nav-tree] a[href="/atlas/components"]',
    shows: {
      topBar: [
        'Design World',
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
        'About',
        'Search or describe a UI',
        'Connect your agent',
      ],
      pageTreeGroups: ['Decisions', 'Atlas', 'Components'],
    },
  },
  {
    from: '/atlas/components/drawer',
    press: '.entry-near a[href="/atlas/components/modal"]',
    shows: {
      topBar: [
        'Design World',
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
        'About',
        'Search or describe a UI',
        'Connect your agent',
      ],
      pageTreeGroups: ['Atlas', 'Components'],
      stageTabs: [
        'Confirmation',
        'Frosted dialog with an email f',
        'Suggestion card with yes and n',
      ],
      stageTools: ['Accessibility tree', 'Open in a new tab', 'All variants'],
    },
  },
]) {
  test(`from the moment the next page is there, a press reaches every control of it (from ${from}, by ${press})`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(from)
    await arrived(page)

    // Act
    const watched = await watchPresses(page, {
      at: 'astro:after-swap',
      by: 'astro:page-load',
    })
    await page.locator(press).locator('visible=true').first().click()
    const watch = await watched()

    // Assert
    expect(watch).toEqual({
      shown: expect.objectContaining(shows),
      // The browser took its picture of the next page and the watch looked after it, however many frames either took
      moments: ['picture', 'look'],
      missed: [],
    })
  })
}

test('a watch whose event never comes saw nothing, and says so once the next page has loaded, not when the test runs out of time', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await arrived(page)

  // Act
  // The router gives no event of this name: the watch has nothing to start at
  const watched = await watchPresses(page, {
    at: 'astro:never-given',
    by: 'astro:page-load',
  })
  await page
    .locator('[data-blume-nav-tree] a[href="/atlas/components"]')
    .locator('visible=true')
    .first()
    .click()
  const watch = await watched()

  // Assert
  expect(watch).toEqual({ shown: {}, moments: [], missed: [] })
})

test('a watch whose window shows no control found no words, though it looked', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await arrived(page)
  // The next page is hidden as it comes, before the watch's first look (a listener of the same event that came first)
  await page.evaluate(() => {
    document.addEventListener(
      'astro:after-swap',
      () => {
        document.body.style.setProperty('display', 'none')
      },
      { once: true },
    )
  })

  // Act
  const watched = await watchPresses(page, {
    at: 'astro:after-swap',
    by: 'astro:page-load',
  })
  await page
    .locator('[data-blume-nav-tree] a[href="/atlas/components"]')
    .locator('visible=true')
    .first()
    .click()
  const watch = await watched()

  // Assert
  expect(watch).toEqual({
    shown: {},
    moments: ['picture', 'look'],
    missed: [],
  })
})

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
    // React draws what a pointer's move brings in a task of its own: the read waits for the page's answer (#1081)
    await pageHasAnswered(page)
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
