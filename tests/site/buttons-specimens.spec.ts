import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The specimens this file operates: the copy button, which needs script, and the native controls of the static ones. */
const COPY_PAGE = '/specimens/copy-button--code-and-links'
const GROUP_PAGE = '/specimens/button-group--attached-buttons'
const ICON_PAGE = '/specimens/icon-button--looks-and-states'
const CHEVRON_PAGE = '/specimens/chevron--directions-and-turns'
const TRACK_PAGE = '/specimens/track--grooves'
const PROGRESS_PAGE = '/specimens/progress-indicator--kinds-and-states'
const GAUGE_PAGE = '/specimens/gauge--readouts'
const CLOSE_PAGE = '/specimens/close-button--in-corners'

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The command the code block of the copy button holds. */
const INSTALL_COMMAND = 'garden-cli grow --plot north-bed --seeds 12'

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

/** How long a copy button shows its copying phase at the least, and a turn of the clock past it: {@link COPYING_MINIMUM_MS} (400 ms) of the specimen's model. */
const COPYING_MS = 450

/** How long Copied stays before the button goes back to idle, and a turn of the clock past it: the model's 2 s. */
const COPIED_MS = 2_100

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/** A phone as a test uses it: its page, which the test closes with {@link Phone.close}. */
interface Phone {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the phone's browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen, a mobile browser and a narrow window. It
 * launches a browser of its own, because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @returns The phone.
 */
async function openOnPhone(
  baseURL: string | undefined,
  address: string,
): Promise<Phone> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: baseURL,
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

/**
 * Reads what the system clipboard holds, the way a person pastes it.
 *
 * @param page - The page whose browser holds the clipboard.
 * @returns The clipboard's text.
 */
async function clipboardText(page: Page): Promise<string> {
  return page.evaluate(async () => navigator.clipboard.readText())
}

// Each of the eight pages holds in each window without a sideways scroll
for (const address of [
  COPY_PAGE,
  GROUP_PAGE,
  ICON_PAGE,
  CLOSE_PAGE,
  CHEVRON_PAGE,
  TRACK_PAGE,
  PROGRESS_PAGE,
  GAUGE_PAGE,
]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await page.evaluate(() => {
        const scroller = document.querySelector('main')
        return Math.max(
          document.documentElement.scrollWidth - window.innerWidth,
          (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
        )
      })

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
    })
  }
}

// Every link and control of each page takes a press of a finger over 44 by 44 px, in each window
for (const address of [
  COPY_PAGE,
  GROUP_PAGE,
  ICON_PAGE,
  CLOSE_PAGE,
  CHEVRON_PAGE,
  TRACK_PAGE,
  PROGRESS_PAGE,
  GAUGE_PAGE,
]) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} offers a hit area of 44 by 44 px for every control in a ${String(size.width)} px window`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)
      await openSpecimen(page, address)

      // Act
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}

test('pressing the icon copy button by mouse puts the command on the clipboard, says Copied once, and goes back to idle by itself', async ({
  page,
}) => {
  // Arrange
  // The copying phase (400 ms at least) and the time Copied stays (2 s) are timers of the page: held, the clock stands in
  // each phase while it is read, however slow the machine (#1113)
  await page.clock.install()
  await openSpecimen(page, COPY_PAGE)
  await holdThePageClock(page)
  const button = page.getByRole('button', { name: 'Copy install command' })
  const result = page.getByRole('status').first()

  // Act
  await button.click()

  // Assert
  await expect(button).toHaveAttribute('data-phase', 'copying')
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await turnThePageClock(page, COPYING_MS)
  await expect(button).toHaveAttribute('data-phase', 'copied')
  await expect(result).toHaveText(
    'Copied the install command to the clipboard.',
  )
  expect(await clipboardText(page)).toBe(INSTALL_COMMAND)
  await turnThePageClock(page, COPIED_MS)
  await expect(button).toHaveAttribute('data-phase', 'idle')
  await expect(result).toHaveText('')
})

test('the labelled copy button keeps its width and its place while its words change from Copy invite link to Copied', async ({
  page,
}) => {
  // Arrange
  // The copying phase is a timer of the page (400 ms at least): held, the clock stands in it while it is measured (#1113)
  await page.clock.install()
  await openSpecimen(page, COPY_PAGE)
  await holdThePageClock(page)
  const button = page
    .getByRole('region', { name: 'Link field, button with words' })
    .getByRole('button')
  const before = await button.boundingBox()

  // Act
  await button.click()
  await expect(button).toHaveText('Copying…')
  const whileCopying = await button.boundingBox()
  await turnThePageClock(page, COPYING_MS)
  await expect(button).toHaveText('Copied')
  const whenCopied = await button.boundingBox()

  // Assert
  expect(before).not.toBeNull()
  expect(whileCopying?.width).toBe(before?.width)
  expect(whenCopied?.width).toBe(before?.width)
  expect(whenCopied?.x).toBe(before?.x)
  expect(whenCopied?.y).toBe(before?.y)
})

test('Tab reaches the copy buttons in order, Enter and Space press them, and the focus stays on the button after the press', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, COPY_PAGE)
  const copyCommand = page.getByRole('button', { name: 'Copy install command' })
  const copyLink = page
    .getByRole('region', { name: 'Link field, button with words' })
    .getByRole('button')

  // Act
  // The switch is the first stop, then the first copy button
  await pressTabToControl(page)
  await expect(page.getByRole('switch')).toBeFocused()
  await pressTab(page)
  await expect(copyCommand).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(copyCommand).toHaveAttribute('data-phase', 'copied')
  // The read-only link field is a stop of its own, then the button beside it
  await pressTab(page)
  await expect(page.getByRole('textbox', { name: 'Invite link' })).toBeFocused()
  await pressTab(page)
  await expect(copyLink).toBeFocused()
  await page.keyboard.press('Space')

  // Assert
  await expect(copyLink).toHaveText('Copied')
  await expect(copyLink).toBeFocused()
  expect(await clipboardText(page)).toBe(
    'https://garden.example/join/k7d2-91fa',
  )
})

test('with the clipboard blocked the button says Copy failed, the line says what to do by hand, and the command is selected', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, COPY_PAGE)
  await page.getByRole('switch').click()
  const button = page.getByRole('button', { name: 'Copy install command' })

  // Act
  await button.click()
  const isTouchScreen = await page.evaluate(
    () => window.matchMedia('(pointer: coarse)').matches,
  )

  // Assert
  await expect(button).toHaveAttribute('data-phase', 'failed')
  await expect(page.getByRole('status').first()).toHaveText(
    isTouchScreen
      ? 'Could not copy the install command. It is selected: touch and hold it, then choose Copy.'
      : 'Could not copy the install command. It is selected: press Ctrl+C or Command+C to copy it.',
  )
  const selected = await page.evaluate(() => window.getSelection()?.toString())
  expect(selected).toBe(INSTALL_COMMAND)
})

test('a blocked copy of the link field selects the whole link in the field', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, COPY_PAGE)
  await page.getByRole('switch').click()
  const button = page
    .getByRole('region', { name: 'Link field, button with words' })
    .getByRole('button')

  // Act
  await button.click()

  // Assert
  await expect(button).toHaveText('Copy failed')
  const selection = await page
    .getByRole('textbox', { name: 'Invite link' })
    .evaluate((field) =>
      field instanceof HTMLInputElement
        ? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)
        : '',
    )
  expect(selection).toBe('https://garden.example/join/k7d2-91fa')
})

test('Copy code is off and takes no Tab stop until Make a code fills the field, and then it copies the code', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, COPY_PAGE)
  const copyCode = page
    .getByRole('region', { name: 'Nothing to copy yet, disabled' })
    .getByRole('button')
    .first()

  // Act
  const isDisabledAtStart = await copyCode.isDisabled()
  await page.getByRole('button', { name: 'Make a code' }).click()
  await copyCode.click()

  // Assert
  expect(isDisabledAtStart).toBe(true)
  await expect(page.getByRole('textbox', { name: 'Invite code' })).toHaveValue(
    'SPR-4821',
  )
  await expect(copyCode).toHaveText('Copied')
  expect(await clipboardText(page)).toBe('SPR-4821')
})

test(
  'a tap on the icon copy button copies the command, and the target is at least 44 by 44 px',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, COPY_PAGE)
    const { page } = phone
    const button = page.getByRole('button', { name: 'Copy install command' })

    // Act
    const box = await button.boundingBox()
    await button.tap()

    // Assert
    expect(box?.width).toBeGreaterThanOrEqual(44)
    expect(box?.height).toBeGreaterThanOrEqual(44)
    await expect(button).toHaveAttribute('data-phase', 'copied')
    expect(await clipboardText(page)).toBe(INSTALL_COMMAND)
    await phone.close()
  },
)

test(
  'a tap on the switch makes a tap on a copy button fail on a phone',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, COPY_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('switch').tap()
    await page
      .getByRole('region', { name: 'Link field, button with words' })
      .getByRole('button')
      .tap()

    // Assert
    await expect(
      page.getByRole('button', { name: 'Copy failed' }),
    ).toBeVisible()
    await phone.close()
  },
)

test('the members of a button group keep a Tab stop each, in order', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GROUP_PAGE)
  const group = page.getByRole('group', { name: 'File actions', exact: true })

  // Act
  await group.getByRole('button', { name: 'Copy' }).focus()
  await pressTab(page)
  const secondHasFocus = await group
    .getByRole('button', { name: 'Duplicate' })
    .evaluate((button) => button === document.activeElement)
  await pressTab(page)
  const thirdHasFocus = await group
    .getByRole('button', { name: 'Archive' })
    .evaluate((button) => button === document.activeElement)

  // Assert
  expect(secondHasFocus).toBe(true)
  expect(thirdHasFocus).toBe(true)
})

test('a disabled member of a button group takes no Tab stop, so the focus skips it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GROUP_PAGE)
  const group = page.getByRole('group', { name: 'Export actions', exact: true })

  // Act
  await group.getByRole('button', { name: 'Copy' }).focus()
  await pressTab(page)

  // Assert
  await expect(group.getByRole('button', { name: 'Duplicate' })).toBeDisabled()
  await expect(group.getByRole('button', { name: 'Archive' })).toBeFocused()
})

test('the group on a narrow stage stacks its members into a column', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, GROUP_PAGE)
  const members = page
    .getByRole('group', { name: 'Page actions' })
    .getByRole('button')

  // Act
  const first = await members.nth(0).boundingBox()
  const second = await members.nth(1).boundingBox()

  // Assert
  expect(first).not.toBeNull()
  expect(second?.x).toBe(first?.x)
  expect(second?.y).toBeGreaterThan((first?.y ?? 0) + (first?.height ?? 0) - 2)
})

test('the icon toggle flips with Space and with a click, and its glyph changes from outlined to filled', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ICON_PAGE)
  const toggle = page.getByRole('checkbox', { name: 'Pin note' })
  const filledGlyph = page.locator('.togglebox .on')

  // Act
  await toggle.focus()
  await page.keyboard.press('Space')
  const isOnAfterSpace = await toggle.isChecked()
  const isFilledAfterSpace = await filledGlyph.isVisible()
  await toggle.click({ force: true })

  // Assert
  expect(isOnAfterSpace).toBe(true)
  expect(isFilledAfterSpace).toBe(true)
  await expect(toggle).not.toBeChecked()
  await expect(filledGlyph).toBeHidden()
})

test('an icon button names its action by aria-label, and the loading one says it is busy and stays focusable', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ICON_PAGE)
  const saving = page.getByRole('button', { name: 'Saving note' })

  // Act
  await saving.focus()

  // Assert
  await expect(saving).toHaveAttribute('aria-busy', 'true')
  await expect(saving).toBeFocused()
  await expect(
    page.getByRole('button', { name: 'Delete note' }).first(),
  ).toBeVisible()
})

test('opening a details row turns its chevron a quarter turn from right to down', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSpecimen(page, CHEVRON_PAGE)
  const returns = page.locator('details.acc', { hasText: 'Returns' })
  const glyph = returns.locator('.cv')

  // Act
  const closed = await glyph.evaluate((svg) => getComputedStyle(svg).transform)
  await returns.getByText('Returns').click()
  const open = await glyph.evaluate((svg) => getComputedStyle(svg).transform)

  // Assert
  // A closed row has no transform; an open one is rotated 90 degrees: matrix(0, 1, -1, 0, 0, 0)
  expect(closed).toBe('none')
  expect(open).toBe('matrix(0, 1, -1, 0, 0, 0)')
})

test('a chevron row of the list is a link that Tab reaches, and the row without a chevron is a button', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHEVRON_PAGE)

  // Act
  const account = page.getByRole('link', { name: 'Account' })
  const signOut = page.getByRole('button', { name: 'Sign out' })

  // Assert
  await expect(account).toBeVisible()
  await expect(account.locator('.cv')).toHaveAttribute('aria-hidden', 'true')
  await expect(signOut.locator('.cv')).toHaveCount(0)
})

test('the styled slider moves with the arrow keys and Home and End, and the stepped one lands on the steps', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TRACK_PAGE)
  const brightness = page.getByRole('slider', { name: 'Brightness' })
  const zoom = page.getByRole('slider', { name: 'Zoom, in steps of 25' })

  // Act
  await brightness.focus()
  await page.keyboard.press('ArrowRight')
  const afterArrow = await brightness.inputValue()
  await page.keyboard.press('End')
  const atEnd = await brightness.inputValue()
  await page.keyboard.press('Home')
  const atStart = await brightness.inputValue()
  await zoom.focus()
  await page.keyboard.press('ArrowRight')

  // Assert
  expect(afterArrow).toBe('61')
  expect(atEnd).toBe('100')
  expect(atStart).toBe('0')
  await expect(zoom).toHaveValue('75')
})

test('the switch groove flips with Space and a locked switch takes no Tab stop', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TRACK_PAGE)
  const wifi = page.getByRole('switch', { name: 'Wi-Fi, off' })

  // Act
  await wifi.focus()
  await page.keyboard.press('Space')

  // Assert
  await expect(wifi).toBeChecked()
  await expect(
    page.getByRole('switch', { name: 'Aeroplane mode, off and locked' }),
  ).toBeDisabled()
})

test('every progress element of the progress indicator names its task and carries its value', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, PROGRESS_PAGE)

  // Act
  const bars = await page.locator('progress').evaluateAll((elements) =>
    elements.map((element) =>
      element instanceof HTMLProgressElement
        ? {
            name:
              element.getAttribute('aria-label') ??
              element.getAttribute('aria-labelledby') ??
              '',
            hasValue: element.hasAttribute('value'),
            max: element.max,
          }
        : null,
    ),
  )

  // Assert
  expect(bars.every((bar) => bar !== null && bar.name !== '')).toBe(true)
  // Two bars and two rings have no value attribute: the total is unknown
  expect(bars.filter((bar) => bar !== null && !bar.hasValue)).toHaveLength(4)
})

test('the indeterminate stripe stands still without Play and moves after Play is ticked', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openSpecimen(page, PROGRESS_PAGE)
  const stripe = page.locator('progress.pi:not([value]):not(.still)').first()

  // Act
  const stillName = await stripe.evaluate(
    (element) => getComputedStyle(element).animationName,
  )
  await page.getByLabel('Play the unknown-length loops').check()
  const playingName = await stripe.evaluate(
    (element) => getComputedStyle(element).animationName,
  )

  // Assert
  expect(stillName).toBe('none')
  expect(playingName).toBe('sp-pi-slide')
})

test('with reduced motion the stripe stays still even when Play is ticked', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSpecimen(page, PROGRESS_PAGE)
  await page.getByLabel('Play the unknown-length loops').check()

  // Act
  const names = await page
    .locator('progress:not([value])')
    .evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).animationName),
    )

  // Assert
  expect(names).toEqual(['none', 'none', 'none', 'none'])
})

test('every gauge that reads a value is a meter with a range and a value text, and the no-reading arc says so', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAUGE_PAGE)

  // Act
  const meters = await page
    .locator('svg[role="meter"]')
    .evaluateAll((elements) =>
      elements.map((element) => ({
        name: element.getAttribute('aria-label'),
        min: element.getAttribute('aria-valuemin'),
        max: element.getAttribute('aria-valuemax'),
        now: element.getAttribute('aria-valuenow'),
        text: element.getAttribute('aria-valuetext'),
      })),
    )

  // Assert
  expect(meters).toHaveLength(6)
  expect(
    meters.every(
      (meter) =>
        meter.min !== null &&
        meter.max !== null &&
        meter.now !== null &&
        meter.text !== null,
    ),
  ).toBe(true)
  await expect(page.getByRole('img', { name: 'No reading' })).toBeVisible()
})

test('the close button names what it closes and its cross is hidden from assistive technology', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CLOSE_PAGE)

  // Act
  const names = await page
    .getByRole('button', { name: /^(Close|Remove)/u })
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label')),
    )
  const crosses = await page
    .locator('.cb svg.x')
    .evaluateAll((svgs) => svgs.map((svg) => svg.getAttribute('aria-hidden')))

  // Assert
  expect(names).toContain('Close dialog')
  expect(names).toContain('Close notification')
  expect(names).toContain('Remove Vegan')
  expect(new Set(crosses)).toEqual(new Set(['true']))
})
