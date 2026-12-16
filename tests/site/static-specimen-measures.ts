import type { Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/** A box, or the width of each side of one, in pixels. */
interface Sides {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** How far a focus ring reaches past a box that clips it, with the stop and the clipping box in words. */
interface RingCut extends Sides {
  /** What draws the ring, in words (`dsum`, `day mon`). */
  readonly stop: string
  /** The class of the clipping ancestor. */
  readonly clippedBy: string
}

/** What one element of a part of the page says about its ring and its clip, as the page reports it. */
interface ElementReading {
  /** The element's class, or its tag when it has none. */
  readonly name: string
  /** The index of its parent in the same list; -1 when the parent is outside the part. */
  readonly parent: number
  /** Whether the element is the focused one or holds it. */
  readonly holdsFocus: boolean
  readonly box: Sides
  /** The width of each side of the element's border. */
  readonly border: Sides
  readonly outlineStyle: string
  readonly outlineWidth: number
  readonly outlineOffset: number
  readonly opacity: string
  readonly overflowX: string
  readonly overflowY: string
}

/**
 * Reads, for the part of the page a selector names and every element in it, what the ring and the clip need: the
 * element's box, its border, its outline, its opacity, its overflow and where its parent stands in the same list. It
 * gathers facts only; {@link cutsAround} judges them.
 *
 * Runs in the page, called by {@link ringCutsOf} at each Tab stop.
 *
 * @param scope - The selector of the part.
 * @returns One reading for the part and one for each element inside it, parents before their children.
 */
function readElementsOf(scope: string): ElementReading[] {
  const part = document.querySelector(scope)
  const elements = part ? [part, ...part.querySelectorAll('*')] : []
  return elements.map((element) => {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    const parent = element.parentElement
    return {
      name: element.className || element.tagName,
      parent: parent ? elements.indexOf(parent) : -1,
      holdsFocus: element.contains(document.activeElement),
      box: {
        left: box.left,
        top: box.top,
        right: box.right,
        bottom: box.bottom,
      },
      border: {
        left: parseFloat(style.borderLeftWidth),
        top: parseFloat(style.borderTopWidth),
        right: parseFloat(style.borderRightWidth),
        bottom: parseFloat(style.borderBottomWidth),
      },
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      outlineOffset: parseFloat(style.outlineOffset),
      opacity: style.opacity,
      overflowX: style.overflowX,
      overflowY: style.overflowY,
    }
  })
}

/**
 * Gives the box of a focus ring: the element's box grown by the outline's offset and width.
 *
 * @param reading - What the page reported of the element.
 * @returns The ring's box, or nothing when the element holds no focus or draws no outline (a hidden check box at
 * `opacity: 0` draws none: the label that wraps it does).
 */
function ringOf(reading: ElementReading): Sides | undefined {
  const draws =
    reading.holdsFocus &&
    reading.outlineStyle !== 'none' &&
    reading.outlineWidth > 0 &&
    reading.opacity !== '0'
  const grow = reading.outlineOffset + reading.outlineWidth
  return draws
    ? {
        left: reading.box.left - grow,
        top: reading.box.top - grow,
        right: reading.box.right + grow,
        bottom: reading.box.bottom + grow,
      }
    : undefined
}

/**
 * Lists the ancestors of an element that clip what lies outside them, nearest first, each as the box inside its border.
 *
 * @param readings - The part's readings.
 * @param index - The element's place in the list.
 * @returns The clipping ancestors with the padding box of each; none when nothing above clips.
 */
function clippersAbove(
  readings: readonly ElementReading[],
  index: number,
): { name: string; inner: Sides }[] {
  const clippers: { name: string; inner: Sides }[] = []
  // Up the chain of parents, until one is outside the part
  for (
    let at = readings[index]?.parent ?? -1;
    at >= 0;
    at = readings[at]?.parent ?? -1
  ) {
    const reading = readings[at]
    // An ancestor that lets its contents overflow cuts nothing
    if (
      reading &&
      (reading.overflowX !== 'visible' || reading.overflowY !== 'visible')
    ) {
      clippers.push({
        name: reading.name,
        inner: {
          left: reading.box.left + reading.border.left,
          top: reading.box.top + reading.border.top,
          right: reading.box.right - reading.border.right,
          bottom: reading.box.bottom - reading.border.bottom,
        },
      })
    }
  }
  return clippers
}

/**
 * Rounds a length that the page measured to a hundredth of a pixel, and a negative one to nothing: a box that lies on a
 * device's fraction of a pixel (an iPad's 5 px come out as 4.999999523 and an iPhone's as 5.000000953) is the length a
 * reader sees and a test reads, and a side the ring does not reach past reports 0.
 *
 * @param length - A difference of two boxes, in CSS pixels.
 * @returns The length to two decimals; 0 where it is negative.
 *
 * @example
 * ```ts
 * pixelsOf(4.999999523162842) // => 5
 * pixelsOf(-3) // => 0
 * ```
 */
function pixelsOf(length: number): number {
  return Math.max(0, Math.round(length * 100) / 100)
}

/**
 * Judges the readings of one Tab stop: each ring that a clipping ancestor cuts by more than half a pixel (the browser's
 * own rounding), with how far on each side.
 *
 * @param readings - The part's readings while one stop holds the focus.
 * @returns One cut for each ring and each ancestor that cuts it; none when every ring is whole.
 */
function cutsAround(readings: readonly ElementReading[]): RingCut[] {
  return readings.flatMap((reading, index) => {
    const ring = ringOf(reading)
    const clippers = ring ? clippersAbove(readings, index) : []
    return clippers
      .map(({ name, inner }) => ({
        stop: reading.name,
        clippedBy: name,
        left: pixelsOf(inner.left - (ring?.left ?? 0)),
        top: pixelsOf(inner.top - (ring?.top ?? 0)),
        right: pixelsOf((ring?.right ?? 0) - inner.right),
        bottom: pixelsOf((ring?.bottom ?? 0) - inner.bottom),
      }))
      .filter((cut) => Math.max(cut.left, cut.top, cut.right, cut.bottom) > 0.5)
  })
}

/** The steps of a walk through a part that one test reads, counted from the part's first stop. */
interface WalkSteps {
  /** The first step read, from 1: the steps before it are pressed and not read. */
  readonly first: number
  /** The last step read; `Infinity` reads on until the walk leaves the part. */
  readonly last: number
}

/** Every step of a walk, read until it leaves the part. */
const EVERY_STEP: WalkSteps = { first: 1, last: Number.POSITIVE_INFINITY }

/** A part has a few dozen stops at the most: the bound ends a walk that never leaves the part. */
const MOST_STEPS = 80

/**
 * Waits for the frame the browser draws next, and the one after it, so that what a move of the focus scrolls has been
 * scrolled: WebKit scrolls a focused control into view in the next rendering of the page and not in the task of the key.
 *
 * {@link readSteps} calls it after each Tab it reads, and {@link tabPast} once after the Tabs it presses.
 *
 * @param page - The page.
 */
async function twoFrames(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
  })
}

/**
 * Says whether the focus stands inside the part.
 *
 * Runs in the page, called by {@link tabPast} after each Tab it presses.
 *
 * @param scope - A selector for the part.
 * @returns Whether the part holds the focused element.
 */
function holdsFocusIn(scope: string): boolean {
  return (
    document.querySelector(scope)?.contains(document.activeElement) ?? false
  )
}

/**
 * Presses Tab past the steps before the first one a share of a walk reads, and reads none of them: the same keys bring
 * the focus to the same stop as a whole walk does, and the frames each step would wait for are waited for once, after
 * the last, so that the share's first step finds the part as the whole walk found it. A Tab is only a key and a look at
 * where the focus went; the frames are what each step read costs.
 *
 * {@link ringCutsOf} calls it before {@link readSteps}.
 *
 * @param page - The page, its focus on the marker before the part.
 * @param scope - A selector for the part.
 * @param steps - How many Tabs to press; none for a walk read from its first step.
 * @throws When the walk leaves the part before the share's first step, where a Tab more would bring the focus round to
 * the part again: the share would read no stop of its own.
 */
async function tabPast(
  page: Page,
  scope: string,
  steps: number,
): Promise<void> {
  // Each step the share does not read
  for (let step = 1; step <= steps; step += 1) {
    await pressTab(page)
    // A walk that leaves the part before the share's first step leaves the share nothing to read
    if (!(await page.evaluate(holdsFocusIn, scope))) {
      throw new Error(
        `The walk of ${scope} left the part at step ${String(step)}, before step ${String(steps + 1)}, the share's first: the share would read no stop.`,
      )
    }
  }
  // The frames that the steps passed would each have waited for, once
  if (steps > 0) {
    await twoFrames(page)
  }
}

/**
 * Presses Tab through the steps of a walk that a test reads and judges the rings at each ({@link cutsAround}), up to the
 * last step or until the walk leaves the part.
 *
 * {@link ringCutsOf} calls it once the focus stands before the first step it reads.
 *
 * @param page - The page.
 * @param scope - A selector for the part.
 * @param steps - The steps to read.
 * @returns The cuts of the steps read, and how many stops of the part they were.
 */
async function readSteps(
  page: Page,
  scope: string,
  steps: WalkSteps,
): Promise<{ readonly cuts: RingCut[]; readonly stops: number }> {
  const cuts: RingCut[] = []
  let stops = 0
  // Each step read, up to the last or to the bound of a walk that never leaves the part
  for (
    let step = steps.first;
    step <= Math.min(steps.last, MOST_STEPS);
    step += 1
  ) {
    await pressTab(page)
    // The rings are read in the frame the browser draws once the focus has moved, and the one after it: WebKit scrolls
    // a focused control into view in the next rendering of the page and not in the task of the key, and a read between
    // the two found the Rest window of sticky-headings still scrolled to the stop before, its button cut by 5.78px at
    // the window's foot (iPad, #853)
    await twoFrames(page)
    const readings = await page.evaluate(readElementsOf, scope)
    // The part holds the focus while its own reading says so; once it does not, the walk is over
    if (!readings[0]?.holdsFocus) {
      break
    }
    cuts.push(...cutsAround(readings))
    stops += 1
  }
  return { cuts, stops }
}

/**
 * Presses Tab through the stops inside one part of a page and reports each focus ring that an ancestor's `overflow`
 * cuts: the ring's box (the box of what draws the outline, grown by its width and offset) against the padding box of
 * every ancestor that clips. A ring that is not drawn (a check box that is only a hit area, at `opacity: 0`) is no ring,
 * and the ring of the label that wraps it is the one measured.
 *
 * It exists because a static specimen draws its rings with `outline`, which an `overflow: hidden` window cuts when the
 * ring stands outside a control that runs to the window's edge. Called by the specs of the static specimens
 * (`settings.spec.ts`, `dashboard.spec.ts`, `recurring-event.spec.ts`).
 *
 * A walk of many stops may be read in shares, each a test of its own: each step read waits for two frames, which at
 * 1280 px on CI's iPhone cost the Rest window of sticky-headings up to 24.9 s of its test's 30 s (#1061). A share walks
 * from the part's first stop like a whole walk, by the same Tabs, and reads only its own steps ({@link tabPast}).
 *
 * @param page - The specimen page, with its fragment on it.
 * @param scope - A selector for the part to Tab through (`.cell.wide`, the Rest card, or `.phone`).
 * @param steps - The steps to read; every step when it is left out.
 * @returns One entry for each stop whose ring is cut by more than half a pixel; none when no ring is cut.
 * @throws When a share whose first step is not the first reads no stop: the walk left the part before that step or at
 * it ({@link tabPast}), and the share would pass on nothing.
 *
 * @example
 * ```ts
 * expect(await ringCutsOf(page, '.cell.wide')).toEqual([])
 * expect(await ringCutsOf(page, '.cell.wide', { first: 6, last: 10 })).toEqual([])
 * ```
 */
export async function ringCutsOf(
  page: Page,
  scope: string,
  steps: WalkSteps = EVERY_STEP,
): Promise<RingCut[]> {
  // The focus starts before the part, so that the first Tab lands on its first stop
  await page.evaluate((scopeSelector) => {
    const marker = document.createElement('span')
    marker.tabIndex = 0
    marker.dataset.ringStart = ''
    document.querySelector(scopeSelector)?.prepend(marker)
    marker.focus()
  }, scope)
  await tabPast(page, scope, steps.first - 1)
  const { cuts, stops } = await readSteps(page, scope, steps)
  await page.evaluate(() => {
    document.querySelector('[data-ring-start]')?.remove()
  })
  // A share that reads no stop would pass on nothing
  if (stops === 0 && steps.first > 1) {
    throw new Error(
      `The walk of ${scope} left the part at step ${String(steps.first)}, the share's first: the share read no stop.`,
    )
  }
  return cuts
}

/**
 * Reads every top-level rule of the specimen's own `<style>` and names the ones that hold a `:hover` outside
 * `@media (hover: hover)`: on a touch screen a browser keeps `:hover` on the control that was tapped, so a hover that
 * is not under the media query stays lit after a tap.
 *
 * Called by the specs of the static specimens.
 *
 * @param page - The specimen page, with its fragment on it.
 * @returns The start of the text of each such rule; none when every hover answers a pointer only.
 *
 * @example
 * ```ts
 * expect(await hoverRulesOutsideMedia(page)).toEqual([])
 * ```
 */
export async function hoverRulesOutsideMedia(page: Page): Promise<string[]> {
  const rules = await page.evaluate(() =>
    Array.from(
      document.querySelector<HTMLStyleElement>('.static-specimen style')?.sheet
        ?.cssRules ?? [],
      (rule) => rule.cssText,
    ),
  )
  return rules
    .filter(
      (text) =>
        text.includes(':hover') && !text.startsWith('@media (hover: hover)'),
    )
    .map((text) => text.slice(0, 80))
}

/** The transition of one element, as the browser computes it. */
interface Transition {
  /** `transition-property`, a list as the browser writes it. */
  readonly property: string
  /** `transition-duration`, a list as the browser writes it. */
  readonly duration: string
}

/**
 * Reads the computed transition of the first element a selector finds, or of its pseudo-element.
 *
 * Called by the specs of the static specimens, once under `no-preference` and once under `reduce`.
 *
 * @param page - The specimen page, with its fragment on it.
 * @param selector - The element.
 * @param pseudo - `::before`, `::after` or `::details-content`, to read the pseudo-element instead.
 * @returns The element's `transition-property` and `transition-duration`.
 *
 * @example
 * ```ts
 * await transitionOf(page, '.swt', '::before') // => { property: 'transform, background-color', duration: '0.2s, 0.15s' }
 * ```
 */
export async function transitionOf(
  page: Page,
  selector: string,
  pseudo?: string,
): Promise<Transition> {
  return page.evaluate(
    ({ selector: query, pseudo: pseudoElement }) => {
      const element = document.querySelector(query)
      // A selector that finds no element is a fault of the test, not of the page
      if (!element) {
        throw new Error(`No element for ${query}`)
      }
      const style = getComputedStyle(element, pseudoElement)
      return {
        property: style.transitionProperty,
        duration: style.transitionDuration,
      }
    },
    { selector, pseudo },
  )
}

/**
 * Presses an element with the script's own `click()` and, in the same task, names the transitions that the press
 * started on the page (`transform`, `background-color`, and so on). A transition that was already running before the
 * press (an earlier choice still fading) is left out.
 *
 * Reading in the same task is what makes it exact: a transition starts on the style recalculation after the change,
 * which `getAnimations()` forces, and none is half-way or finished yet. The transitions of a `::details-content`
 * pseudo-element are not listed by the browser: {@link opacityFramesAfterClick} reads those. Called by the specs of
 * the static specimens to show that a state change moves, and that it does not under `reduce`.
 *
 * @param page - The specimen page, with its fragment on it.
 * @param selector - The control to press: a switch, a tab, a segment or a heading.
 * @returns The names of the started transitions (`transform`), without repeats, in alphabetical order; none when the
 * change was instant. A shorthand such as `border-color` is listed by its four sides.
 *
 * @example
 * ```ts
 * await startedTransitionsAfterClick(page, '.swt') // => ['background-color', 'border-bottom-color', ..., 'transform']
 * ```
 */
export async function startedTransitionsAfterClick(
  page: Page,
  selector: string,
): Promise<string[]> {
  return page.evaluate((query) => {
    const control = document.querySelector<HTMLElement>(query)
    // A selector that finds no control is a fault of the test, not of the page
    if (!control) {
      throw new Error(`No element for ${query}`)
    }
    const runningBefore = new Set(document.getAnimations())
    control.click()
    const names = new Set<string>()
    // Each animation the page runs
    for (const animation of document.getAnimations()) {
      // Only a transition that the press started is a change of state that moves
      if (animation instanceof CSSTransition && !runningBefore.has(animation)) {
        names.add(animation.transitionProperty)
      }
    }
    return Array.from(names).sort()
  }, selector)
}

/**
 * Presses a heading and reads, frame by frame, the opacity of the `::details-content` of its `<details>`: the fade of
 * the section's rows as it opens or closes. The browser does not list that transition among the page's animations, so
 * the frames are the way to see it.
 *
 * Called by the specs of the static specimens that fold, once to open a section and once to close it.
 *
 * @param page - The specimen page, with its fragment on it.
 * @param headingSelector - The `<summary>` to press.
 * @returns The opacity at each of the next 24 frames: a ramp between 0 and 1 where the section fades, 1 (or 0, closing)
 * at every frame where it does not.
 *
 * @example
 * ```ts
 * await opacityFramesAfterClick(page, '.dsec:nth-of-type(2) .dsum') // => [0, 0.13, 0.26, ..., 1]
 * ```
 */
export async function opacityFramesAfterClick(
  page: Page,
  headingSelector: string,
): Promise<number[]> {
  return page.evaluate(async (query) => {
    const heading = document.querySelector<HTMLElement>(query)
    const details = heading?.closest('details')
    // A heading outside a details is a fault of the test, not of the page
    if (!heading || !details) {
      throw new Error(`No details heading for ${query}`)
    }
    heading.click()
    const frames: number[] = []
    // A fade lasts 200 ms, about a dozen frames; two dozen show where it ends
    for (let frame = 0; frame < 24; frame += 1) {
      await new Promise((done) => requestAnimationFrame(done))
      frames.push(
        Number(getComputedStyle(details, '::details-content').opacity),
      )
    }
    return frames
  }, headingSelector)
}
