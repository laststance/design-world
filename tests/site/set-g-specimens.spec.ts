import { chromium, expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * The faults of the visual review of set G that stood on four specimens, held where a browser can measure them: a key's
 * sample that is not the thing it names (`pr266-dr-1`, `pr266-mi-3`, `pr266-vl-1`, `pr266-wd-2`, `pr266-wd-4`), a toast
 * that lies over the key (`pr266-dr-3`), a keypad that opens with no room (`pr245-mi-2`), a removal that leaves the next
 * Remove under the pointer (`pr266-mi-4`), a title that runs into its control on a phone (`pr266-vl-2`, `pr266-wd-5`) and
 * follow-ups that wrap (`pr266-vl-3`). `DESIGN.md`, "Specimens", holds the rules.
 */

/** The windows each rule holds in: the stage's phone window, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Lists what is wrong with the samples of the page's key: a text cut by its box, a part that reaches past the sample's
 * right edge, and a one-line follow-up that breaks over lines.
 *
 * It runs in the page.
 *
 * @returns One line for each fault: the state's name and what is wrong.
 *
 * @example
 * ```ts
 * await page.evaluate(sampleFaults) // => ['Shown after the move: "Go to trash" breaks over 3 lines']
 * ```
 */
function sampleFaults(): string[] {
  const samples = [
    ...document.querySelectorAll(
      'section[aria-labelledby="states-heading"] > ul > li > div[aria-hidden="true"]',
    ),
  ]
  /**
   * Names a part by the start of its words.
   *
   * @param element - The part.
   * @returns Its first 30 characters.
   */
  const wordsOf = (element: Element): string =>
    (element.textContent ?? '').trim().slice(0, 30)
  /**
   * Says whether a part's box clips its text (an ellipsis): a title that the sample cut.
   *
   * @param element - The part.
   * @returns Whether it clips.
   */
  const isCut = (element: Element): boolean =>
    getComputedStyle(element).overflow !== 'visible' &&
    element.scrollWidth > element.clientWidth + 1
  /**
   * Says how far a part stands past the sample's right edge: a part that has left its card.
   *
   * @param element - The part.
   * @param edge - The sample's right edge.
   * @returns The overshoot in pixels, 0 when the part stays inside or is positioned on purpose.
   */
  const overshootOf = (element: Element, edge: number): number => {
    const { width, right } = element.getBoundingClientRect()
    const isFlowing = getComputedStyle(element).position !== 'absolute'
    return isFlowing && width > 0 && right > edge + 1 ? right - edge : 0
  }
  /**
   * Says whether a follow-up, which is one line of words, breaks over lines: 34px high at most, where three lines are 48.
   *
   * @param element - The part.
   * @returns Whether it is a follow-up of more than one line.
   */
  const isBrokenFollowUp = (element: Element): boolean => {
    const words = wordsOf(element)
    return (
      (words === 'Go to trash' || words === 'Restore') &&
      element.children.length === 0 &&
      element.getBoundingClientRect().height > 34
    )
  }
  /**
   * Lists what is wrong with one part of a sample.
   *
   * @param element - The part.
   * @param edge - The sample's right edge.
   * @returns The faults of the part, without the state's name.
   */
  const faultsOfPart = (element: Element, edge: number): string[] => {
    const words = wordsOf(element)
    const overshoot = overshootOf(element, edge)
    return [
      ...(isCut(element) ? [`a text is cut by its box (${words})`] : []),
      ...(overshoot > 0
        ? [`a part reaches ${overshoot.toFixed(1)}px past the edge (${words})`]
        : []),
      ...(isBrokenFollowUp(element)
        ? [
            `"${words}" breaks over lines (${element.getBoundingClientRect().height.toFixed(0)}px high)`,
          ]
        : []),
    ]
  }
  // A key with no sample would pass every rule, which is itself the fault
  if (samples.length === 0) {
    return ['the key has no sample']
  }
  return samples.flatMap((sample) => {
    const name = sample.closest('li')?.querySelector('h3')?.textContent ?? ''
    const edge = sample.getBoundingClientRect().right
    return [...sample.querySelectorAll('*')].flatMap((element) =>
      faultsOfPart(element, edge).map((fault) => `${name}: ${fault}`),
    )
  })
}

test(
  'the scan of a key names a text that its box cuts, a part that reaches past the sample and a follow-up that breaks over lines, and passes a sample that holds its words whole',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
      <section aria-labelledby="states-heading"><ul>
        <li><h3>Cut title</h3><div aria-hidden="true" style="width: 140px">
          <span style="display: block; width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">Weekly summary is ready</span>
        </div></li>
        <li><h3>Past the edge</h3><div aria-hidden="true" style="width: 140px">
          <span style="display: block; margin-left: 100px; width: 80px">Restore</span>
        </div></li>
        <li><h3>Broken follow-up</h3><div aria-hidden="true" style="width: 140px">
          <span style="display: block; width: 40px">Go to trash</span>
        </div></li>
        <li><h3>Whole</h3><div aria-hidden="true" style="width: 300px">
          <span style="display: block; width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">Weekly summary is ready</span>
          <span style="display: block">Go to trash</span>
        </div></li>
      </ul></section>
    `)

    // Act
    const found = await page.evaluate(sampleFaults)

    // Assert
    expect(found).toEqual([
      'Cut title: a text is cut by its box (Weekly summary is ready)',
      'Past the edge: a part reaches 40.0px past the edge (Restore)',
      'Broken follow-up: "Go to trash" breaks over lines (36px high)',
    ])
  },
)

// One test for each page that has the fault
for (const address of [
  '/specimens/toast--undo-with-links',
  '/specimens/toast--outlined-success-badge',
  '/specimens/notification-center--bell-rail-panel',
]) {
  test(
    `${address} shows each sample of its key whole, uncut and inside its card, at 342, 390, 768 and 1280 px`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      const found: string[] = []
      await openSpecimen(page, address)

      // Act
      // Each window the rule holds in
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        found.push(
          ...(await page.evaluate(sampleFaults)).map(
            (fault) => `${String(width)}px, ${fault}`,
          ),
        )
      }

      // Assert
      expect(found).toEqual([])
    },
  )
}

// One test for each page that has the fault
for (const address of [
  '/specimens/toast--undo-with-links',
  '/specimens/toast--outlined-success-badge',
]) {
  test(
    `${address} stands its toast over no sample of the key on arrival, at 342, 390, 768 and 1280 px`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      const found: string[] = []
      await openSpecimen(page, address)

      // Act
      // Each window the rule holds in
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 })
        found.push(
          ...(
            await page.evaluate(() => {
              const toast = document.querySelector('[data-kind]')
              // A page whose toast is not there on arrival has nothing to judge, which is itself the fault
              if (toast === null) {
                return ['no toast on arrival']
              }
              const card = toast.getBoundingClientRect()
              const items = [
                ...document.querySelectorAll(
                  'section[aria-labelledby="states-heading"] li',
                ),
              ]
              // A key with no state would pass the rule, which is itself the fault
              if (items.length === 0) {
                return ['the key has no state']
              }
              return items.flatMap((item) => {
                const box = item.getBoundingClientRect()
                const isOver =
                  card.left < box.right &&
                  card.right > box.left &&
                  card.top < box.bottom &&
                  card.bottom > box.top
                return isOver
                  ? [
                      `the toast lies over "${item.querySelector('h3')?.textContent ?? ''}"`,
                    ]
                  : []
              })
            })
          ).map((fault) => `${String(width)}px, ${fault}`),
        )
      }

      // Assert
      expect(found).toEqual([])
    },
  )
}

// One test for each window the keypad is pressed in
for (const width of [390, 1280]) {
  test(
    `pressing On-page keypad on the credential blocks moves the Sign in button and the key by 0 px at ${String(width)} px`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(
        page,
        '/specimens/sign-in-page--credential-blocks-on-a-phone',
      )
      const topsOf = async (): Promise<{ signIn: number; states: number }> =>
        page.evaluate(() => ({
          signIn:
            document
              .querySelector('button[type="submit"]')
              ?.getBoundingClientRect().top ?? -1,
          states:
            document.querySelector('#states-heading')?.getBoundingClientRect()
              .top ?? -1,
        }))
      const before = await topsOf()

      // Act
      await page.getByRole('button', { name: 'On-page keypad' }).first().click()
      await expect(
        page.getByRole('group', { name: /^Keypad for/u }),
      ).toBeVisible()
      const after = await topsOf()

      // Assert
      expect(after).toEqual(before)
    },
  )
}

test(
  'a mouse press on a Remove of the notification panel leaves its room, so that no other Remove lies under the pointer and the panel stays, and the room stays once the pointer leaves the list',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, '/specimens/notification-center--bell-rail-panel')
    const panel = page.locator('[data-specimen-overlay]').first()
    const remove = page.getByRole('button', {
      name: 'Remove: Weekly summary is ready',
    })
    const removeBox = await remove.boundingBox()
    const before = await panel.boundingBox()
    const point = {
      x: (removeBox?.x ?? 0) + (removeBox?.width ?? 0) / 2,
      y: (removeBox?.y ?? 0) + (removeBox?.height ?? 0) / 2,
    }

    // Act
    await remove.click()
    const after = await panel.boundingBox()
    const underPointer = await page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest('button[aria-label^="Remove"]')
          ?.getAttribute('aria-label') ?? null,
      point,
    )
    await page.mouse.click(point.x, point.y)
    const rowsAfterSecondPress = await panel
      .locator('ul > li:not([data-room])')
      .count()
    await page.mouse.move(2, 2)

    // Assert
    expect(after).toEqual(before)
    expect(underPointer).toBeNull()
    expect(rowsAfterSecondPress).toBe(7)
    // The room stays for good, so that a later press at the same point finds the panel as it was
    await expect(panel.locator('li[data-room]')).toHaveCount(1)
  },
)

test(
  'a keyboard press on a Remove of the notification panel leaves no room and puts the focus on the next row',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, '/specimens/notification-center--bell-rail-panel')
    const panel = page.locator('[data-specimen-overlay]').first()

    // Act
    await page
      .getByRole('button', { name: 'Remove: Weekly summary is ready' })
      .focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(panel.locator('li[data-room]')).toHaveCount(0)
    await expect(panel.locator('ul > li')).toHaveCount(7)
    expect(await page.evaluate(() => document.activeElement?.id)).toBe(
      'notice-row-launch',
    )
  },
)

test(
  'on a touch screen 342 px wide the title of each notification ends 8 px or more before its remove control',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const browser = await chromium.launch(TOUCH_SCREEN)
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 342, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await openSpecimen(page, '/specimens/notification-center--bell-rail-panel')

    // Act
    const gaps = await page.evaluate(() =>
      [...document.querySelectorAll('[data-specimen-overlay] ul > li')].map(
        (row) => {
          const title = row
            .querySelector('.truncate.text-sm')
            ?.getBoundingClientRect()
          const control = row
            .querySelector('button[aria-label^="Remove"]')
            ?.getBoundingClientRect()
          return title === undefined || control === undefined
            ? -1
            : control.left - title.right
        },
      ),
    )
    await browser.close()

    // Assert
    expect(gaps).toHaveLength(8)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(8)
  },
)

// One test for each window the follow-ups must stand in one row in
for (const width of [342, 390]) {
  test(
    `the two follow-ups of the undo toast stand in one row at ${String(width)} px`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height: 844 })
      await openSpecimen(page, '/specimens/toast--undo-with-links')

      // Act
      const go = await page
        .getByRole('button', { name: 'Go to trash' })
        .boundingBox()
      const restore = await page
        .getByRole('button', { name: 'Restore' })
        .boundingBox()

      // Assert
      expect(Math.abs((go?.y ?? 0) - (restore?.y ?? 100))).toBeLessThanOrEqual(
        1,
      )
    },
  )
}

test(
  'the overrides panel has no accessibility violation, its dim Apply button included, as it arrives and with the panel open, at 390, 768 and 1280 px',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const found: string[] = []

    // Act
    // Each window
    for (const width of [390, 768, 1280]) {
      // The two states of the page: arriving with the panel closed, and open
      for (const state of ['closed', 'open']) {
        await page.setViewportSize({ width, height: 900 })
        await openSpecimen(
          page,
          `/specimens/popover--overrides-panel-with-apply?state=${state}`,
        )
        const results = await axeResultsOf(page)
        found.push(
          ...results.violations.map(
            (violation) =>
              `${String(width)}px ${state}: ${violation.id} on ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
          ),
        )
      }
    }

    // Assert
    expect(found).toEqual([])
  },
)

test(
  'the overrides panel and the save bar have no accessibility violation on a touch screen at 768 and 1024 px, the dim buttons of the bar included, in each state a reader meets',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const found: string[] = []
    const browser = await chromium.launch(TOUCH_SCREEN)

    // Act
    // Each window of a tablet
    for (const width of [768, 1024]) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width, height: 1194 },
        hasTouch: true,
        isMobile: true,
      })
      const page = await context.newPage()
      /**
       * Runs axe on the page as it stands and keeps what it finds, named by the window and the state.
       *
       * @param state - The name of the state.
       */
      const scan = async (state: string): Promise<void> => {
        const results = await axeResultsOf(page)
        found.push(
          ...results.violations.map(
            (violation) =>
              `${String(width)}px ${state}: ${violation.id} on ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
          ),
        )
      }
      // The overrides panel, arriving closed and open
      for (const state of ['closed', 'open']) {
        await openSpecimen(
          page,
          `/specimens/popover--overrides-panel-with-apply?state=${state}`,
        )
        await scan(`overrides panel ${state}`)
      }
      // The save bar, unsaved (the open state: the page itself arrives with no bar), and after Save has dimmed both buttons and said it is saved
      await openSpecimen(
        page,
        '/specimens/unsaved-changes-guard--floating-save-bar?state=open',
      )
      await scan('save bar unsaved')
      await page.getByRole('button', { name: 'Save' }).tap()
      await expect(
        page
          .getByRole('region', { name: 'Page changes' })
          .getByText('Changes saved'),
      ).toBeVisible({ timeout: 10_000 })
      await scan('save bar saved')
      await context.close()
    }
    await browser.close()

    // Assert
    expect(found).toEqual([])
  },
)
