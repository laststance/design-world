import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * A specimen's controls answer a reader the way the site's own do (`DESIGN.md`, "Specimens: feedback, motion and
 * states"): with a mouse every operable control shows a hover, a press unlike its hover and unlike rest, and eases
 * between them for a reader who welcomes motion. This file moves a mouse over every control of every specimen page,
 * takes a picture of the control at rest, hovered and pressed, and reads the transitions it computes.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load, its controls and their pictures. */
const MS_PER_PAGE = 60_000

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
 * @param limit - The most controls to mark.
 * @returns The controls found, in the order of the page.
 *
 * @example
 * ```ts
 * const controls = await page.evaluate(findControls, 80) // => [{ index: 0, name: 'button.btn "Save"' }]
 * ```
 */
function findControls(limit: number): ControlFound[] {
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
    '[role="link"]',
    'input[type="checkbox"]',
    'input[type="radio"]',
  ].join(', ')
  const pictures =
    '[inert], [aria-hidden="true"], .is-hover, .is-focus, .is-active, .is-pressed, .is-drag'
  const found: ControlFound[] = []
  // Each element a reader could press, in the order of the page
  for (const control of document.querySelectorAll(operable)) {
    // A picture, a disabled control, or one that takes no pointer is no control of the reader's
    if (
      control.closest(pictures) !== null ||
      control.matches(':disabled') ||
      control.getAttribute('aria-disabled') === 'true' ||
      getComputedStyle(control).pointerEvents === 'none'
    ) {
      continue
    }
    // A check box or radio is drawn by its label: the label is what a reader sees light up and sink
    const drawn = control.matches('input[type="checkbox"], input[type="radio"]')
      ? (control.closest('label') ?? control)
      : control
    const { width, height } = drawn.getBoundingClientRect()
    // A control that is not drawn, or a speck, cannot be pressed
    if (
      width < 6 ||
      height < 6 ||
      !drawn.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    ) {
      continue
    }
    const classes =
      typeof control.className === 'string'
        ? control.className.trim().split(/\s+/u).slice(0, 3).join('.')
        : ''
    control.setAttribute('data-probe', String(found.length))
    const words = (control.getAttribute('aria-label') ?? control.textContent)
      .replaceAll(/\s+/gu, ' ')
      .trim()
      .slice(0, 24)
    found.push({
      index: found.length,
      name: `${control.localName}${control.id === '' ? '' : `#${control.id}`}${classes === '' ? '' : `.${classes}`} "${words}"`,
    })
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
  const hit = document.elementFromPoint(left + width / 2, top + height / 2)
  return {
    box: { x: left, y: top, width, height },
    isReached:
      hit !== null &&
      (drawn.contains(hit) || hit.contains(drawn) || control.contains(hit)),
  }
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
async function feedbackProblemsOf(page: Page): Promise<string[]> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const controls = await page.evaluate(findControls, MOST_CONTROLS)
  const answers: {
    control: ControlFound
    hasHover: boolean
    hasPress: boolean
  }[] = []
  // Each control in turn: at rest, hovered, pressed
  for (const control of controls) {
    const { box, isReached } = await page.evaluate(placeOf, control.index)
    // A control that another element lies over cannot be pressed, and a picture of it would say nothing
    if (!isReached) {
      continue
    }
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await page.mouse.move(2, 2)
    const rest = await pictureOf(page, box)
    await page.mouse.move(centre.x, centre.y)
    const hovered = await pictureOf(page, box)
    await page.mouse.down()
    const pressed = await pictureOf(page, box)
    // The button goes up away from the control, so that nothing is clicked
    await page.mouse.move(2, 2)
    await page.mouse.up()
    answers.push({
      control,
      hasHover: !rest.equals(hovered),
      hasPress: !pressed.equals(hovered) && !pressed.equals(rest),
    })
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const problems: string[] = []
  // With motion welcome each control's eases are read, and each way a control answers wrongly is a line of its own
  for (const { control, hasHover, hasPress } of answers) {
    // A hover that shows nothing is the first way to answer wrongly
    if (!hasHover) {
      problems.push(`${control.name}: it shows no hover`)
    }
    // A press that looks like the hover, or like rest, is the second
    if (!hasPress) {
      problems.push(
        `${control.name}: its press looks like its hover or like rest`,
      )
    }
    // Only a control that shows a hover has one to ease
    if (hasHover && !(await page.evaluate(easesOver, control.index))) {
      problems.push(
        `${control.name}: its hover snaps, with no transition for a reader who welcomes motion`,
      )
    }
  }
  return problems
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `every operable control of a specimen shows a hover, a press unlike it and an ease, with a mouse (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      await page.setViewportSize({ width: 1280, height: 800 })
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        found.push(
          ...(await feedbackProblemsOf(page)).map(
            (problem) => `${address}, ${problem}`,
          ),
        )
      }

      // Assert
      expect(SPECIMEN_PAGES).toEqual(
        expect.arrayContaining([
          '/specimens/button--states',
          '/specimens/drawer--overlay',
          '/specimens/modal--confirm',
        ]),
      )
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

test(
  'the feedback walk reports a control with no hover, a press that looks like its hover and a hover that snaps, and passes one that answers in all three',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`
    <style>
      body { margin: 24px; font: 16px sans-serif; background: #111; color: #eee; }
      button { margin: 8px; padding: 12px 20px; border: 1px solid #555; background: #222; color: #eee; }
      @media (prefers-reduced-motion: no-preference) {
        #answers, #nopress { transition: background-color 150ms, filter 150ms; }
      }
      @media (hover: hover) {
        #answers:hover, #nopress:hover, #snaps:hover { background: #444; }
      }
      #answers:active { filter: brightness(0.7); }
    </style>
    <button id="answers">Answers</button>
    <button id="mute">Mute</button>
    <button id="nopress">No press</button>
    <button id="snaps">Snaps</button>
    <button class="is-focus" inert id="held">Held on</button>
  `)

    // Act
    const problems = await feedbackProblemsOf(page)

    // Assert
    expect(problems).toEqual([
      'button#mute "Mute": it shows no hover',
      'button#mute "Mute": its press looks like its hover or like rest',
      'button#nopress "No press": its press looks like its hover or like rest',
      'button#snaps "Snaps": its press looks like its hover or like rest',
      'button#snaps "Snaps": its hover snaps, with no transition for a reader who welcomes motion',
    ])
  },
)
