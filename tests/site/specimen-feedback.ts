import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  HELD_HOVER_CLASS,
  HELD_PRESS_CLASSES,
  PICTURE_SELECTOR,
} from '../../lib/held-states.ts'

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

/**
 * The least share of the hover's distance from rest that a press, live or held, stands from rest ({@link colourDistanceOf}),
 * the measure of `DESIGN.md`, "Every control answers a mouse" (#769). A press drawn on the hover's look, as a live press
 * is, since the pointer that presses also hovers, stands a third to a half as far as the hover or further; one drawn on
 * rest's look, `brightness(0.82)` on a dark control with no fill of its own, stands a tenth as far and looks like rest.
 */
const PRESS_SHARE_OF_HOVER = 0.25

/** What the page says of one control, in the order of the page. */
interface ControlFound {
  /** The control's `data-probe` mark: its place in the page's order. */
  readonly index: number
  /** The control as a line to read: its tag, id, first classes and the words it carries. */
  readonly name: string
}

/** An element the walk marked: a control (`data-probe`) or a held press (`data-held-press`), by its number. */
interface MarkedElement {
  /** The attribute that marks it. */
  readonly mark: 'data-probe' | 'data-held-press'
  /** Its number in the page's order. */
  readonly index: number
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
    const reactProps: unknown =
      reactPropsKey === undefined
        ? undefined
        : Reflect.get(control, reactPropsKey)
    return (
      typeof reactProps === 'object' &&
      reactProps !== null &&
      typeof Reflect.get(reactProps, 'onClick') === 'function'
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
 * A held press is a picture, `inert`, which the browser's hit test passes through: it is reached when no box clips its
 * centre away, and its pictures are taken where it stands.
 *
 * @param target - The mark the walk gave the element (`data-probe` for a control, `data-held-press` for a held press)
 * and its number.
 * @returns Where the element stands, and whether its centre shows it.
 *
 * @example
 * ```ts
 * const place = await page.evaluate(placeOf, { mark: 'data-probe', index: 3 }) // => { box: { x: 120, y: 340, width: 96, height: 40 }, isReached: true }
 * ```
 */
function placeOf(target: MarkedElement): ControlPlace {
  const control = document.querySelector(
    `[${target.mark}="${String(target.index)}"]`,
  )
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
      !isCentreClipped() &&
      (target.mark === 'data-held-press' ||
        (hit !== null &&
          (drawn.contains(hit) ||
            hit.contains(drawn) ||
            control.contains(hit)))),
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

/**
 * How far apart two pictures of one box look: the mean, over their pixels, of each pixel's difference of colour in
 * OKLab (the distance between the two colours, 0 for the same colour and 100 for black against white). A press that only
 * dims a thin border and the words of a dark control moves a few pixels and leaves its ground as it was; a press that
 * darkens a fill, or draws the hover's fill darker on a control with no fill of its own, moves every pixel of the fill.
 * OKLab and not lightness alone: a bar that turns from blue to grey under the press moves its colour more than its
 * lightness, and a reader sees it.
 *
 * The pictures are decoded and compared in the page, which every engine can do, so that no image library is needed and
 * no pixel crosses the wire.
 *
 * @param page - The page, used to decode the pictures.
 * @param first - One picture's PNG.
 * @param second - The other picture's PNG, of the same box.
 * @returns The mean difference of colour, from 0 (the same picture) to 100 (black against white everywhere).
 *
 * @example
 * ```ts
 * await colourDistanceOf(page, pressed, rest) // => 9.6
 * ```
 */
async function colourDistanceOf(
  page: Page,
  first: Buffer,
  second: Buffer,
): Promise<number> {
  return page.evaluate(
    async (pictures: {
      readonly first: string
      readonly second: string
    }): Promise<number> => {
      /**
       * Decodes a PNG into its pixels with the page's own decoder.
       *
       * @param encoded - The PNG in base 64.
       * @returns The picture's pixels.
       */
      const pixelsOf = async (encoded: string): Promise<ImageData> => {
        const bitmap = await createImageBitmap(
          await (await fetch(`data:image/png;base64,${encoded}`)).blob(),
        )
        const context = new OffscreenCanvas(
          bitmap.width,
          bitmap.height,
        ).getContext('2d')
        // A page that cannot draw a canvas cannot be read
        if (context === null) {
          throw new Error('no canvas context')
        }
        context.drawImage(bitmap, 0, 0)
        return context.getImageData(0, 0, bitmap.width, bitmap.height)
      }
      /**
       * Turns one sRGB channel into its linear light.
       *
       * @param channel - The channel, 0 to 255.
       * @returns Its linear light, 0 to 1.
       */
      const linearOf = (channel: number): number => {
        const value = channel / 255
        return value <= 0.040_45
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4
      }
      /**
       * Gives the OKLab colour of the pixel that starts at an offset, each part times 100.
       *
       * @param data - The pixels.
       * @param offset - The pixel's first channel.
       * @returns Its lightness and its two axes of colour.
       */
      const oklabAt = (
        data: Uint8ClampedArray,
        offset: number,
      ): readonly [number, number, number] => {
        const red = linearOf(data[offset] ?? 0)
        const green = linearOf(data[offset + 1] ?? 0)
        const blue = linearOf(data[offset + 2] ?? 0)
        const long = Math.cbrt(
          0.412_221_470_8 * red +
            0.536_332_536_3 * green +
            0.051_445_992_9 * blue,
        )
        const middle = Math.cbrt(
          0.211_903_498_2 * red +
            0.680_699_545_1 * green +
            0.107_396_956_6 * blue,
        )
        const short = Math.cbrt(
          0.088_302_461_9 * red +
            0.281_718_837_6 * green +
            0.629_978_700_5 * blue,
        )
        return [
          100 *
            (0.210_454_255_3 * long +
              0.793_617_785 * middle -
              0.004_072_046_8 * short),
          100 *
            (1.977_998_495_1 * long -
              2.428_592_205 * middle +
              0.450_593_709_9 * short),
          100 *
            (0.025_904_037_1 * long +
              0.782_771_766_2 * middle -
              0.808_675_766 * short),
        ]
      }
      const [one, other] = await Promise.all([
        pixelsOf(pictures.first),
        pixelsOf(pictures.second),
      ])
      const width = Math.min(one.width, other.width)
      const height = Math.min(one.height, other.height)
      // An empty picture holds no difference
      if (width === 0 || height === 0) {
        return 0
      }
      let total = 0
      // Each pixel of the box the two pictures share, row by row
      for (let row = 0; row < height; row += 1) {
        // Each pixel of the row
        for (let column = 0; column < width; column += 1) {
          const [lightness, greenRed, blueYellow] = oklabAt(
            one.data,
            (row * one.width + column) * 4,
          )
          const [otherLightness, otherGreenRed, otherBlueYellow] = oklabAt(
            other.data,
            (row * other.width + column) * 4,
          )
          total += Math.hypot(
            lightness - otherLightness,
            greenRed - otherGreenRed,
            blueYellow - otherBlueYellow,
          )
        }
      }
      return total / (width * height)
    },
    { first: first.toString('base64'), second: second.toString('base64') },
  )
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
  /** How far the pressed picture stands from the one at rest ({@link colourDistanceOf}). */
  readonly pressFromRest: number
  /** How far the hovered picture stands from the one at rest. */
  readonly hoverFromRest: number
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
  const { box, isReached } = await page.evaluate(placeOf, {
    mark: 'data-probe',
    index: control.index,
  } satisfies MarkedElement)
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
  const pressFromRest = await colourDistanceOf(page, pressed, rest)
  const hoverFromRest = await colourDistanceOf(page, hovered, rest)
  return {
    control,
    hasHover: !rest.equals(hovered),
    hasPress,
    pressIsLighter,
    pressFromRest,
    hoverFromRest,
  }
}

/**
 * Marks every held press of the page with `data-held-press` and names each: the outermost element that holds a press on
 * by a class ({@link HELD_PRESS_CLASSES}), drawn at a size a reader sees. A held press inside another is part of that
 * one's picture.
 *
 * It runs in the page.
 *
 * @param search - The most held presses to mark, and the selector of a held press.
 * @returns The held presses found, in the order of the page.
 *
 * @example
 * ```ts
 * await page.evaluate(findHeldPresses, { limit: 80, presses: '.is-active, .is-pressed, .is-press' }) // => [{ index: 0, name: 'span.b.p.is-pressed' }]
 * ```
 */
function findHeldPresses(search: {
  readonly limit: number
  readonly presses: string
}): ControlFound[] {
  const found: ControlFound[] = []
  // Each element that holds a press on, in the order of the page
  for (const held of document.querySelectorAll(search.presses)) {
    const { width, height } = held.getBoundingClientRect()
    // A press inside another held press, a speck and a hidden one are no picture of their own
    if (
      held.parentElement?.closest(search.presses) === null &&
      width >= 6 &&
      height >= 6 &&
      held.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    ) {
      held.setAttribute('data-held-press', String(found.length))
      const words = held.textContent.replaceAll(/\s+/gu, ' ').trim()
      found.push({
        index: found.length,
        name: `${held.localName}.${[...held.classList].join('.')} "${words.slice(0, 24)}"`,
      })
    }
    // A page with more held presses than the walk can take is cut
    if (found.length >= search.limit) {
      break
    }
  }
  return found
}

/** The look {@link holdPress} gives a held press, and what it needs to know to give it. */
interface HeldLook {
  /** The held press's `data-held-press` mark. */
  readonly index: number
  /** The classes that hold a press on. */
  readonly presses: readonly string[]
  /** The class that holds a hover on. */
  readonly hover: string
  /** As it is held, with its press taken off, or with the held hover in the press's place. */
  readonly look: 'press' | 'rest' | 'hover'
}

/**
 * Shows a held press in one of three looks where it stands: as it is held (`press`), with its press classes taken off
 * it and off every press it holds (`rest`), or with each press class swapped for the held hover class (`hover`), the
 * look a specimen holds for the same control under the pointer. The classes taken off are kept in `data-held-classes`
 * and put back for `press`.
 *
 * It runs in the page.
 *
 * @param target - The held press's `data-held-press` mark, the press classes, the held hover class and the look.
 *
 * @example
 * ```ts
 * await page.evaluate(holdPress, { index: 0, presses: ['is-active', 'is-pressed', 'is-press'], hover: 'is-hover', look: 'rest' })
 * ```
 */
function holdPress(target: HeldLook): void {
  const held = document.querySelector(
    `[data-held-press="${String(target.index)}"]`,
  )
  // A held press that left the page has nothing to change
  if (held === null) {
    return
  }
  const parts = [held, ...held.querySelectorAll('*')]
  // Each part of the picture: back to its press first, then to the look asked for
  for (const part of parts) {
    const kept = part.getAttribute('data-held-classes')
    // A part that lost its press classes takes them back, and loses the hover it was lent
    if (kept !== null) {
      part.classList.add(...kept.split(' '))
      part.removeAttribute('data-held-classes')
      // Only a hover the walk lent is taken away
      if (part.hasAttribute('data-held-hover')) {
        part.classList.remove(target.hover)
        part.removeAttribute('data-held-hover')
      }
    }
    const pressing = target.presses.filter((name) =>
      part.classList.contains(name),
    )
    // Only a part that holds a press changes, and only for a look other than the press
    if (target.look !== 'press' && pressing.length > 0) {
      part.setAttribute('data-held-classes', pressing.join(' '))
      part.classList.remove(...pressing)
      // The hover look lends the part the held hover class, unless it holds one already
      if (target.look === 'hover' && !part.classList.contains(target.hover)) {
        part.classList.add(target.hover)
        part.setAttribute('data-held-hover', '')
      }
    }
  }
}

/** What a held press shows: how far it stands from the same element with its press taken off. */
interface HeldPressAnswer {
  /** The held press. */
  readonly held: ControlFound
  /** How far the held press stands from the same element at rest ({@link colourDistanceOf}). */
  readonly pressFromRest: number
  /** How far the same element with the held hover class in place of its press stands from rest. */
  readonly hoverFromRest: number
}

/**
 * Takes the picture of a held press, and of the same element with its press classes off, with the mouse away from it.
 *
 * @param page - The page, with the reader's reduced motion on.
 * @param held - The held press.
 * @returns How far the press stands from rest, or undefined when a clipping box hides it.
 */
async function heldPressAnswerOf(
  page: Page,
  held: ControlFound,
): Promise<HeldPressAnswer | undefined> {
  const { box, isReached } = await page.evaluate(placeOf, {
    mark: 'data-held-press',
    index: held.index,
  } satisfies MarkedElement)
  // A held press that a clipping box hides has no picture to judge
  if (!isReached) {
    return undefined
  }
  await page.mouse.move(2, 2)
  const pressed = await pictureOf(page, box)
  const classes = {
    index: held.index,
    presses: [...HELD_PRESS_CLASSES],
    hover: HELD_HOVER_CLASS,
  }
  await page.evaluate(holdPress, {
    ...classes,
    look: 'rest',
  } satisfies HeldLook)
  const rest = await pictureOf(page, box)
  await page.evaluate(holdPress, {
    ...classes,
    look: 'hover',
  } satisfies HeldLook)
  const hovered = await pictureOf(page, box)
  await page.evaluate(holdPress, {
    ...classes,
    look: 'press',
  } satisfies HeldLook)
  const pressFromRest = await colourDistanceOf(page, pressed, rest)
  const hoverFromRest = await colourDistanceOf(page, hovered, rest)
  return { held, pressFromRest, hoverFromRest }
}

/**
 * Turns what a control did into the lines that name its faults, reading its transitions for a reader who welcomes motion.
 *
 * @param page - The page, with motion welcome.
 * @param answer - What the control did.
 * @returns One line for each fault: no hover, a press like the hover or like rest, a press lighter than its hover, a hover that snaps.
 */
async function faultsOf(page: Page, answer: ControlAnswer): Promise<string[]> {
  const {
    control,
    hasHover,
    hasPress,
    pressIsLighter,
    pressFromRest,
    hoverFromRest,
  } = answer
  const faults: string[] = []
  // A hover that shows nothing is the first way to answer wrongly
  if (!hasHover) {
    faults.push(`${control.name}: it shows no hover`)
  }
  // A press that looks like the hover, or like rest, is the second
  if (!hasPress) {
    faults.push(`${control.name}: its press looks like its hover or like rest`)
  }
  // A press drawn on rest's look, a dimmed border and dimmed words, looks like rest
  if (hasPress && pressFromRest < PRESS_SHARE_OF_HOVER * hoverFromRest) {
    faults.push(
      `${control.name}: its press looks like rest, ${pressFromRest.toFixed(1)} from it where its hover stands ${hoverFromRest.toFixed(1)}`,
    )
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
 * Lists the held presses of the open page that look like rest: each is pictured as it is held, at rest and with the
 * held hover in place of its press, and a press that stands nearer rest than its rule allows is a line.
 *
 * @param page - The page, open, with the reader's reduced motion on.
 * @returns One line for each held press that looks like rest.
 */
async function heldPressProblemsOf(page: Page): Promise<string[]> {
  const heldPresses = await page.evaluate(findHeldPresses, {
    limit: MOST_CONTROLS,
    presses: HELD_PRESS_CLASSES.map((name) => `.${name}`).join(', '),
  })
  const problems: string[] = []
  // Each held press in turn: as it is held, at rest and hovered
  for (const held of heldPresses) {
    const answer = await heldPressAnswerOf(page, held)
    // A held press drawn on rest's look, beside the hover its specimen holds for the same control, looks like rest
    if (
      answer !== undefined &&
      answer.pressFromRest < PRESS_SHARE_OF_HOVER * answer.hoverFromRest
    ) {
      problems.push(
        `${held.name}: its held press looks like rest, ${answer.pressFromRest.toFixed(1)} from it where its held hover stands ${answer.hoverFromRest.toFixed(1)}`,
      )
    }
  }
  return problems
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
  const problems = await heldPressProblemsOf(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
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
