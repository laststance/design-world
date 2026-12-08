import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { proportionalNumbersIn, watchNumbersIn } from './specimen-numerals.ts'

/**
 * A number that changes in place is set in tabular figures (`DESIGN.md`, "Specimens", the rule "A number that changes in
 * place is set in tabular figures"; the review of #218, `pr218-mi-102`). The tilt's angle line was 148.6px for 1.1 degrees
 * and 168.1px for 4.4, so that a centred line jumped 19.5px; the filters' count, the selected counts, "Page 1 of 2", "n of
 * 10 rows ticked" and "Trash (n)" moved the words beside them the same way. Every specimen page is opened, each of its
 * controls is pressed once, and every number whose digits changed in place is read for its figures.
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The time a test that opens a part of the specimens allows for each page: its load, and a press of each control. */
const MS_PER_PAGE = 30_000

/** The most controls of a page that are pressed: a page with more (a calendar's days, a table's rows) shows the same of each kind. */
const MOST_CONTROLS_PRESSED = 30

/** The controls a reader presses and that can change a number: buttons, tabs, switches, choices, menu items and sliders. */
const CONTROLS =
  'button, [role="button"], summary, [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"], [role="slider"], input[type="checkbox"], input[type="radio"], input[type="range"]'

/** The window the page is read in: a laptop's, where every control has a mouse's room. */
const WINDOW = { width: 1280, height: 900 } as const

/**
 * Opens a specimen page and waits until its island has run.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, with the state it starts in.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Marks each control of the page that a reader can press with its place in the list, so that a control that a press
 * removes does not shift the numbers of the others.
 *
 * @param page - The browser's page, with a specimen on it.
 * @returns How many controls were marked.
 */
async function markControls(page: Page): Promise<number> {
  return page.evaluate((selector) => {
    const controls = Array.from(document.querySelectorAll(selector)).filter(
      (control) => {
        const box = control.getBoundingClientRect()
        return (
          box.width > 0 &&
          box.height > 0 &&
          control.checkVisibility() &&
          control.closest('[inert], [aria-hidden="true"]') === null &&
          !control.matches(':disabled, [aria-disabled="true"]')
        )
      },
    )
    controls.forEach((control, index) => {
      control.setAttribute('data-numeral-press', String(index))
    })
    return controls.length
  }, CONTROLS)
}

/**
 * Reads a marked control's press coordinates and whether it is a slider in one page call, so a control that an earlier
 * press is unmounting (such as a closing popover) cannot detach between a visibility check and the click.
 *
 * @param page - The browser's page.
 * @param index - The control's `data-numeral-press` index.
 * @returns The viewport point to click and whether the control is a slider, or `null` when it is gone or hidden.
 */
async function pressTargetOf(
  page: Page,
  index: number,
): Promise<{ isSlider: boolean; x: number; y: number } | null> {
  return page.evaluate((targetIndex) => {
    const element = document.querySelector(
      `[data-numeral-press="${String(targetIndex)}"]`,
    )
    // A control that an earlier press took away or hid is not pressed
    if (!(element instanceof Element) || !element.checkVisibility()) {
      return null
    }
    element.scrollIntoView({ block: 'center', inline: 'center' })
    const box = element.getBoundingClientRect()
    // A collapsed control has no box to click
    if (box.width === 0 || box.height === 0) {
      return null
    }
    return {
      isSlider: element.matches('[role="slider"], input[type="range"]'),
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    }
  }, index)
}

/**
 * Presses each marked control of the page once, with the mouse, in the order of the page: a slider also takes an arrow key.
 * A press that leaves the page brings the reader back to it and ends the round.
 *
 * @param page - The browser's page, with the numbers watched.
 * @param count - How many controls were marked.
 */
async function pressControls(page: Page, count: number): Promise<void> {
  // Each control in turn, as a reader would reach it
  for (
    let index = 0;
    index < Math.min(count, MOST_CONTROLS_PRESSED);
    index += 1
  ) {
    const target = await pressTargetOf(page, index)
    // A control that an earlier press took away or hid is not pressed
    if (target === null) {
      continue
    }
    const address = page.url()
    await page.mouse.click(target.x, target.y)
    // A slider answers the arrow keys, which change its number as a drag does
    if (target.isSlider) {
      await page.keyboard.press('ArrowRight')
    }
    // Let the page draw what the press changed
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve()
          })
        }),
    )
    // A press that left the page (a link in a button's clothes): come back and stop
    if (page.url().split('#')[0] !== address.split('#')[0]) {
      await openSpecimen(page, address)
      return
    }
  }
}

// Every specimen page in parts of ten, each a test of its own so that the part that fails names itself
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `a number that a press changes in place is set in tabular figures (${part.name})`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize(WINDOW)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        await watchNumbersIn(page)
        await pressControls(page, await markControls(page))
        found.push(
          ...(await proportionalNumbersIn(page)).map(
            (line) => `${address}: ${line}`,
          ),
        )
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

// The read is tried here on pages that are wrong in one way each, so that a read that finds nothing can be told from a page
// that has nothing to find

/** A page with one line of words whose number a button changes, set in the given style. */
function pageCounting(style: string, first: string, second: string): string {
  return `<!doctype html><body style="margin: 0"><p id="line" style="font: 16px sans-serif; ${style}">${first}</p><button type="button" onclick="document.getElementById('line').firstChild.data = '${second}'">Change</button></body>`
}

test(
  'the numbers read names a count set in proportional figures that a press changes, and passes tabular figures, the monospace face, a sentence swapped for another and a line kept for a screen reader',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const pages = {
      proportional: pageCounting('', 'Selected 1', 'Selected 22'),
      tabular: pageCounting(
        'font-variant-numeric: tabular-nums',
        'Selected 1',
        'Selected 22',
      ),
      monospace: pageCounting(
        'font-family: monospace',
        'Selected 1',
        'Selected 22',
      ),
      swapped: pageCounting('', 'Saved 3 items', 'Removed 4 files'),
      hidden: pageCounting(
        'position: absolute; width: 1px; height: 1px; overflow: hidden',
        'Selected 1',
        'Selected 22',
      ),
    }
    const found: Record<string, string[]> = {}

    // Act
    // Each page is read after its button has been pressed once
    for (const [name, html] of Object.entries(pages)) {
      await page.setContent(html)
      await watchNumbersIn(page)
      await page.getByRole('button', { name: 'Change' }).click()
      found[name] = await proportionalNumbersIn(page)
    }

    // Assert
    expect(found).toEqual({
      proportional: ['p "Selected 1" to "Selected 22"'],
      tabular: [],
      monospace: [],
      swapped: [],
      hidden: [],
    })
  },
)
