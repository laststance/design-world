import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

import { PICTURE_SELECTOR } from '../../lib/held-states.ts'

import { meanLuminanceOfPng } from './painted-picture.ts'

/**
 * A specimen's controls answer a reader the way the site's own do (`DESIGN.md`, "Specimens: feedback, motion and
 * states"): with a mouse every operable control shows a hover, a press unlike its hover and unlike rest, and eases
 * between them for a reader who welcomes motion. The spec (`specimen-feedback.spec.ts`) and a script that checks one specimen call this module: it moves a mouse over every control of every specimen page,
 * takes a picture of the control at rest, hovered and pressed, and reads the transitions it computes.
 */

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** The most controls of one page that the test moves a mouse over: the largest specimen has 60, a page with more is cut. */
const MOST_CONTROLS = 80

/** How far round a control the picture reaches, so that a ring or a shadow that the state draws is in it. */
const PICTURE_MARGIN_PX = 4

/** The time a state is given to be drawn after the mouse moved, in ms: with a reader's reduced motion nothing eases. */
const SETTLE_MS = 30

/** What the page says of one control, in the order of the page. */
interface ControlFound {
  /** The control's `data-probe` mark: its place in the page's order. */
  readonly index: number
  /** The control as a line to read: its tag, id, first classes and the words it carries. */
  readonly name: string
}

/** Where a control stands once the page has scrolled it into the middle of the window. */
interface ControlPlace {
  /** The box that draws the control: its own, or its label's for a check box or radio. */
  readonly box: {
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
  }
  /** Whether the control's centre shows the control (or what draws it): nothing lies over it. */
  readonly isReached: boolean
}

/**
 * Marks every operable control of the page with `data-probe`, so that the test can find it again, and says where each
 * stands. A control is operable when a reader can press it: a button, a link with an address, a summary, an ARIA
 * widget that takes a press, and a check box or radio (drawn by its label). A picture is no control:
 * a copy of a state held on by a class, a disabled or inert control, and what stands in `aria-hidden` are left out.
 *
 * It runs in the page.
 *
 * @param search - The most controls to mark, and the selector of what is a picture and no control
 * ({@link PICTURE_SELECTOR}: it is read in the test, since a function that runs in the page uses nothing outside itself).
 * @returns The controls found, in the order of the page.
 *
 * @example
 * ```ts
 * const controls = await page.evaluate(findControls, { limit: 80, pictures: PICTURE_SELECTOR }) // => [{ index: 0, name: 'button.btn "Save"' }]
 * ```
 */
function findControls(search: {
  readonly limit: number
  readonly pictures: string
}): ControlFound[] {
  const { limit, pictures } = search
  const operable = [
    'button',
    'a[href]',
    'summary',
    '[role="button"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="menuitemcheckbox"]',
    '[role="menuitemradio"]',
    '[role="option"]',
    '[role="switch"]',
    '[role="radio"]',
    '[role="checkbox"]',
    '[role="link"]',
    '[role="columnheader"]',
    '[role="gridcell"]',
    '[role="row"]',
    '[role="treeitem"]',
    'input[type="checkbox"]',
    'input[type="radio"]',
  ].join(', ')
  const gridRoles = new Set(['columnheader', 'gridcell', 'row', 'treeitem'])
  const choice = 'input[type="checkbox"], input[type="radio"]'
  /**
   * Says whether React attached an `onClick` handler to the element.
   *
   * @param control - The element.
   * @returns Whether its React props carry an `onClick` function.
   */
  const hasReactClick = (control: Element): boolean => {
    const reactPropsKey = Object.keys(control).find((key) =>
      key.startsWith('__reactProps$'),
    )
    const reactProps =
      reactPropsKey === undefined
        ? undefined
        : (control as unknown as Record<string, unknown>)[reactPropsKey]
    return (
      typeof reactProps === 'object' &&
      reactProps !== null &&
      typeof (reactProps as Record<string, unknown>).onClick === 'function'
    )
  }
  /**
   * Says whether a grid role element takes a press: a sort header, a selectable row or cell, a tree item, or one
   * with a click handler or pointer cursor. Plain static table rows and headers are left out.
   *
   * @param control - The element.
   * @returns Whether it is an interactive grid control.
   */
  const isInteractiveGridPart = (control: Element): boolean => {
    const role = control.getAttribute('role')
    // Non-grid controls are always interactive
    if (role === null || !gridRoles.has(role)) {
      return true
    }
    return (
      role === 'treeitem' ||
      control.matches('[onclick], [aria-sort], [aria-selected][tabindex]') ||
      hasReactClick(control) ||
      getComputedStyle(control).cursor === 'pointer'
    )
  }
  /**
   * Finds the element that draws a control: a check box or radio is drawn by its label, the label is what a reader sees
   * light up and sink.
   *
   * @param control - The element.
   * @returns The element whose box a reader sees.
   */
  const drawnBy = (control: Element): Element =>
    control.matches(choice) ? (control.closest('label') ?? control) : control
  /**
   * Says whether a reader can press an element: it is no picture, is not disabled and takes a pointer. A check box or
   * radio that a label draws is hidden with `pointer-events: none` (`.sp input.vh`) and the label takes the pointer, so
   * the pointer is read on the element that draws it: the walk once asked the hidden input and passed every lit tile.
   *
   * @param control - The element.
   * @returns Whether it is the reader's.
   */
  const isPressable = (control: Element): boolean =>
    control.closest(pictures) === null &&
    !control.matches(':disabled') &&
    control.getAttribute('aria-disabled') !== 'true' &&
    getComputedStyle(drawnBy(control)).pointerEvents !== 'none'
  /**
   * Says whether a check box or radio is the browser's own, with no label round it: it answers a mouse in the
   * browser's way, which CSS cannot ease.
   *
   * @param control - The element.
   * @returns Whether it is.
   */
  const isBrowserDrawn = (control: Element): boolean =>
    control.matches(choice) &&
    control.closest('label') === null &&
    getComputedStyle(control).appearance !== 'none'
  /**
   * Says whether an element is drawn at a size that can be pressed: not a speck, not hidden.
   *
   * @param drawn - The element that draws a control.
   * @returns Whether it can be pressed.
   */
  const isBigEnough = (drawn: Element): boolean => {
    const { width, height } = drawn.getBoundingClientRect()
    return (
      width >= 6 &&
      height >= 6 &&
      drawn.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
  }
  /**
   * Names a control by its tag, id, first classes and the start of its words.
   *
   * @param control - The element.
   * @returns The name.
   */
  const nameOf = (control: Element): string => {
    const classes =
      typeof control.className === 'string'
        ? control.className.trim().split(/\s+/u).slice(0, 3).join('.')
        : ''
    const words = (control.getAttribute('aria-label') ?? control.textContent)
      .replaceAll(/\s+/gu, ' ')
      .trim()
      .slice(0, 24)
    return `${control.localName}${control.id === '' ? '' : `#${control.id}`}${classes === '' ? '' : `.${classes}`} "${words}"`
  }
  const found: ControlFound[] = []
  // Each element a reader could press, in the order of the page
  for (const control of document.querySelectorAll(operable)) {
    // A picture, a disabled control, one that takes no pointer, a non-interactive grid part, the browser's own box, a speck and a hidden one are no controls of the reader's
    if (
      isPressable(control) &&
      isInteractiveGridPart(control) &&
      !isBrowserDrawn(control) &&
      isBigEnough(drawnBy(control))
    ) {
      control.setAttribute('data-probe', String(found.length))
      found.push({ index: found.length, name: nameOf(control) })
    }
    // A page with more controls than the test can take is cut, not walked for ever
    if (found.length >= limit) {
      break
    }
  }
  return found
}

/**
 * Scrolls a marked control to the middle of the window and says where it stands, and whether anything lies over its
 * centre. Each control is placed on its own, just before the mouse goes to it: the page scrolls to the next control,
 * and a box read before that is no longer where the control is.
 *
 * It runs in the page.
 *
 * @param index - The control's `data-probe` mark.
 * @returns Where the control stands, and whether its centre shows it.
 *
 * @example
 * ```ts
 * const place = await page.evaluate(placeOf, 3) // => { box: { x: 120, y: 340, width: 96, height: 40 }, isReached: true }
 * ```
 */
function placeOf(index: number): ControlPlace {
  const control = document.querySelector(`[data-probe="${String(index)}"]`)
  // A control that left the page stands nowhere
  if (control === null) {
    return { box: { x: 0, y: 0, width: 0, height: 0 }, isReached: false }
  }
  const drawn = control.matches('input[type="checkbox"], input[type="radio"]')
    ? (control.closest('label') ?? control)
    : control
  drawn.scrollIntoView({ block: 'center', inline: 'center' })
  const { left, top, width, height } = drawn.getBoundingClientRect()
  const centreX = left + width / 2
  const centreY = top + height / 2
  const hit = document.elementFromPoint(centreX, centreY)
  /**
   * Says whether a box that clips its content (a window onto a wheel of rows, a scroller) lies between the control and
   * its centre: a row scrolled out of its window is no place for a mouse, whatever the page holds there.
   *
   * @returns Whether an ancestor clips the centre of the control away.
   */
  const isCentreClipped = (): boolean => {
    // Each ancestor, nearest first
    for (
      let ancestor = drawn.parentElement;
      ancestor !== null;
      ancestor = ancestor.parentElement
    ) {
      const style = getComputedStyle(ancestor)
      // Only a box that clips or scrolls its content hides what lies outside it
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        const box = ancestor.getBoundingClientRect()
        // The centre lies outside that box: the box cuts the control away
        if (
          centreX < box.left ||
          centreX > box.right ||
          centreY < box.top ||
          centreY > box.bottom
        ) {
          return true
        }
      }
    }
    return false
  }
  return {
    box: { x: left, y: top, width, height },
    isReached:
      hit !== null &&
      !isCentreClipped() &&
      (drawn.contains(hit) || hit.contains(drawn) || control.contains(hit)),
  }
}

/**
 * Says whether a marked control is still on the page: a list that loads its next batch as its end comes into view
 * (Infinite scroll) replaces its Load more button with placeholder rows the moment the walk scrolls it into view, and
 * what is gone shows no hover to judge.
 *
 * It runs in the page.
 *
 * @param index - The control's `data-probe` mark.
 * @returns Whether the control is still in the document.
 *
 * @example
 * ```ts
 * const isThere = await page.evaluate(isOnPage, 3) // => true
 * ```
 */
function isOnPage(index: number): boolean {
  return document.querySelector(`[data-probe="${String(index)}"]`) !== null
}

/**
 * Says whether a control, or anything inside it, eases a change over a transition that has a time.
 *
 * It runs in the page.
 *
 * @param index - The control's `data-probe` mark.
 * @returns Whether the control eases.
 */
function easesOver(index: number): boolean {
  const control = document.querySelector(`[data-probe="${String(index)}"]`)
  // A control that left the page eases nothing
  if (control === null) {
    return false
  }
  const drawn = control.matches('input[type="checkbox"], input[type="radio"]')
    ? (control.closest('label') ?? control)
    : control
  return [drawn, ...drawn.querySelectorAll('*')].some((element) => {
    const style = getComputedStyle(element)
    return (
      style.transitionProperty !== 'none' &&
      style.transitionDuration
        .split(',')
        .some((duration) => Number.parseFloat(duration) > 0)
    )
  })
}

/**
 * Takes the picture of a control's box with the mouse where it is.
 *
 * @param page - The page.
 * @param box - The control's box.
 * @returns The picture's PNG.
 */
async function pictureOf(
  page: Page,
  box: ControlPlace['box'],
): Promise<Buffer> {
  await page.waitForTimeout(SETTLE_MS)
  return page.screenshot({
    clip: {
      x: Math.max(0, box.x - PICTURE_MARGIN_PX),
      y: Math.max(0, box.y - PICTURE_MARGIN_PX),
      width: Math.min(box.width + 2 * PICTURE_MARGIN_PX, 1280),
      height: Math.min(box.height + 2 * PICTURE_MARGIN_PX, 790),
    },
    animations: 'disabled',
    caret: 'hide',
  })
}

/** What a control did to a mouse: whether it showed a hover and a press darker than the hover and unlike rest. */
interface ControlAnswer {
  /** The control. */
  readonly control: ControlFound
  /** Whether the hovered control looked unlike the one at rest. */
  readonly hasHover: boolean
  /** Whether the pressed control looked unlike the hovered one and unlike the one at rest. */
  readonly hasPress: boolean
  /** Whether the pressed control had a higher mean luminance than the hovered one. */
  readonly pressIsLighter: boolean
}

/**
 * Says whether a marked control currently holds an open popup (`data-popup-open` or `aria-expanded="true"`).
 *
 * It runs in the page. Base UI menu and select triggers open on `mousedown`, so their `pressed` picture is the lit
 * open-trigger state rather than a lighter `:active` press.
 *
 * @param index - The control's `data-probe` mark.
 * @returns Whether the control currently marks a popup as open.
 */
function isPopupOpen(index: number): boolean {
  const control = document.querySelector(`[data-probe="${String(index)}"]`)
  return (
    control !== null &&
    (control.hasAttribute('data-popup-open') ||
      control.getAttribute('aria-expanded') === 'true')
  )
}

/**
 * Moves the mouse to one control, takes its pictures at rest, hovered and pressed, and lets the button go away from it.
 *
 * @param page - The page, with the reader's reduced motion on.
 * @param control - The control to try.
 * @returns What the control did, or undefined when another element lies over it or it left the page on the way.
 */
async function answerOf(
  page: Page,
  control: ControlFound,
): Promise<ControlAnswer | undefined> {
  const { box, isReached } = await page.evaluate(placeOf, control.index)
  // A control that another element lies over cannot be pressed, and a picture of it would say nothing
  if (!isReached) {
    return undefined
  }
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(2, 2)
  const rest = await pictureOf(page, box)
  await page.mouse.move(centre.x, centre.y)
  const hovered = await pictureOf(page, box)
  const wasPopupOpen = await page.evaluate(isPopupOpen, control.index)
  await page.mouse.down()
  const pressed = await pictureOf(page, box)
  const openedPopupOnPress =
    !wasPopupOpen && (await page.evaluate(isPopupOpen, control.index))
  // The button goes up away from the control, so that nothing is clicked
  await page.mouse.move(2, 2)
  await page.mouse.up()
  // A control that left the page while it was walked has no pictures worth comparing
  if (!(await page.evaluate(isOnPage, control.index))) {
    return undefined
  }
  const hasPress = !pressed.equals(hovered) && !pressed.equals(rest)
  const pressIsLighter =
    hasPress &&
    !openedPopupOnPress &&
    (await meanLuminanceOfPng(page, pressed)) >
      (await meanLuminanceOfPng(page, hovered))
  return {
    control,
    hasHover: !rest.equals(hovered),
    hasPress,
    pressIsLighter,
  }
}

/**
 * Turns what a control did into the lines that name its faults, reading its transitions for a reader who welcomes motion.
 *
 * @param page - The page, with motion welcome.
 * @param answer - What the control did.
 * @returns One line for each fault: no hover, a press like the hover or like rest, a press lighter than its hover, a hover that snaps.
 */
async function faultsOf(page: Page, answer: ControlAnswer): Promise<string[]> {
  const { control, hasHover, hasPress, pressIsLighter } = answer
  const faults: string[] = []
  // A hover that shows nothing is the first way to answer wrongly
  if (!hasHover) {
    faults.push(`${control.name}: it shows no hover`)
  }
  // A press that looks like the hover, or like rest, is the second
  if (!hasPress) {
    faults.push(`${control.name}: its press looks like its hover or like rest`)
  }
  // A press that is lighter than its hover reads as a second hover rather than a press
  if (pressIsLighter) {
    faults.push(`${control.name}: its press is lighter than its hover`)
  }
  // Only a control that shows a hover has one to ease, and one that left the page since its pictures (a popup closes while the browser records a trace) has none left to read
  if (
    hasHover &&
    (await page.evaluate(isOnPage, control.index)) &&
    !(await page.evaluate(easesOver, control.index))
  ) {
    faults.push(
      `${control.name}: its hover snaps, with no transition for a reader who welcomes motion`,
    )
  }
  return faults
}

/**
 * Moves a mouse over every operable control of the open page and lists what answers wrongly: no hover, no press, a
 * press that looks like the hover, or a hover that snaps where motion is welcome.
 *
 * Pictures are taken for a reader who asked for less motion, since the hover and the press must show for every
 * reader; the transitions are read for one who welcomes motion. It lets the button go away from the control, so
 * that nothing is clicked and the page stays as it was.
 *
 * @param page - The page, open, with its specimen running.
 * @returns One line for each fault: the control and what it does not do.
 *
 * @example
 * ```ts
 * await feedbackProblemsOf(page) // => ['button.btn "Save draft": its press looks like its hover']
 * ```
 */
export async function feedbackProblemsOf(page: Page): Promise<string[]> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // A specimen that reads the setting (Typewriter, Text scramble, Keyframe) disables its controls once the browser has
  // told it, a frame or two later: the controls are listed after that, so that a control the setting turns off is left
  // out as the picture it has become
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
  })
  const controls = await page.evaluate(findControls, {
    limit: MOST_CONTROLS,
    pictures: PICTURE_SELECTOR,
  })
  const answers: ControlAnswer[] = []
  // Each control in turn: at rest, hovered, pressed
  for (const control of controls) {
    const answer = await answerOf(page, control)
    // A control that could not be tried leaves no answer to judge
    if (answer !== undefined) {
      answers.push(answer)
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const problems: string[] = []
  // With motion welcome each control's eases are read, and each way a control answers wrongly is a line of its own
  for (const answer of answers) {
    problems.push(...(await faultsOf(page, answer)))
  }
  return problems
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 *
 * @example
 * ```ts
 * await openSpecimen(page, '/specimens/button--states')
 * ```
 */
export async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}
