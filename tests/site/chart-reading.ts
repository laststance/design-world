import type { Browser, Page } from '@playwright/test'

import { pageHasAnswered } from './page-clock.ts'

/**
 * A chart's value is read by a finger as well as by a pointer (`DESIGN.md`, "Specimens: feedback, motion and states",
 * "A chart's value is read by a finger"; the visual scan of production, finding `v1-scan-S03-1`). The points of the line
 * chart showed their value on `:hover` and `:focus-visible` only: a tap sets neither, so on a phone no value could be
 * read. This module is the read behind that rule: it finds every control of a page whose hover shows words that were not
 * there at rest, and says which of them a tap leaves unshown, as a phone sees them. `chart-reading.spec.ts` calls it for
 * every chart specimen and for pages built wrong in one way each.
 */

/** The window of the mouse that hovers: a laptop. */
const MOUSE_WINDOW = { width: 1280, height: 800 } as const

/** The window of the finger that taps: a phone. */
const PHONE_WINDOW = { width: 390, height: 844 } as const

/** The most controls of one page that the read marks: the largest chart specimen has 20. */
const MOST_CONTROLS = 60

/** What the page says of one control, in the order of the page. */
interface ControlFound {
  /** The control's `data-probe` mark: its place in the page's order. */
  readonly index: number
  /** The control as a line to read: its tag, first classes and the words it carries. */
  readonly name: string
}

/**
 * Marks every control that a reader can press with `data-probe`, so that the read can find it again. A control is a
 * button, a link, a summary, a stop of the Tab key, and a check box or radio (drawn by its label, which is what a
 * pointer reaches). A picture is no control: a copy of a state held on by a class, what is `inert`, what stands in
 * `aria-hidden`, a disabled control, and a control that says on itself where its values stand when the pointer is away
 * (`data-values-elsewhere`, with a reason of 20 characters or more).
 *
 * It runs in the page.
 *
 * @param limit - The most controls to mark.
 * @returns The controls found, in the order of the page.
 *
 * @example
 * ```ts
 * const controls = await page.evaluate(markReadingControls, 60) // => [{ index: 0, name: 'label.pt.p1 "Week 1: 4 paid"' }]
 * ```
 */
export function markReadingControls(limit: number): ControlFound[] {
  const pictures =
    '[inert], [aria-hidden="true"], .is-hover, .is-focus, .is-active, .is-pressed, .is-drag'
  /**
   * Says whether a reader can press a control and its hover is worth reading: no picture, not disabled, and no
   * reason that says where its values stand.
   *
   * @param control - The element.
   * @returns Whether the read marks it.
   */
  const isRead = (control: Element): boolean =>
    control.closest(pictures) === null &&
    !control.matches(':disabled') &&
    (
      control
        .closest('[data-values-elsewhere]')
        ?.getAttribute('data-values-elsewhere') ?? ''
    ).length < 20
  /**
   * Names a control by its tag, first classes and the start of its words.
   *
   * @param control - The element.
   * @returns The name.
   */
  const nameOf = (control: Element): string => {
    const words = (control.getAttribute('aria-label') ?? control.textContent)
      .replaceAll(/\s+/gu, ' ')
      .trim()
      .slice(0, 28)
    const classes = String(control.getAttribute('class') ?? '')
      .trim()
      .split(/\s+/u)
      .slice(0, 2)
      .join('.')
    return `${control.localName}${classes === '' ? '' : `.${classes}`} "${words}"`
  }
  return [
    ...document.querySelectorAll(
      'button, a[href], summary, [tabindex="0"], label:has(> input[type="radio"]), label:has(> input[type="checkbox"])',
    ),
  ]
    .filter(isRead)
    .slice(0, limit)
    .map((control, index) => {
      control.setAttribute('data-probe', String(index))
      return { index, name: nameOf(control) }
    })
}

/**
 * Lists the words a reader sees in the card of a marked control: the text of every node that is drawn (not hidden by
 * `display`, `visibility`, `opacity` or a box of a pixel), one string for each. The card is the control's `section`, or
 * the whole page where it stands in none, so that a number printed in another card does not hide a value that this card
 * keeps for a hover.
 *
 * It runs in the page.
 *
 * @param index - The `data-probe` mark of the control.
 * @returns The words, each once.
 *
 * @example
 * ```ts
 * await page.evaluate(wordsAroundControl, 2) // => ['Hover point', 'Wk 3: 5 paid', 'Wk 1', 'Wk 2']
 * ```
 */
export function wordsAroundControl(index: number): string[] {
  const control = document.querySelector(`[data-probe="${String(index)}"]`)
  const card = control?.closest('section') ?? document.body
  /**
   * Says whether the element that holds a run of text is drawn: no code, not hidden by `display`, `visibility` or
   * `opacity`, and a box of more than a pixel (a pixel is the screen reader's text, which no eye reads).
   *
   * @param element - The run's parent.
   * @returns Whether a reader sees the run.
   */
  const isDrawn = (element: Element | null): boolean => {
    // A run with no parent, and the text of code, are not read
    if (element === null || element.closest('style, script') !== null) {
      return false
    }
    const { width, height } = element.getBoundingClientRect()
    return (
      width >= 2 &&
      height >= 2 &&
      element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
  }
  const words = new Set<string>()
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
  // Each run of text of the card
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = (node.textContent ?? '').replaceAll(/\s+/gu, ' ').trim()
    // A run with words that is drawn is read
    if (text !== '' && isDrawn(node.parentElement)) {
      words.add(text)
    }
  }
  return [...words]
}

/**
 * Finds what a hover shows at one control of a page that a mouse reads: the words drawn once the pointer is on the
 * control and not at rest.
 *
 * @param page - A page of a mouse's window.
 * @param index - The control's `data-probe` mark.
 * @returns The words the hover adds.
 */
async function wordsAHoverShows(page: Page, index: number): Promise<string[]> {
  const control = page.locator(`[data-probe="${String(index)}"]`)
  const atRest = await page.evaluate(wordsAroundControl, index)
  await control.scrollIntoViewIfNeeded()
  await control.hover()
  // React draws what a pointer's move brings in a task of its own: the read waits for the page's answer (#1081)
  await pageHasAnswered(page)
  const underPointer = await page.evaluate(wordsAroundControl, index)
  return underPointer.filter((words) => !atRest.includes(words))
}

/**
 * Taps one control of a page that a phone reads and says whether the words that a hover shows are drawn afterwards.
 *
 * @param page - A page of a phone's window, with a touch screen.
 * @param index - The control's `data-probe` mark.
 * @param wanted - The words the hover shows at this control.
 * @returns The words of `wanted` that the tap leaves undrawn.
 */
async function wordsATapLeaves(
  page: Page,
  index: number,
  wanted: readonly string[],
): Promise<string[]> {
  const control = page.locator(`[data-probe="${String(index)}"]`)
  await control.scrollIntoViewIfNeeded()
  await control.tap()
  const afterTap = await page.evaluate(wordsAroundControl, index)
  return wanted.filter((words) => !afterTap.includes(words))
}

/**
 * Reads a page for values that only a pointer can read: every control whose hover shows words that a tap on a phone
 * does not. Each control is read on a fresh load of the page, so that one tap never leaves a state for the next.
 *
 * @param browser - The browser the contexts are made in.
 * @param open - Opens the page to read in a context's page; it is called for every control, in both contexts.
 * @returns One line for each control whose hover shows words that its tap does not; none when a finger reads all.
 *
 * @example
 * ```ts
 * await touchGapsOf(browser, (page) => page.goto('/specimens/line-chart--states'))
 * // => ['label.pt.p3 "Week 3: 5 paid": a hover shows "Wk 3: 5 paid" and a tap does not']
 * ```
 */
export async function touchGapsOf(
  browser: Browser,
  open: (page: Page) => Promise<void>,
): Promise<string[]> {
  const mouse = await browser.newContext({ viewport: MOUSE_WINDOW })
  const phone = await browser.newContext({
    viewport: PHONE_WINDOW,
    isMobile: true,
    hasTouch: true,
  })
  try {
    const mousePage = await mouse.newPage()
    const phonePage = await phone.newPage()
    await open(mousePage)
    const controls = await mousePage.evaluate(
      markReadingControls,
      MOST_CONTROLS,
    )
    const gaps: string[] = []
    // Each control in turn, each on a fresh load
    for (const { index, name } of controls) {
      await open(mousePage)
      await mousePage.evaluate(markReadingControls, MOST_CONTROLS)
      const shown = await wordsAHoverShows(mousePage, index)
      // A control whose hover shows nothing new has nothing for a tap to match
      if (shown.length > 0) {
        await open(phonePage)
        await phonePage.evaluate(markReadingControls, MOST_CONTROLS)
        const left = await wordsATapLeaves(phonePage, index, shown)
        // A hover that shows words a tap does not is a value no finger reads
        if (left.length > 0) {
          gaps.push(
            `${name}: a hover shows ${left.map((words) => `"${words}"`).join(', ')} and a tap does not`,
          )
        }
      }
    }
    return gaps
  } finally {
    await mouse.close()
    await phone.close()
  }
}
