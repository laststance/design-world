import { createServer } from 'node:http'

import { errors, expect, test } from '@playwright/test'

import { ACTIONS } from './walk-actions.ts'
import type { WalkAction } from './walk-actions.ts'
import { takeBurst, whyNotDone } from './walk-burst.ts'
import {
  addressViolations,
  arrival,
  isAtRest,
  isPageStill,
  observe,
  SCROLL_QUIET_MS,
  violations,
} from './walk-check.ts'
import { prepareWalkPage } from './walk-page.ts'
import { PAGES, START } from './walk-state.ts'

// The walker is only as good as what it reports: each test builds a page that is wrong in one way, or a step that
// fails in one way, and expects the walker to say so
test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } })

/** How many times a press that Playwright has not yet looked at the target of may be taken again by {@link untilLooked}. */
const MOST_PRESSES_UNTIL_LOOKED = 40

/**
 * Makes a press of the walker's one that is certain to have looked at what lies over its target. A burst gives each step
 * a short time (`STEP_TIMEOUT_MS` of `walk-burst.ts`), and a press that runs out of it before Playwright has looked at
 * its target is a press that missed, whatever lies over the target: on a machine that is busy, Playwright is still
 * waiting for the target to hold still when the time is up. A page that is wrong in one way each time (a cover that
 * stays) cannot say what the walker finds if the walker may not have looked, so the press is taken again, with a time of
 * its own, for as long as the walker calls it a press that missed ({@link whyNotDone}); any other end of it is the end of
 * the step. A walker that took a cover for no hindrance would never get such an end, and the step would fail.
 *
 * @param action - The walker's own press.
 * @returns The same action, which presses until Playwright has looked.
 * @throws When no press looked at its target in {@link MOST_PRESSES_UNTIL_LOOKED} tries.
 *
 * @example
 * ```ts
 * const press = untilLooked(pressOutside) // fails with what lies over the control, however slowly the browser draws
 * ```
 */
function untilLooked(action: WalkAction): WalkAction {
  return {
    ...action,
    perform: async (onPage, state) => {
      // Each press is a look of its own at a page that does not change
      for (let press = 1; press <= MOST_PRESSES_UNTIL_LOOKED; press += 1) {
        try {
          return await action.perform(onPage, state)
        } catch (error) {
          // A press that missed ran out of time before it looked: the page is the same, so it is pressed again
          if (whyNotDone(error) !== null) {
            throw error
          }
        }
      }
      throw new Error(
        `No press looked at its target in ${MOST_PRESSES_UNTIL_LOOKED} tries.`,
      )
    },
  }
}

test('a page that never comes to rest is reported with what it never reached: another page still asked for, a switch of the stage still under way, a document still loading, a scroll that goes on', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.drawer.path)
  await page.waitForFunction(isAtRest)
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)

  // Act
  // The marks of a move and of a switch stay set, the document says it is still loading, and the page goes on scrolling
  await page.evaluate(() => {
    const root = document.documentElement
    root.setAttribute('data-page-asked', '')
    root.setAttribute('data-stage-switch', 'forward')
    Object.defineProperty(document, 'readyState', {
      configurable: true,
      value: 'interactive',
    })
    setInterval(() => {
      window.scrollBy(0, 1)
    }, 20)
  })
  // The scroll has begun
  await page.waitForFunction(
    () => Reflect.get(window, 'walkLastScrollAt') !== undefined,
  )
  // A browser tells of a scroll when it draws the next frame, and a machine that is busy draws one only every few
  // hundred milliseconds: the look would find a page that scrolled 100ms ago or more, and call the scroll over. The
  // page's clock stands still at the moment of that last scroll, so that the look comes in the very moment of a scroll
  await page.evaluate(() => {
    const scrolledAt: unknown = Reflect.get(window, 'walkLastScrollAt')
    // The wait above has seen the walker's note of a scroll, which is a time
    if (typeof scrolledAt !== 'number') {
      throw new Error('The walker has noted no time of a scroll.')
    }
    Object.defineProperty(performance, 'now', {
      configurable: true,
      value: () => scrolledAt,
    })
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'rest: another page is still asked for',
    'rest: a switch of the stage is still under way',
    'rest: the document is still interactive',
    'motion: still moving: scroll of the page, loading of the document',
  ])
})

test("a navigation of the stage's frame whose document never comes is reported as still moving, though the frame still shows its specimen, loaded long since", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  // The server holds back the document the frame is sent to for longer than the walker waits for a page to be still
  await page.route('**/walk-held-specimen', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 10_000))
    // The page is gone by then, with nobody to answer
    await route.abort().catch(() => undefined)
  })
  await page.goto(PAGES.drawer.path)
  await page.waitForFunction(isAtRest)
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)

  // Act
  // The specimen's page is sent elsewhere by an address its frame's own does not show
  await page.evaluate(() => {
    document
      .querySelector<HTMLIFrameElement>('iframe.stage-frame')
      ?.contentWindow?.location.replace('/walk-held-specimen')
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'motion: still moving: navigation of the frame to /walk-held-specimen',
  ])
})

test('a step of a burst that fails for another reason than a missing control fails the burst, which names it, while a press whose control is not there, or whose page went away under it, is a press that missed', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const actions: WalkAction[] = [
    {
      name: 'a press that breaks',
      isPossible: () => true,
      perform: async () => {
        throw new Error('the press broke')
      },
      next: (state) => state,
    },
    {
      name: 'a press of a control that is not there',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.locator('.no-such-control').focus(),
      next: (state) => state,
    },
    {
      name: 'a press whose page goes away under it',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(async () => {
          window.location.assign('about:blank')
          await new Promise(() => undefined)
        }),
      next: (state) => state,
    },
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'a press that breaks (0ms) > a press of a control that is not there (0ms) > a press whose page goes away under it (0ms)',
    broken: [
      'a press that breaks (0ms): could not be done: Error: the press broke',
    ],
  })
})

test('a press of a burst on a control that something else lies over fails the burst, which names what lies over it, while a press on a control that is hidden or still moving is a press that missed', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const pressOutside = ACTIONS.find(({ name }) => name === 'press outside')
  // The walker's own press with the pointer, on the words under the page's title
  if (pressOutside === undefined) {
    throw new Error('The walker has no action that presses outside a specimen.')
  }
  const actions: WalkAction[] = [
    {
      name: 'a press on a hidden control',
      isPossible: () => true,
      perform: async (onPage): Promise<void> => {
        await onPage.evaluate(() => {
          const control = document.createElement('button')
          control.className = 'walk-hidden-control'
          control.hidden = true
          document.body.append(control)
        })
        await onPage.locator('.walk-hidden-control').click()
      },
      next: (state) => state,
    },
    {
      name: 'a press on a control that still moves',
      isPossible: () => true,
      perform: async (onPage): Promise<void> => {
        await onPage.evaluate(() => {
          const control = document.createElement('button')
          control.className = 'walk-moving-control'
          control.textContent = 'Moving'
          control.style.setProperty('position', 'fixed')
          control.style.setProperty('top', '50%')
          control.style.setProperty('left', '0')
          document.body.append(control)
          // It never comes to rest, and an animation that never ends is the page's own business
          control.animate([{ translate: '0 0' }, { translate: '400px 0' }], {
            duration: 1000,
            iterations: Infinity,
          })
        })
        await onPage.locator('.walk-moving-control').click()
      },
      next: (state) => state,
    },
    {
      name: 'a cover laid over the page',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const cover = document.createElement('div')
          cover.className = 'walk-cover'
          cover.style.setProperty('position', 'fixed')
          cover.style.setProperty('inset', '0')
          cover.style.setProperty('z-index', '2147483647')
          document.body.append(cover)
        }),
      next: (state) => state,
    },
    untilLooked(pressOutside),
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
      { action: 3, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'a press on a hidden control (0ms) > a press on a control that still moves (0ms) > a cover laid over the page (0ms) > press outside (0ms)',
    broken: [
      'press outside (0ms): could not be done: <div class="walk-cover"></div> intercepts pointer events',
    ],
  })
})

test('a keyboard press of a burst on a control that is not enabled, or whose focus another element takes, fails the burst, which names it, while one on a control that is hidden is a press that missed', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  const tabInline = ACTIONS.find(({ name }) => name === 'tab Inline')
  const tabOverlay = ACTIONS.find(({ name }) => name === 'tab Overlay')
  // The walker's own keyboard presses of the Drawer's tabs
  if (
    tabPush === undefined ||
    tabInline === undefined ||
    tabOverlay === undefined
  ) {
    throw new Error('The walker has no press of the three tabs of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab disabled',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const tab = document.querySelector(
            '[data-variant-tab="drawer--push"]',
          )
          // The tab is a button
          if (tab instanceof HTMLButtonElement) {
            tab.disabled = true
          }
        }),
      next: (state) => state,
    },
    tabPush,
    {
      name: 'the Inline tab hidden',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          document
            .querySelector<HTMLElement>('[data-variant-tab="drawer--inline"]')
            ?.style.setProperty('display', 'none')
        }),
      next: (state) => state,
    },
    tabInline,
    {
      name: 'a trap that holds the focus on the side column',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          document.addEventListener('focusin', (event) => {
            const side =
              document.querySelector<HTMLElement>('.first-screen-side')
            // Focus anywhere else goes back to the side column
            if (event.target !== side) {
              side?.focus()
            }
          })
        }),
      next: (state) => state,
    },
    tabOverlay,
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
      { action: 3, pauseMs: 0 },
      { action: 4, pauseMs: 0 },
      { action: 5, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab disabled (0ms) > tab Push (0ms) > the Inline tab hidden (0ms) > tab Inline (0ms) > a trap that holds the focus on the side column (0ms) > tab Overlay (0ms)',
    broken: [
      'tab Push (0ms): could not be done: element is not enabled',
      'tab Overlay (0ms): could not be done: focus went to div.first-screen-side',
    ],
  })
})

test("a press of a burst whose time runs out before Playwright finds anything in its target's way, as a browser that draws slowly keeps it waiting, is a press that missed, while a target that is covered, not enabled, inert or out of the window breaks the step", () => {
  // Arrange
  // What Playwright throws when a step's time runs out, with its call log as Playwright writes it: a line of the call
  // under the line it belongs to, indented, each after a dash
  const timeout = (lines: readonly string[]): errors.TimeoutError =>
    new errors.TimeoutError(
      `locator.click: Timeout 300ms exceeded.\nCall log:\n${lines.join('\n')}`,
    )
  const found = [
    "  - waiting for locator('#blume-content article > h1 + p')",
    '    - locator resolved to <p class="text-lg">A drawer is a panel</p>',
    '  - attempting click action',
  ]

  // Act
  const why = [
    // Still looking at the target when the time ran out
    timeout([
      ...found,
      '    - waiting for element to be visible, enabled and stable',
    ]),
    // The press made, and a page it asked for still on its way
    timeout([
      ...found,
      '    - performing click action',
      '    - click action done',
      '    - waiting for scheduled navigations to finish',
    ]),
    timeout([
      ...found,
      '    - <div class="walk-cover"></div> intercepts pointer events',
      '  - retrying click action',
    ]),
    timeout([
      ...found,
      '    - element is not enabled',
      '  - retrying click action',
    ]),
    timeout([...found, '    - element is inert', '  - retrying click action']),
    timeout([
      ...found,
      '    - element is outside of the viewport',
      '  - retrying click action',
    ]),
  ].map(whyNotDone)

  // Assert
  expect(why).toEqual([
    null,
    null,
    '<div class="walk-cover"></div> intercepts pointer events',
    'element is not enabled',
    'element is inert',
    'element is outside of the viewport',
  ])
})

test('a keyboard press of a burst whose control hands the focus on a moment after it took it, before the key comes, fails the burst, which names the element that got the key and the control', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab hands the focus on to the side column a moment after it takes it',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          document
            .querySelector('[data-variant-tab="drawer--push"]')
            ?.addEventListener('focusin', () => {
              // Once the script that gave the tab the focus is over, before anything else can come
              queueMicrotask(() => {
                document
                  .querySelector<HTMLElement>('.first-screen-side')
                  ?.focus()
              })
            })
        }),
      next: (state) => state,
    },
    tabPush,
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab hands the focus on to the side column a moment after it takes it (0ms) > tab Push (0ms)',
    broken: [
      'tab Push (0ms): could not be done: the key went to div.first-screen-side, not to button.stage-tab.pill',
    ],
  })
})

test('a keyboard press of a burst whose key goes to another element while its control is there fails the burst, which names the element and the control, though that element hides the control as the key comes and shows it again before the page comes to rest', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab hands the focus on to the side column a moment after it takes it, and the side column hides the tab as it takes the key',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const tab = document.querySelector<HTMLElement>(
            '[data-variant-tab="drawer--push"]',
          )
          const side = document.querySelector<HTMLElement>('.first-screen-side')
          tab?.addEventListener('focusin', () => {
            // Once the script that gave the tab the focus is over, before anything else can come
            queueMicrotask(() => {
              side?.focus()
            })
          })
          side?.addEventListener('keydown', () => {
            tab?.style.setProperty('display', 'none')
          })
        }),
      next: (state) => state,
    },
    tabPush,
    {
      name: 'the Push tab shown again',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          document
            .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
            ?.style.removeProperty('display')
        }),
      next: (state) => state,
    },
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab hands the focus on to the side column a moment after it takes it, and the side column hides the tab as it takes the key (0ms) > tab Push (0ms) > the Push tab shown again (0ms)',
    broken: [
      'tab Push (0ms): could not be done: the key went to div.first-screen-side, not to button.stage-tab.pill',
    ],
  })
})

test("a keyboard press of a burst whose key never comes to its control's document, as one whose control hands the focus on into a frame, fails the burst, which names the control, though the control is hidden from inside the frame as the key comes and shown again before the page comes to rest", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab hands the focus on into a frame a moment after it takes it, and the frame hides the tab as it takes the key',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(async () => {
          const tab = document.querySelector<HTMLElement>(
            '[data-variant-tab="drawer--push"]',
          )
          const frame = document.createElement('iframe')
          frame.className = 'walk-key-frame'
          frame.srcdoc = '<input aria-label="A field of the frame">'
          const loaded = new Promise((resolve) => {
            frame.addEventListener('load', resolve, { once: true })
          })
          document.body.append(frame)
          await loaded
          frame.contentDocument?.addEventListener('keydown', () => {
            tab?.style.setProperty('display', 'none')
          })
          tab?.addEventListener('focusin', () => {
            // Once the script that gave the tab the focus is over, before anything else can come
            queueMicrotask(() => {
              frame.contentDocument?.querySelector('input')?.focus()
            })
          })
        }),
      next: (state) => state,
    },
    tabPush,
    {
      name: 'the Push tab shown again, and the frame gone',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          document
            .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
            ?.style.removeProperty('display')
          document.querySelector('.walk-key-frame')?.remove()
        }),
      next: (state) => state,
    },
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab hands the focus on into a frame a moment after it takes it, and the frame hides the tab as it takes the key (0ms) > tab Push (0ms) > the Push tab shown again, and the frame gone (0ms)',
    broken: [
      'tab Push (0ms): could not be done: the key went to input, not to button.stage-tab.pill',
    ],
  })
})

test("a keyboard press of a burst whose key goes to another element while its control is there fails the burst, which names the element and the control, though a listener of the page's own on its window, heard before the document, hides the control as the key comes", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab hands the focus on to the side column a moment after it takes it, and a listener on the window hides the tab as the key comes',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const tab = document.querySelector<HTMLElement>(
            '[data-variant-tab="drawer--push"]',
          )
          tab?.addEventListener('focusin', () => {
            // Once the script that gave the tab the focus is over, before anything else can come
            queueMicrotask(() => {
              document.querySelector<HTMLElement>('.first-screen-side')?.focus()
            })
          })
          window.addEventListener(
            'keydown',
            () => {
              tab?.style.setProperty('display', 'none')
            },
            { capture: true, once: true },
          )
        }),
      next: (state) => state,
    },
    tabPush,
    {
      name: 'the Push tab shown again',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          document
            .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
            ?.style.removeProperty('display')
        }),
      next: (state) => state,
    },
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab hands the focus on to the side column a moment after it takes it, and a listener on the window hides the tab as the key comes (0ms) > tab Push (0ms) > the Push tab shown again (0ms)',
    broken: [
      'tab Push (0ms): could not be done: the key went to div.first-screen-side, not to button.stage-tab.pill',
    ],
  })
})

test("a keyboard press of a burst whose control a script sends a key of its own before the browser's key goes to another element fails the burst, which names the element and the control: only the key the browser delivers counts", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: "the Push tab sends itself the step's key and hands the focus on to the side column a moment after it takes it",
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const tab = document.querySelector<HTMLElement>(
            '[data-variant-tab="drawer--push"]',
          )
          tab?.addEventListener('focusin', () => {
            // Once the script that gave the tab the focus is over, before anything else can come
            queueMicrotask(() => {
              tab?.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
              )
              document.querySelector<HTMLElement>('.first-screen-side')?.focus()
            })
          })
        }),
      next: (state) => state,
    },
    tabPush,
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      "the Push tab sends itself the step's key and hands the focus on to the side column a moment after it takes it (0ms) > tab Push (0ms)",
    broken: [
      'tab Push (0ms): could not be done: the key went to div.first-screen-side, not to button.stage-tab.pill',
    ],
  })
})

test('a keyboard press of a burst whose key goes to another element fails the burst, which names that element as it was when the key came, though its handler of the key gives it another class', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: "the Push tab hands the focus on to the side column a moment after it takes it, and the side column takes the tab's class as it takes the key",
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const side = document.querySelector<HTMLElement>('.first-screen-side')
          document
            .querySelector('[data-variant-tab="drawer--push"]')
            ?.addEventListener('focusin', () => {
              // Once the script that gave the tab the focus is over, before anything else can come
              queueMicrotask(() => {
                side?.focus()
              })
            })
          // The side column's own handler of the key gives it the tab's class
          if (side !== null) {
            side.addEventListener(
              'keydown',
              () => {
                side.dataset.walkClass = side.className
                side.className = 'stage-tab'
              },
              { once: true },
            )
          }
        }),
      next: (state) => state,
    },
    tabPush,
    {
      name: 'the side column given its class back',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(() => {
          const side = document.querySelector<HTMLElement>('[data-walk-class]')
          // The column that took the tab's class takes its own again
          if (side !== null) {
            side.className = side.dataset.walkClass ?? ''
            delete side.dataset.walkClass
          }
        }),
      next: (state) => state,
    },
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
      { action: 2, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      "the Push tab hands the focus on to the side column a moment after it takes it, and the side column takes the tab's class as it takes the key (0ms) > tab Push (0ms) > the side column given its class back (0ms)",
    broken: [
      'tab Push (0ms): could not be done: the key went to div.first-screen-side, not to button.stage-tab.pill',
    ],
  })
})

test('a keyboard press of a burst whose control hands the focus on to a link, whose Enter loads another document, fails the burst, which names the link and the control, though that document agrees with its own address: the walker hears where the key went before the document goes', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab hands the focus on a moment after it takes it to a link to the Components index, which the router leaves to the browser',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate((indexPath) => {
          const link = document.createElement('a')
          link.className = 'walk-key-link'
          link.href = indexPath
          // Its Enter loads the index as a document of its own, not by the router's swap
          link.dataset.astroReload = ''
          link.textContent = 'Components'
          document.body.append(link)
          document
            .querySelector('[data-variant-tab="drawer--push"]')
            ?.addEventListener('focusin', () => {
              // Once the script that gave the tab the focus is over, before anything else can come
              queueMicrotask(() => {
                link.focus()
              })
            })
        }, PAGES.index.path),
      next: (state) => state,
    },
    tabPush,
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab hands the focus on a moment after it takes it to a link to the Components index, which the router leaves to the browser (0ms) > tab Push (0ms)',
    broken: [
      'tab Push (0ms): could not be done: the key went to a.walk-key-link, not to button.stage-tab.pill',
    ],
  })
})

test('a keyboard press of a burst whose control hands the focus on to a link inside a frame targeting the top page fails the burst instead of counting as a missed press when Enter navigates the top page', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const tabPush = ACTIONS.find(({ name }) => name === 'tab Push')
  // The walker's own keyboard press of the Push tab of the Drawer
  if (tabPush === undefined) {
    throw new Error('The walker has no press of the Push tab of the Drawer.')
  }
  const actions: WalkAction[] = [
    {
      name: 'the Push tab hands the focus on a moment after it takes it to a top-navigating link inside a frame',
      isPossible: () => true,
      perform: async (onPage): Promise<void> =>
        onPage.evaluate(async (indexPath) => {
          const tab = document.querySelector<HTMLElement>(
            '[data-variant-tab="drawer--push"]',
          )
          const frame = document.createElement('iframe')
          frame.className = 'walk-key-frame'
          frame.srcdoc = '<!doctype html><html><body></body></html>'
          const loaded = new Promise((resolve) => {
            frame.addEventListener('load', resolve, { once: true })
          })
          document.body.append(frame)
          await loaded
          const link = frame.contentDocument?.createElement('a')
          // Build the top-navigating link inside the loaded frame document
          if (link !== undefined) {
            link.className = 'walk-frame-link'
            link.href = indexPath
            link.target = '_top'
            link.textContent = 'Components'
            frame.contentDocument?.body.append(link)
          }
          tab?.addEventListener('focusin', () => {
            // Once the script that gave the tab the focus is over, before anything else can come
            queueMicrotask(() => {
              link?.focus()
            })
          })
        }, PAGES.index.path),
      next: (state) => state,
    },
    tabPush,
  ]

  // Act
  const result = await takeBurst(
    page,
    [
      { action: 0, pauseMs: 0 },
      { action: 1, pauseMs: 0 },
    ],
    texts,
    actions,
  )

  // Assert
  expect(result).toEqual({
    taken:
      'the Push tab hands the focus on a moment after it takes it to a top-navigating link inside a frame (0ms) > tab Push (0ms)',
    broken: [
      'tab Push (0ms): could not be done: the key went to a.walk-frame-link, not to button.stage-tab.pill',
    ],
  })
})

test("the walker finds a stage on a page that has none, as the Drawer's stage left behind on the Components index while it still loads", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.index.path)
  await page.waitForFunction(isAtRest)

  // Act
  // The Drawer's stage stays on the index, still loading its specimen: its view, and its frame in it
  await page.evaluate(() => {
    const view = document.createElement('div')
    view.className = 'stage-view'
    view.setAttribute('data-phase', 'loading')
    const frame = document.createElement('iframe')
    frame.className = 'stage-frame'
    frame.title = 'Drawer, the Overlay variant, running'
    view.append(frame)
    document.querySelector('#blume-content article')?.append(view)
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'stage: the page holds a stage view, a stage frame, though its address has no stage',
    'frame title: the page has "Drawer, the Overlay variant, running", not null',
  ])
})

test("the walker finds the Drawer's tab bar left behind on the Components index, with Push selected, though neither the stage's view nor its frame is there", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.index.path)
  await page.waitForFunction(isAtRest)

  // Act
  // The bar of the Drawer's stage stays on the index, its tabs with Push selected; its view and its frame are gone
  await page.evaluate(() => {
    const bar = document.createElement('div')
    bar.className = 'stage-bar'
    const tabs = document.createElement('div')
    tabs.className = 'stage-tabs'
    tabs.setAttribute('role', 'tablist')
    const variants: readonly (readonly [string, string])[] = [
      ['drawer--overlay', 'Overlay'],
      ['drawer--push', 'Push'],
      ['drawer--inline', 'Inline'],
    ]
    // A tab for each of the Drawer's variants, as its stage has them
    for (const [variant, title] of variants) {
      const tab = document.createElement('button')
      tab.className = 'stage-tab'
      tab.type = 'button'
      tab.setAttribute('role', 'tab')
      tab.setAttribute('data-variant-tab', variant)
      tab.setAttribute('aria-selected', String(variant === 'drawer--push'))
      tab.textContent = title
      tabs.append(tab)
    }
    bar.append(tabs)
    document.querySelector('#blume-content article')?.append(bar)
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'stage: the page holds a stage bar, tabs of variants, a tab of a variant, though its address has no stage',
  ])
})

test('the walker finds each control of a stage left behind alone on the Components index, without the part that held it, as the Drawer\'s "Operate the specimen" or its "Skip the specimen", and the step at an end of its tabs, the strip that says how to leave the specimen, its button and its words, and the words at the cut, each alone', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.index.path)
  await page.waitForFunction(isAtRest)
  // Each control as the stage and its side column render it, without the part that holds it; the strip that says
  // how to leave the specimen, empty, and its button and its words without it, which no style sheet hides off an entry
  const controls = [
    '<a class="stage-skip" href="#drawer-first-screen-side">Skip the specimen</a>',
    '<button class="stage-tab" type="button" role="tab" aria-selected="true" data-variant-tab="drawer--push">Push</button>',
    '<button class="stage-tool" type="button" aria-pressed="false">Accessibility tree</button>',
    '<div class="stage-tabs-frame"></div>',
    '<button class="stage-tabs-step" type="button" data-tab-step="after"><span>3</span></button>',
    '<button class="stage-operate" type="button"><span class="stage-pill">Operate the specimen</span></button>',
    '<button class="stage-pill stage-play" type="button">Play</button>',
    '<button class="stage-pill" type="button">Try again</button>',
    '<div class="stage-leave"></div>',
    '<div class="stage-leave-button" role="button"><span class="stage-pill">Leave the specimen</span></div>',
    '<span aria-hidden="true" class="stage-leave-hint">or press outside it</span>',
    '<span aria-hidden="true" class="stage-more">Press the stage to scroll it</span>',
    '<pre class="stage-tree" tabindex="0">- button "Close"</pre>',
  ]
  const found: string[][] = []

  // Act
  // Each control alone on the index, in turn
  for (const control of controls) {
    await page.evaluate((markup) => {
      const left = document.createElement('div')
      left.className = 'walk-left-behind'
      left.append(
        ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
      )
      document.querySelector('#blume-content article')?.append(left)
    }, control)
    found.push(addressViolations(await observe(page), texts))
    await page.evaluate(() => {
      document.querySelector('.walk-left-behind')?.remove()
    })
  }

  // Assert
  expect(found).toEqual([
    [
      'stage: the page holds a link that skips a specimen, though its address has no stage',
    ],
    [
      'stage: the page holds a tab of a variant, though its address has no stage',
    ],
    [
      'stage: the page holds a tool of a stage bar, though its address has no stage',
    ],
    [
      'stage: the page holds a capsule that holds tabs of variants, though its address has no stage',
    ],
    [
      'stage: the page holds a step at an end of tabs of variants, though its address has no stage',
    ],
    [
      'stage: the page holds a button that lets a reader into a specimen, though its address has no stage',
    ],
    [
      'stage: the page holds a button or link of a stage view, though its address has no stage',
    ],
    [
      'stage: the page holds a button or link of a stage view, though its address has no stage',
    ],
    [
      'stage: the page holds a strip that says how to leave a specimen, though its address has no stage',
    ],
    [
      'stage: the page holds a button that lets a reader out of a specimen, though its address has no stage',
    ],
    [
      'stage: the page holds words that say how to leave a specimen, though its address has no stage',
    ],
    [
      'stage: the page holds words that say how to scroll a specimen, though its address has no stage',
    ],
    [
      'stage: the page holds an accessibility tree of a variant, though its address has no stage',
    ],
  ])
})

test('the walker finds the side column of a stage left behind on the Components index, with its Used for and its checks', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.index.path)
  await page.waitForFunction(isAtRest)

  // Act
  // The side column of the Drawer's first screen stays on the index, as the stage renders it
  await page.evaluate(() => {
    const side = document.createElement('div')
    side.className = 'first-screen-side'
    side.id = 'drawer-first-screen-side'
    side.tabIndex = -1
    side.innerHTML =
      '<p class="first-screen-label">Used for</p><p class="entry-used-for">A panel from the edge.</p><ol class="first-screen-checks"><li>Escape closes the drawer.</li></ol>'
    document.querySelector('#blume-content article')?.append(side)
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'stage: the page holds a side column beside a stage, though its address has no stage',
  ])
})

test('the walker finds a Used for that is not the words of the variant on the stage, as the Drawer shows other words than its files say', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.drawer.path)
  await page.waitForFunction(isAtRest)
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)
  const filesSay = { usedFor: 'A panel from the screen edge.' }
  const files = new Map(texts).set('drawer--overlay', filesSay)

  // Act
  await page.evaluate(() => {
    const usedFor = document.querySelector('.first-screen-side .entry-used-for')
    // The words under "Used for" are not the ones the file of Overlay, the variant on the stage, says
    if (usedFor !== null) {
      usedFor.textContent = 'A panel that nobody wrote.'
    }
  })
  const broken = addressViolations(await observe(page), files)

  // Assert
  expect(broken).toEqual([
    'Used for: the page has "A panel that nobody wrote.", not "A panel from the screen edge."',
  ])
})

test('the walker finds a Used for that follows the variant on the stage, as the Push variant showing its own words, though its file says the same', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(`${PAGES.drawer.path}?variant=drawer--push`)
  await page.waitForFunction(isAtRest)
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)
  // Every file but Push's says what the entry says; Push's says words of its own, and the page shows them
  const files = new Map(texts)
    .set('drawer--overlay', { usedFor: 'A panel from the screen edge.' })
    .set('drawer--push', { usedFor: 'A panel that pushes the page aside.' })
    .set('drawer--inline', { usedFor: 'A panel from the screen edge.' })

  // Act
  await page.evaluate(() => {
    const usedFor = document.querySelector('.first-screen-side .entry-used-for')
    // The page follows the stage: the words of the file of Push, the variant on the stage
    if (usedFor !== null) {
      usedFor.textContent = 'A panel that pushes the page aside.'
    }
  })
  const broken = addressViolations(await observe(page), files)

  // Assert
  expect(broken).toEqual([
    'Used for of the entry: the page has "A panel that pushes the page aside.", not "A panel from the screen edge."',
  ])
})

test('the walker finds the view of a stage left behind on the Components index that says nothing of where it stands, as it finds one that does', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.index.path)
  await page.waitForFunction(isAtRest)

  // Act
  // A view of a stage stays on the index without its mark of where it stands, and without a frame
  await page.evaluate(() => {
    const view = document.createElement('div')
    view.className = 'stage-view'
    document.querySelector('#blume-content article')?.append(view)
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'stage: the page holds a stage view, though its address has no stage',
  ])
})

test("the walker finds a part of a stage on the page before the walk, which Back past the walk's first page leaves the site for", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto('about:blank')

  // Act
  // A view of a stage, without its mark of where it stands, on the page that should show nothing of the site
  await page.evaluate(() => {
    const view = document.createElement('div')
    view.className = 'stage-view'
    document.body.append(view)
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual(['before the walk: the page still shows a stage view'])
})

test('the walker finds the specimen the frame really runs, not the one its address names, when another document has come into the frame', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.drawer.path)
  await page.waitForFunction(isAtRest)

  // Act
  // Push's document comes into the frame with the token of the stage's latest load, and the frame's address stays Overlay's
  await page.evaluate(() => {
    const frame =
      document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
    const address = new URL(
      frame?.getAttribute('src') ?? '',
      window.location.href,
    )
    address.pathname = '/specimens/drawer--push'
    frame?.contentWindow?.location.replace(address.href)
  })
  await page.waitForFunction(() => {
    const frameDocument =
      document.querySelector<HTMLIFrameElement>(
        'iframe.stage-frame',
      )?.contentDocument
    return (
      frameDocument?.location.pathname === '/specimens/drawer--push' &&
      frameDocument.querySelector('[data-specimen-overlay]') !== null
    )
  })
  await page.waitForFunction(isAtRest)
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'specimen running: the page has "/specimens/drawer--push", not "/specimens/drawer--overlay"',
  ])
})

test('the walker finds a frame that runs an earlier load of the same specimen than the one the stage asked for, as history can leave it', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.drawer.path)
  await page.waitForFunction(isAtRest)

  // Act
  // A load of Overlay with a token the stage no longer knows comes into the frame (the document it replaces is marked,
  // to tell the two apart), and the stage gives the frame its own load back
  await page.evaluate(() => {
    const frame =
      document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
    Reflect.set(frame?.contentDocument ?? window, 'walkReplaced', true)
    const earlier = new URL(frame?.getAttribute('src') ?? '', location.href)
    earlier.searchParams.set('token', 'an-earlier-load')
    frame?.contentWindow?.location.replace(earlier.href)
  })
  await page.waitForFunction(() => {
    const frame =
      document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
    const running = frame?.contentDocument
    return (
      running?.readyState === 'complete' &&
      Reflect.get(running, 'walkReplaced') !== true &&
      `${running.location.pathname}${running.location.search}` ===
        frame?.getAttribute('src')
    )
  })
  // It comes a second time, and the stage, which gives a frame its address back only once, leaves it there
  await page.evaluate(() => {
    const frame =
      document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
    Reflect.set(frame?.contentDocument ?? window, 'walkReplaced', true)
    const earlier = new URL(frame?.getAttribute('src') ?? '', location.href)
    earlier.searchParams.set('token', 'an-earlier-load')
    frame?.contentWindow?.location.replace(earlier.href)
  })
  await page.waitForFunction(() => {
    const running =
      document.querySelector<HTMLIFrameElement>(
        'iframe.stage-frame',
      )?.contentDocument
    return (
      running?.readyState === 'complete' &&
      Reflect.get(running, 'walkReplaced') !== true &&
      new URLSearchParams(running.location.search).get('token') ===
        'an-earlier-load'
    )
  })
  await page.waitForFunction(isAtRest)
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'specimen running: the frame runs another load than the one the stage asked for',
  ])
})

test("the walker finds an Escape that leaves the specimen's drawer open where the reader has put it away", async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  const operate = ACTIONS.find(({ name }) => name === 'operate the specimen')
  const escape = ACTIONS.find(({ name }) => name === 'escape')
  // The walker's own actions go into the specimen and press Escape there
  if (operate === undefined || escape === undefined) {
    throw new Error(
      'The walker has no action to enter a specimen or to press Escape.',
    )
  }
  await page.goto(PAGES.index.path)
  await page.locator(`main a[href="${PAGES.drawer.path}"]`).first().click()
  await arrival(page, START)
  await operate.perform(page, START)
  const entered = operate.next(START)
  await arrival(page, entered)
  // From now on the specimen's page keeps Escape from everything in it, its drawer too
  await page
    .locator('iframe.stage-frame')
    .contentFrame()
    .locator('body')
    .evaluate(() => {
      window.addEventListener(
        'keydown',
        (event) => {
          // Only Escape is kept back
          if (event.key === 'Escape') {
            event.stopImmediatePropagation()
          }
        },
        { capture: true },
      )
    })

  // Act
  await escape.perform(page, entered)
  const afterEscape = escape.next(entered)
  await arrival(page, afterEscape)
  const broken = violations(await observe(page), afterEscape, texts, null)

  // Assert
  expect(broken).toEqual([
    "the specimen's overlay open: the page has true, not false",
  ])
})

test("the walker refuses a build whose variants' files carry no usedFor text, as one of an older commit with other keys in each, and names the variant", async ({
  browser,
}) => {
  // Arrange
  // A server whose every variant file says a title and no usedFor
  const olderBuild = createServer((_, answer) => {
    answer
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ id: 'drawer--overlay', title: 'Overlay' }))
  })
  await new Promise<void>((resolve) => {
    olderBuild.listen(0, '127.0.0.1', resolve)
  })
  const address = olderBuild.address()
  const port =
    typeof address === 'object' && address !== null ? address.port : 0
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${String(port)}`,
  })

  // Act
  const refusal = await prepareWalkPage(await context.newPage()).then(
    () => null,
    (error: unknown) => String(error),
  )
  await context.close()
  olderBuild.close()

  // Assert
  expect(refusal).toBe(
    'Error: The file of the variant drawer--overlay has no usedFor text.',
  )
})

test('the walker refuses a build that serves no file of a variant at /variants/, and names the variant and the address', async ({
  browser,
}) => {
  // Arrange
  // A server that has no file at all
  const emptyBuild = createServer((_, answer) => {
    answer.writeHead(404).end()
  })
  await new Promise<void>((resolve) => {
    emptyBuild.listen(0, '127.0.0.1', resolve)
  })
  const address = emptyBuild.address()
  const port =
    typeof address === 'object' && address !== null ? address.port : 0
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${String(port)}`,
  })

  // Act
  const refusal = await prepareWalkPage(await context.newPage()).then(
    () => null,
    (error: unknown) => String(error),
  )
  await context.close()
  emptyBuild.close()

  // Assert
  expect(refusal).toBe(
    'Error: The site serves no file of the variant drawer--overlay, at /variants/drawer--overlay.json.',
  )
})

test('the walker reports a broken changelog filter: wrong status, wrong aria-pressed and wrong hidden state on a name', async ({
  page,
}) => {
  // Arrange
  const { texts } = await prepareWalkPage(page)
  await page.goto(PAGES.changelog.path)
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-changelog-filters]')
        ?.hasAttribute('hidden') === false,
  )
  await page.waitForFunction(isAtRest)
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)
  await page.locator('[data-changelog-query]').fill('dra')

  // Act
  // Corrupt the status text, unhide a non-matching name, and press a second area pill
  await page.evaluate(() => {
    const status = document.querySelector('[data-changelog-status]')
    // Overwrite status with a wrong count
    if (status !== null) {
      status.textContent = 'Showing 99 names in 99 versions.'
    }
    const modal = document.querySelector<HTMLElement>(
      '[data-changelog-name][data-name="modal"]',
    )
    // Unhide the non-matching name
    if (modal !== null) {
      modal.hidden = false
    }
    const components = document.querySelector(
      '[data-changelog-area="components"]',
    )
    // Press a second area button alongside All areas
    if (components !== null) {
      components.setAttribute('aria-pressed', 'true')
    }
  })
  const broken = addressViolations(await observe(page), texts)

  // Assert
  expect(broken).toEqual([
    'changelog pressed area count: the page has 2, not 1',
    'changelog status: the page has "Showing 99 names in 99 versions.", not "Showing 2 names in 2 versions."',
    'changelog names hidden mismatch: baseline:modal',
  ])
})
