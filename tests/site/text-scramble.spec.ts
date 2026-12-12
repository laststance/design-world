import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the Text scramble specimen, which the tests open on its own. */
const SCRAMBLE_PAGE = '/specimens/text-scramble--decode'

/** The longest a whole run lasts, in milliseconds, with room to spare: 33 steps of 45 milliseconds. */
const RUN_MS = 4000

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openScramble(page: Page): Promise<void> {
  await page.goto(SCRAMBLE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Gives the Decode control, which reads Replay after the first run: the first button of the specimen.
 *
 * @param page - The page.
 * @returns A locator of the control.
 */
function decodeControl(page: Page): Locator {
  return page.locator('section[aria-label="Text scramble"] button').first()
}

/**
 * Gives the name of the state the page shows.
 *
 * @param page - The page.
 * @returns A locator of the state's name.
 */
function stateName(page: Page): Locator {
  return page.locator('[data-effect-phase]')
}

/**
 * Starts keeping every name of a state that the page shows from now on, and gives a reader of what it kept: a run that
 * the pointer's or the keyboard's arrival starts shows in the task after it (React renders what a hover changes a task
 * later), and a read right after the hover came before it on a loaded runner (iPad, #853). What is kept stays, so a test
 * reads it whenever its read comes.
 *
 * @param page - The page, with the specimen ready.
 * @param key - The name of the window's property the names are kept in, one for each keeping.
 * @returns A function that gives the names shown since the keeping began, in their order.
 *
 * @example
 * ```ts
 * const namesShown = await keepStateNames(page, 'namesAfterHover')
 * await expect.poll(namesShown).toContain('Scrambling')
 * ```
 */
async function keepStateNames(
  page: Page,
  key: string,
): Promise<() => Promise<string[]>> {
  await stateName(page).evaluate((element, recordKey) => {
    const names: string[] = []
    Reflect.set(window, recordKey, names)
    new MutationObserver(() => {
      names.push(element.textContent ?? '')
    }).observe(element, { childList: true, characterData: true, subtree: true })
  }, key)
  return async () =>
    page.evaluate((recordKey): string[] => {
      const names: unknown = Reflect.get(window, recordKey)
      return Array.isArray(names) ? names.map(String) : []
    }, key)
}

/**
 * Reads the letters the line shows now, glyphs of the churn included.
 *
 * @param page - The page.
 * @returns The line as drawn.
 */
async function drawnLine(page: Page): Promise<string> {
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll('[data-scramble-line] [data-settled]'),
      (cell) => cell.textContent,
    ).join(''),
  )
}

/**
 * Reads what a state paints on a control: its surface, its border, its text and its outline.
 *
 * @param control - The control or its pinned sample.
 * @returns The colours and styles, in a fixed order.
 */
async function paintOf(control: Locator): Promise<string[]> {
  return control.evaluate((element) => {
    const style = getComputedStyle(element)
    return [
      style.backgroundColor,
      style.borderTopColor,
      style.borderTopStyle,
      style.color,
      style.outlineStyle,
      style.outlineWidth,
      style.outlineColor,
      style.filter,
    ]
  })
}

test('the line is read as its real text, the letters are hidden from assistive technology, and the page opens resolved', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  const heading = page.getByRole('heading', { level: 1 })

  // Assert
  await expect(heading).toHaveAccessibleName('Access granted')
  await expect(page.locator('[data-scramble-cells]').first()).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(stateName(page)).toHaveText('Resolved')
  expect(await drawnLine(page)).toBe('Access granted')
})

test('pressing Decode churns the letters, settles them from the left, and ends on the real text with the control reading Replay', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  await decodeControl(page).click()
  const justAfter = await drawnLine(page)
  await expect(stateName(page)).toHaveText('Settling', { timeout: 2000 })
  const firstLetters = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll('[data-scramble-line] [data-settled="true"]'),
      (cell) => cell.textContent,
    ).join(''),
  )

  // Assert
  expect(justAfter).not.toBe('Access granted')
  expect(justAfter).toHaveLength('Access granted'.length)
  expect(firstLetters.startsWith('A')).toBe(true)
  await expect(stateName(page)).toHaveText('Resolved', { timeout: RUN_MS })
  expect(await drawnLine(page)).toBe('Access granted')
  await expect(decodeControl(page)).toHaveText('Replay')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    'Access granted',
  )
})

test('the line keeps the same width while it churns, because every glyph is one width', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)
  const widthOf = async (): Promise<number> =>
    page
      .locator('[data-scramble-cells]')
      .first()
      .evaluate((element) => element.getBoundingClientRect().width)
  const resolvedWidth = await widthOf()

  // Act
  await decodeControl(page).click()
  const widths = []
  // Three readings while the line churns and settles
  for (let reading = 0; reading < 3; reading += 1) {
    widths.push(await widthOf())
    await page.waitForTimeout(120)
  }

  // Assert
  expect(widths).toEqual([resolvedWidth, resolvedWidth, resolvedWidth])
})

test('a mouse resting on Decode starts a run without a press, and the keyboard arriving on it does too', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  const shownAfterHover = await keepStateNames(page, 'namesAfterHover')
  await decodeControl(page).hover()
  await expect.poll(shownAfterHover).toContain('Scrambling')
  await expect(stateName(page)).toHaveText('Resolved', { timeout: RUN_MS })
  await page.mouse.move(5, 5)
  const shownAfterTab = await keepStateNames(page, 'namesAfterTab')
  await pressTabToControl(page)

  // Assert
  expect((await shownAfterHover())[0]).toBe('Scrambling')
  await expect(decodeControl(page)).toBeFocused()
  await expect.poll(shownAfterTab).toContain('Scrambling')
  expect((await shownAfterTab())[0]).toBe('Scrambling')
  await expect(page.getByRole('status')).toHaveText('Decoding.')
})

test('choosing a phrase by mouse and by arrow key decodes into it and gives a screen reader its real text', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  await page.getByRole('radio', { name: 'Signal' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    'Signal received',
  )
  const message = await page.getByRole('status').textContent()
  await expect(stateName(page)).toHaveText('Resolved', { timeout: RUN_MS })
  const signalLine = await drawnLine(page)
  await page.keyboard.press('ArrowRight')

  // Assert
  expect(message).toBe('Now showing: Signal received.')
  expect(signalLine).toBe('Signal received')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    'Vault unlocked',
  )
  await expect(page.getByRole('radio', { name: 'Vault' })).toBeChecked()
  await expect(stateName(page)).toHaveText('Resolved', { timeout: RUN_MS })
  expect(await drawnLine(page)).toBe('Vault unlocked')
})

test('a reader who asked for less motion gets a chosen phrase at once, with no churn, and Decode is off but still reachable', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  await page.getByRole('radio', { name: 'Vault' }).click()
  const justAfter = await drawnLine(page)
  // Tab on from the chosen radio until the focus comes round to Decode: WebKit starts the keyboard from the press and
  // gives no way back from it, and the stops at the edges of the page differ between browsers
  for (let press = 0; press < 5; press += 1) {
    await pressTab(page)
    const isOnDecode = await decodeControl(page).evaluate(
      (element) => element === document.activeElement,
    )
    // The focus has come round to Decode
    if (isOnDecode) {
      break
    }
  }

  // Assert
  expect(justAfter).toBe('Vault unlocked')
  await expect(stateName(page)).toHaveText('Reduced motion')
  await expect(decodeControl(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(decodeControl(page)).toBeFocused()
  await expect(page.getByRole('status')).toHaveText(
    'Now showing: Vault unlocked.',
  )
})

test('the page loads the script of its own specimen and of no other specimen', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only the page's scripts say which specimens it loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openScramble(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Columns|DropAndPaste|Typewriter|RotatingWords|Overlay|Push|Inline|Confirmation|StaticSpecimen)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(
    scripts.some((path) => /\/TextScramble\.[\w-]+\.js$/u.test(path)),
  ).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the key names all nine states under the line, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Resolved',
    'Scrambling',
    'Settling',
    'Replay',
    'Reduced motion',
    'Phrase chosen',
    'Button hover',
    'Button press',
    'Button focus',
  ])
  await expect(page.getByRole('heading', { name: 'Settling' })).toBeVisible()
})

test('the samples of Scrambling and Settling show dim churning letters and bright settled ones, and Resolved shows only bright ones', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)
  const settledOf = async (sample: string): Promise<string[]> =>
    page
      .locator(`[data-sample="${sample}"] [data-settled]`)
      .evaluateAll((cells) =>
        cells.map((cell) => cell.getAttribute('data-settled') ?? ''),
      )

  // Act
  const scrambling = await settledOf('scrambling')
  const settling = await settledOf('settling')
  const resolved = await settledOf('resolved')

  // Assert
  // Only the space between the two words is settled before a letter is
  expect(scrambling.filter((settled) => settled === 'true')).toHaveLength(1)
  expect(settling.slice(0, 6)).toEqual(Array(6).fill('true'))
  expect(settling.slice(7)).toEqual(Array(7).fill('false'))
  expect(resolved.every((settled) => settled === 'true')).toBe(true)
})

test(
  'each pinned sample of the key looks like the real control in the same state: rest, hover, press, focus and chosen',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openScramble(page)
    // The colours are read as they stand, with no transition on the way to them
    await page.addStyleTag({
      content:
        '*, *::before, *::after { transition: none !important; animation: none !important; }',
    })
    const decode = decodeControl(page)
    const signal = page.getByRole('radio', { name: 'Signal' })
    const access = page.getByRole('radio', { name: 'Access' })
    /** The pinned face of a sample: the first of that look. */
    const faceOf = (look: string): Locator =>
      page.locator(`[data-sample] [data-face="${look}"]`).first()

    // Act
    await page.mouse.move(5, 5)
    const rest = await paintOf(decode)
    await decode.hover()
    const hover = await paintOf(decode)
    await page.mouse.down()
    const press = await paintOf(decode)
    await page.mouse.move(5, 5)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    await signal.focus()
    await pressTab(page, 'back')
    const focus = await paintOf(decode)
    const chosen = await paintOf(access)
    const unchosen = await paintOf(signal)

    // Assert
    expect(await paintOf(faceOf('rest'))).toEqual(rest)
    expect(await paintOf(faceOf('hover'))).toEqual(hover)
    expect(await paintOf(faceOf('press'))).toEqual(press)
    expect(await paintOf(faceOf('focus'))).toEqual(focus)
    expect((await paintOf(faceOf('checked'))).slice(0, 4)).toEqual(
      chosen.slice(0, 4),
    )
    expect((await paintOf(faceOf('unchecked'))).slice(0, 4)).toEqual(
      unchosen.slice(0, 4),
    )
  },
)

test('the pinned look of a control that is off matches the real Decode control for a reader who asked for less motion', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  const real = await paintOf(decodeControl(page))
  const pinned = await paintOf(page.locator('[data-face="disabled"]').first())

  // Assert
  expect(pinned).toEqual(real)
})

test('no two pinned looks of a control are alike: rest, hover, press, focus and disabled each differ in surface, border or outline', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  const paints = await Promise.all(
    ['rest', 'hover', 'press', 'focus', 'disabled'].map(async (look) =>
      (await paintOf(page.locator(`[data-face="${look}"]`).first())).join('|'),
    ),
  )

  // Assert
  expect(new Set(paints).size).toBe(5)
})

// One test for each width the specimen has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, the line stays on the screen, and every control is a target at least 44 px square`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openScramble(page)

    // Act
    const layout = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll('main > div > section button'),
      )
      const line = document
        .querySelector('[data-scramble-cells]')
        ?.getBoundingClientRect()
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        controlCount: controls.length,
        lineRight: line?.right ?? Infinity,
        smallest: Math.min(
          ...controls.flatMap((control) => {
            const box = control.getBoundingClientRect()
            return [box.width, box.height]
          }),
        ),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.controlCount).toBe(4)
    expect(layout.lineRight).toBeLessThanOrEqual(width)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test('the page has no accessibility violations that axe finds: resolved, in the middle of a run, and for less motion', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await openScramble(page)

  // Act
  const resolved = await axeResultsOf(page)
  await decodeControl(page).click()
  const midRun = await axeResultsOf(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(stateName(page)).toHaveText('Reduced motion')
  const reduced = await axeResultsOf(page)

  // Assert
  expect(resolved.violations).toEqual([])
  expect(midRun.violations).toEqual([])
  expect(reduced.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a finger taps Decode to start a run and taps a phrase to decode into it', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openScramble(page)

    // Act
    await decodeControl(page).tap()
    const afterDecode = await stateName(page).textContent()
    await expect(stateName(page)).toHaveText('Resolved', { timeout: RUN_MS })
    await page.getByRole('radio', { name: 'Vault' }).tap()

    // Assert
    expect(afterDecode).not.toBe('Resolved')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      'Vault unlocked',
    )
    await expect(stateName(page)).toHaveText('Resolved', { timeout: RUN_MS })
    expect(await drawnLine(page)).toBe('Vault unlocked')
  })
})
