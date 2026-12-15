import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'
import { pressTab } from './tab-key.ts'

/**
 * The reads of a bar stuck over a box of its own (#929, #959): the specimen document gives every box a scroll padding of
 * 64px, and Chromium and WebKit scroll a focused control of a stuck bar out of it, which takes the page back to where the
 * bar is not stuck. `floating-navbar.spec.ts` and `stuck-bars.spec.ts` read the box's `scrollTop` before and after a
 * Tab, a Shift+Tab, a press and a tap.
 */

/** A bar stuck over a box of its own, the page it stands on, and the box that scrolls under it while it stays stuck. */
export interface StuckBar {
  /** How a failure names the bar. */
  readonly name: string
  /** The specimen page. */
  readonly address: string
  /** The bar. */
  readonly bar: string
  /** The box the bar is stuck over. */
  readonly scroller: string
  /** The keys that walk into the bar: Tab from the stop before it, Shift+Tab from the stop after it. */
  readonly keys: readonly ('on' | 'back')[]
  /**
   * The control of the bar a mouse presses and a finger taps (the first shown one), inside the bar, or `null` where each
   * control of the bar is a link to a place, whose press scrolls by design (the scrollspy's rail): keys alone walk it.
   */
  readonly press: string | null
  /**
   * How far the box is scrolled before a key or a press, in px, where the 300px of {@link scrollUnderBar} would pass
   * the end of what the bar sticks over and read a bar that is no longer stuck (the billing bar sticks over its sheet
   * alone, which a laptop's window has scrolled past at 272px, #1010); 300 when it is not given.
   */
  readonly place?: number
}

/** How far {@link scrollUnderBar} scrolls a box whose bar names no place of its own, in px. */
const USUAL_PLACE_PX = 300

/**
 * Scrolls the box under a stuck bar 300px down (or the place its bar names), or half its height where it is shorter, so
 * that a bar stuck at its foot is stuck too, as a reader's wheel does: 40px past the place, then back to it, since a bar that hides while the page
 * goes down (the hide-on-scroll header) comes back at the first move up. It reads where the box rests once the bar has
 * settled (the transitions on the clock; a part driven by the scroll, the scrollspy's marks, never ends): the pill bar
 * tightens over 180ms once it is stuck, and a press aimed at it while it moved had Playwright scroll the box 3px to
 * reach it, which no reader's finger does.
 *
 * @param scroller - The box the bar is stuck over.
 * @param farthest - How far down to scroll at most, in px.
 * @returns The box's `scrollTop`.
 * @example
 * ```ts
 * const scrolled = await scrollUnderBar(page.locator('main')) // => 300
 * ```
 */
export async function scrollUnderBar(
  scroller: Locator,
  farthest: number = USUAL_PLACE_PX,
): Promise<number> {
  return scroller.evaluate(async (element, most) => {
    const twoFrames = async (): Promise<void> =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      })
    const place = Math.min(
      most,
      Math.round((element.scrollHeight - element.clientHeight) / 2),
    )
    element.scrollTop = place + 40
    await twoFrames()
    element.scrollTop = place
    // Two frames: the bar learns that it is stuck, and its transitions start
    await twoFrames()
    await Promise.all(
      element
        .getAnimations({ subtree: true })
        .filter(
          (animation) =>
            animation.timeline === document.timeline &&
            animation.effect?.getTiming().iterations !== Infinity,
        )
        .map(async (animation) => animation.finished),
    )
    return element.scrollTop
  }, farthest)
}

/**
 * Gives the focus, with no scroll, to the stop just before a bar's first stop (for Tab) or just after its last (for
 * Shift+Tab), in the page's order, so that the next key reaches the bar from its neighbour: a walk from the page's top
 * went through stops above the bar that rightly scrolled the box first (the bulk action bar's lead, the landing page's
 * hero). Where the bar has no neighbour on that side, the focus goes back to the page.
 *
 * @param bar - The bar.
 * @param direction - `'back'` for the stop after the bar.
 */
async function focusBesideBar(
  bar: Locator,
  direction: 'on' | 'back',
): Promise<void> {
  await bar.evaluate((element, way) => {
    const stops = Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (stop) => stop.checkVisibility() && stop.closest('[inert]') === null,
    )
    const inBar = stops.filter((stop) => element.contains(stop))
    const beside =
      way === 'on'
        ? stops[stops.findIndex((stop) => stop === inBar.at(0)) - 1]
        : stops[stops.findIndex((stop) => stop === inBar.at(-1)) + 1]
    // A stop beside the bar takes the focus, with no scroll
    if (beside !== undefined) {
      beside.focus({ preventScroll: true })
      return
    }
    const focused = document.activeElement
    // With none, the page itself has it
    if (focused instanceof HTMLElement) {
      focused.blur()
    }
  }, direction)
}

/**
 * Reads where a box rests once the page has drawn two frames since the last key or press: a scroll that a focus sets
 * going has begun by then.
 *
 * @param scroller - The box the bar is stuck over.
 * @returns The box's `scrollTop`.
 * @example
 * ```ts
 * expect(await restingTop(page.locator('main'))).toBe(300)
 * ```
 */
export async function restingTop(scroller: Locator): Promise<number> {
  return scroller.evaluate(
    async (element) =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve(element.scrollTop)
          })
        })
      }),
  )
}

/**
 * Presses Tab, or Shift+Tab, from where the focus stands until it has gone through every stop of a bar, and reads the
 * box under the bar at each stop of the bar.
 *
 * @param page - The specimen page.
 * @param bar - The bar.
 * @param scroller - The box the bar is stuck over.
 * @param direction - `'back'` for Shift+Tab.
 * @returns The box's `scrollTop` at each stop of the bar, in the order the keys reached them.
 */
async function topsAtStopsOfBar(
  page: Page,
  bar: Locator,
  scroller: Locator,
  direction: 'on' | 'back',
): Promise<number[]> {
  const tops: number[] = []
  // Thirty keys reach the bar from either end of the page and go through it
  for (let press = 0; press < 30; press += 1) {
    await pressTab(page, direction)
    const isInBar = await bar.evaluate((element) =>
      element.contains(document.activeElement),
    )
    // A stop of the bar is read
    if (isInBar) {
      tops.push(await restingTop(scroller))
      continue
    }
    // The walk ends where the focus leaves the bar it went into
    if (tops.length > 0) {
      return tops
    }
  }
  return tops
}

/** The name a failure gives each direction of a walk through a bar. */
const KEY_NAMES = { on: 'Tab', back: 'Shift+Tab' } as const

/**
 * Opens a stuck bar's page in a window of a width, scrolls the box under the bar, and goes through the bar's stops with
 * Tab from the stop before it and with Shift+Tab from the stop after it, each time from the box scrolled anew.
 *
 * @param page - The browser's page.
 * @param stuck - The bar and its box.
 * @param width - The window's width.
 * @returns Each walk that met no stop of the bar or moved the box, named with the box's place before and at each stop.
 * @example
 * ```ts
 * expect(await walkFaultsOf(page, INSET_BAR, 1280)).toEqual([])
 * ```
 */
export async function walkFaultsOf(
  page: Page,
  stuck: StuckBar,
  width: number,
): Promise<string[]> {
  await page.setViewportSize({ width, height: 800 })
  await openSpecimen(page, stuck.address)
  const bar = page.locator(stuck.bar)
  const scroller = page.locator(stuck.scroller)
  const faults: string[] = []
  // With Tab from the stop before the bar, and with Shift+Tab from the stop after it
  for (const direction of stuck.keys) {
    const scrolled = await scrollUnderBar(scroller, stuck.place)
    await focusBesideBar(bar, direction)
    const tops = await topsAtStopsOfBar(page, bar, scroller, direction)
    // A walk that met no stop of the bar, or one that moved the box, is a fault
    if (tops.length === 0 || tops.some((top) => top !== scrolled)) {
      faults.push(
        `${stuck.name} at ${String(width)}, ${KEY_NAMES[direction]}: ${String(scrolled)} to ${tops.join(', ')}`,
      )
    }
  }
  return faults
}

/**
 * Opens a stuck bar's page, scrolls the box under the bar, and presses the bar's control as the caller's device does,
 * and says how far the box moved.
 *
 * @param page - The browser's page, in the window the caller set.
 * @param stuck - The bar, its box and the control to press.
 * @param use - The press: a mouse's click or a finger's tap.
 * @returns The bar's name and the box's move in px, 0 when it held.
 * @example
 * ```ts
 * await pressMoveOf(page, stuck, async (control) => control.click()) // => 'site header bar: 0px'
 * ```
 */
export async function pressMoveOf(
  page: Page,
  stuck: StuckBar & { readonly press: string },
  use: (control: Locator) => Promise<void>,
): Promise<string> {
  await openSpecimen(page, stuck.address)
  const scroller = page.locator(stuck.scroller)
  const scrolled = await scrollUnderBar(scroller, stuck.place)
  await use(
    page
      .locator(stuck.bar)
      .locator(stuck.press)
      .filter({ visible: true })
      .first(),
  )
  return `${stuck.name}: ${String((await restingTop(scroller)) - scrolled)}px`
}
