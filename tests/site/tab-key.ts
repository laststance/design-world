import type { Page } from '@playwright/test'

/**
 * Presses the key that moves the focus to the next stop of the page, or back to the stop before it.
 *
 * Safari stops at links and buttons with Option+Tab (Tab alone goes to the form fields, unless the reader changed that
 * setting), so WebKit takes Alt+Tab where Chromium and Firefox take Tab. The walker presses the same keys
 * (`tests/walk/moves.spec.ts`). Every test of the site that goes through a page by its Tab stops calls it.
 *
 * @param page - The page that has the focus.
 * @param direction - `'back'` for the stop before; the next stop without it.
 *
 * @example
 * ```ts
 * await pressTab(page)
 * await pressTab(page, 'back')
 * ```
 */
export async function pressTab(
  page: Page,
  direction: 'on' | 'back' = 'on',
): Promise<void> {
  const tab =
    page.context().browser()?.browserType().name() === 'webkit'
      ? 'Alt+Tab'
      : 'Tab'
  await page.keyboard.press(direction === 'back' ? `Shift+${tab}` : tab)
}

/**
 * The elements whose place in the Tab order their author set: a control by its tag, or an element given a `tabindex`
 * or `contenteditable`. A `tabindex` of -1 counts on purpose: it is the author's word that the element takes no stop.
 * Any other element the focus reaches is one the browser made a stop, as Firefox makes a box that scrolls.
 *
 * Read by {@link pressTabToControl}, which passes the browser's own stop on a scrolling area, and by the keyboard walk
 * (`specimen-keyboard.spec.ts`), which names a box that scrolls round a stop with no `tabindex` of its own (#1097).
 */
export const AUTHORED_TAB_ORDER =
  'a[href], area[href], button, input, select, textarea, summary, iframe, [contenteditable], [tabindex], audio[controls], video[controls]'

/**
 * Presses Tab, and once more when the focus came to rest on a scrolling area that no author made a stop: the first
 * control of the page is where the reader goes.
 *
 * It exists because Firefox makes every area that scrolls a Tab stop of its own, before the controls inside it (a
 * specimen's `main`, which scrolls when its content is taller than the window), where Chromium and WebKit do so only
 * for an area with no focusable content. A test that says "the first Tab reaches this control" holds in each of them
 * once the area's own stop is passed. An area an author put in the Tab order (`tabindex`) is a control of the page and
 * is not passed, nor is any other element.
 *
 * Called by the tests that start from the top of a page and name the first control the keyboard reaches.
 *
 * @param page - The page that has the focus.
 *
 * @example
 * ```ts
 * await pressTabToControl(page)
 * await expect(page.getByLabel('Choose files')).toBeFocused()
 * ```
 */
export async function pressTabToControl(page: Page): Promise<void> {
  await pressTab(page)
  const isImplicitScrollArea = await page.evaluate((authoredTabOrder) => {
    const element = document.activeElement
    // Focus on nothing, or on the page itself, is no scrolling area
    if (element === null || element === document.body) {
      return false
    }
    const isControl = element.matches(authoredTabOrder)
    return (
      !isControl &&
      (element.scrollHeight > element.clientHeight ||
        element.scrollWidth > element.clientWidth)
    )
  }, AUTHORED_TAB_ORDER)
  // The browser's own stop on a scrolling area is passed, on to the first control
  if (isImplicitScrollArea) {
    await pressTab(page)
  }
}
