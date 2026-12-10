import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The five specimens of this group that are markup and style, and the four that run with script. */
const STATIC_PAGES = [
  '/specimens/required-field-indicator--badge-in-label-cell',
  '/specimens/required-field-indicator--optional-word-after-label',
  '/specimens/required-field-indicator--required-word-after-label',
  '/specimens/form--personal-details-step',
  '/specimens/form-field--password-and-repeat-pair',
] as const

/** The four specimens that run with script. */
const SCRIPT_PAGES = [
  '/specimens/inline-validation--password-rule-checklist',
  '/specimens/character-counter--per-field-limits',
  '/specimens/error-message--browser-validation-bubble',
  '/specimens/error-message--table-form-all-errors',
] as const

/** Every specimen of the group. */
const PAGES = [...STATIC_PAGES, ...SCRIPT_PAGES] as const

const [BADGE_PAGE, OPTIONAL_PAGE, REQUIRED_WORD_PAGE, DETAILS_PAGE, PAIR_PAGE] =
  STATIC_PAGES
const [PASSWORD_PAGE, LIMITS_PAGE, BUBBLE_PAGE, TABLE_PAGE] = SCRIPT_PAGES

/** The windows the specimens must hold in without a sideways scroll: the stage's phone window, a phone, a tablet and a laptop. */
const WIDTHS = [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen and waits until its island has run. A static specimen has no island of its own to wait for, but the
 * host marks the page ready for it as well.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** A phone as a test uses it: the page, open on the specimen, and the way to close its browser. */
interface Phone {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the phone's browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen (so `any-pointer: coarse` holds, which
 * the specimens' 44 px sizes answer to), a mobile browser and a narrow window.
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
 * Reads how far the page reaches past its window, sideways.
 *
 * @param page - The page.
 * @returns The widest overflow in CSS pixels; zero or less when nothing reaches past.
 */
async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

/**
 * Runs axe on the page as it stands now.
 *
 * @param page - The page.
 * @returns The ids of the rules that were broken.
 */
async function violationsOf(page: Page): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map((violation) => violation.id)
}

/**
 * Runs axe on the page as it stands now, and again with the page's scrolling area taken to its foot, so that what lies
 * below the window's first screen is read too: axe reads the colours of what lies inside the window, and a state key
 * that a reserved room pushed below the fold (the table form's, 284px lower) would go unread, the way it did on an
 * iPad whose window held it on the page that had no room.
 *
 * @param page - The page.
 * @returns The ids of the rules that were broken, the top of the page's first and its foot's after them.
 */
async function violationsOfWholePage(page: Page): Promise<string[]> {
  const atTheTop = await violationsOf(page)
  await page.locator('main').evaluate((scroller) => {
    scroller.scrollTo({ top: scroller.scrollHeight })
  })
  const atTheFoot = await violationsOf(page)
  await page.locator('main').evaluate((scroller) => {
    scroller.scrollTo({ top: 0 })
  })
  return [...atTheTop, ...atTheFoot]
}

// Every specimen holds in each window without a sideways scroll, and axe finds nothing in it
for (const address of PAGES) {
  // Each window gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await sidewaysOverflow(page)
      const violations = await violationsOf(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(violations).toEqual([])
    })
  }

  test(`${address} gives every control a 44 px target on a touch screen @chromium`, async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, address)

    // Act
    const areas = await measureHitAreas(phone.page.locator('html'))

    // Assert
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
    expect(
      Math.min(
        FINGER_PX,
        ...areas.map(({ hit }) => Math.min(hit.width, hit.height)),
      ),
    ).toBe(FINGER_PX)
    await phone.close()
  })

  test(`${address} draws a focus mark on every control the keyboard reaches`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, address)
    const marks: boolean[] = []

    // Act
    // Each stop of the page in turn, with a guard against a page that holds the focus in a loop
    for (let stop = 0; stop < 30; stop += 1) {
      await pressTab(page)
      const mark = await page.evaluate(() => {
        const element = document.activeElement
        // A stop that is the page itself, a scrolling area or a hidden radio (its button draws the ring) is no control to judge
        if (
          element === null ||
          element === document.body ||
          element.matches('input[type="radio"]') ||
          !element.matches('a[href], button, input, select, textarea')
        ) {
          return null
        }
        const style = getComputedStyle(element)
        return style.outlineStyle !== 'none' && style.outlineWidth !== '0px'
      })
      // Only a control of the specimen counts
      if (mark !== null) {
        marks.push(mark)
      }
    }

    // Assert
    expect(marks.length).toBeGreaterThan(0)
    expect(marks.every(Boolean)).toBe(true)
  })
}

test.describe('the badge in the label cell', () => {
  test('a reader who types in a required box and clears it is told in words that it must be filled', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BADGE_PAGE)
    const box = page.getByRole('textbox', { name: /Order name/u })

    // Act
    await box.fill('Spring seed order')
    await box.fill('')
    await page.getByRole('textbox', { name: 'Shop name' }).focus()

    // Assert
    await expect(
      page
        .locator('.rb-cell', { has: page.locator('#rb-order') })
        .getByRole('alert'),
    ).toBeVisible()
  })

  test('names the requirement in the label of each required box, and leaves an optional box unmarked', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BADGE_PAGE)

    // Act
    const required = page.getByRole('textbox', { name: /Required/u })
    const optional = page.getByRole('textbox', { name: 'Shop name' })

    // Assert
    await expect(required).toHaveCount(2)
    await expect(required.first()).toHaveAttribute('required', '')
    await expect(optional).not.toHaveAttribute('required', '')
  })
})

test.describe('the optional word after the label', () => {
  test('keeps the main button live with nothing typed, and answers a press with the note that stands for the real page', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, OPTIONAL_PAGE)

    // Act
    await page.getByRole('link', { name: 'Create folder' }).click()

    // Assert
    await expect(
      page.getByText('A real page makes the folder here.'),
    ).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveValue('')
  })

  test('says Optional in the label of the one box', async ({ page }) => {
    // Arrange
    await openSpecimen(page, OPTIONAL_PAGE)

    // Act
    const box = page.getByRole('textbox', { name: 'Folder name Optional' })

    // Assert
    await expect(box).toBeVisible()
  })
})

test.describe('the required word after the label', () => {
  test('says Required in the label of the one marked box and nothing in the other', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, REQUIRED_WORD_PAGE)

    // Act
    const marked = page.getByRole('textbox', { name: 'Studio name Required' })
    const plain = page.getByRole('textbox', {
      name: 'What does your studio make?',
    })

    // Assert
    await expect(marked).toHaveAttribute('required', '')
    await expect(plain).not.toHaveAttribute('required', '')
  })

  test('with the keyboard the help link answers with the note that stands for the real page', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, REQUIRED_WORD_PAGE)
    const link = page.getByRole('link', { name: 'Open the name ideas' })
    await link.focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(
      page.getByText('A real page lists name ideas here.'),
    ).toBeVisible()
  })
})

test.describe('the personal details step', () => {
  test('moves the choice with the arrow keys and draws the ring round the whole button', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, DETAILS_PAGE)
    await page.locator('#pd-day').focus()

    // Act
    // The keyboard reader arrives at the group by Tab, and then moves the choice with an arrow key
    await pressTab(page)
    await expect(page.getByRole('radio', { name: 'Standard' })).toBeFocused()
    await page.keyboard.press('ArrowRight')

    // Assert
    await expect(page.getByRole('radio', { name: 'Large print' })).toBeChecked()
    const ring = await page.evaluate(() => {
      const label = document.querySelector('.pd-choice:has(:checked:focus)')
      return label === null ? 'none' : getComputedStyle(label).outlineStyle
    })
    expect(ring).toBe('solid')
  })

  test('a tap on a choice selects it on a touch screen @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, DETAILS_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('radio', { name: 'Large print' }).tap()

    // Assert
    await expect(page.getByRole('radio', { name: 'Large print' })).toBeChecked()
    await phone.close()
  })

  test('the one button states the consent just above it and answers with the note that stands for the real page', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, DETAILS_PAGE)

    // Act
    await page.getByRole('link', { name: 'Agree and continue' }).click()

    // Assert
    await expect(
      page.getByText('A real page moves to step 3 here.'),
    ).toBeVisible()
  })
})

test.describe('the password and repeat pair', () => {
  test('a password that breaks the rule gets the error under the first box, and one that keeps it does not', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAIR_PAGE)
    const first = page.locator('#pp-first')
    const error = page.locator('.pp-cell', { has: first }).getByRole('alert')

    // Act
    await first.fill('short')
    await first.blur()
    const shownForShort = await error.isVisible()
    await first.fill('alder2026')
    await first.blur()
    const shownForGood = await error.isVisible()

    // Assert
    expect(shownForShort).toBe(true)
    expect(shownForGood).toBe(false)
  })

  test('stands the rule under the first box before anything is typed, tied to the box', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAIR_PAGE)

    // Act
    const first = page.locator('#pp-first')

    // Assert
    await expect(first).toHaveAttribute('aria-describedby', 'pp-rule')
    await expect(page.locator('#pp-rule')).toHaveText(
      'Use 8 to 16 letters and digits. Pasting is fine.',
    )
  })
})

test.describe('the password rule checklist', () => {
  test('switches a rule on as the typed value meets it, and calls none wrong while the reader is still typing', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PASSWORD_PAGE)
    const box = page.locator('input').first()

    // Act
    await box.fill('alder')

    // Assert
    const statuses = await page
      .locator('[data-rules] [data-status]')
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-status')))
    expect(statuses).toEqual(['pending', 'pending', 'met'])
    await expect(box).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('with the keyboard the rules fail once the reader leaves the box, and the status line says which', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PASSWORD_PAGE)
    const box = page.locator('input').first()
    await box.focus()
    await page.keyboard.type('alder')

    // Act
    // The eye is inside the box, so the second Tab is the one that leaves it
    await pressTab(page)
    await pressTab(page)

    // Assert
    const statuses = await page
      .locator('[data-rules] [data-status]')
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-status')))
    expect(statuses).toEqual(['failed', 'failed', 'met'])
    await expect(page.getByRole('status')).toHaveText(
      '1 of 3 rules are met. Not met: length, letters and digits.',
    )
  })

  test('the eye shows the characters with the keyboard and keeps its pressed state', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PASSWORD_PAGE)
    const box = page.locator('input').first()
    await box.focus()
    await box.fill('alder2026')

    // Act
    await pressTab(page)
    await page.keyboard.press('Enter')

    // Assert
    await expect(box).toHaveAttribute('type', 'text')
    await expect(
      page.getByRole('button', { name: 'Show password' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('a send that meets every rule says the password is saved, and the status line speaks once the last rule is met', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PASSWORD_PAGE)
    const box = page.locator('input').first()

    // Act
    await box.fill('alder2026')
    await expect(page.getByRole('status')).toHaveText('All 3 rules are met.')
    await page.getByRole('button', { name: 'Set password' }).click()

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      'Password saved. Nothing leaves this page.',
    )
  })

  test('has no accessibility violation in any state of the key: at rest, partly met, all met, failed and revealed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PASSWORD_PAGE)
    const box = page.locator('input').first()
    const found: string[] = []

    // Act
    found.push(...(await violationsOf(page)))
    await box.fill('alder')
    found.push(...(await violationsOf(page)))
    await box.fill('alder2026')
    found.push(...(await violationsOf(page)))
    await box.fill('alder')
    await page.getByRole('button', { name: 'Set password' }).click()
    found.push(...(await violationsOf(page)))
    await page.getByRole('button', { name: 'Show password' }).click()
    found.push(...(await violationsOf(page)))

    // Assert
    expect(found).toEqual([])
  })

  test('the key\'s "Left with a failure" box draws the rose edge of the live box that failed, and "All met" the white of the live box at rest', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, PASSWORD_PAGE)
    const box = page.locator('input').first()
    const restEdge = await box.evaluate(
      (element) => getComputedStyle(element).borderTopColor,
    )
    await box.fill('alder')
    await box.blur()
    await expect(box).toHaveAttribute('aria-invalid', 'true')
    const failedEdge = await box.evaluate(
      (element) => getComputedStyle(element).borderTopColor,
    )

    // Act
    const sampleEdges = await page
      .locator('li')
      .filter({ has: page.locator('h3') })
      .evaluateAll((items) =>
        Object.fromEntries(
          items.map((item) => {
            const sampleBox = item
              .querySelector('svg')
              ?.closest('span')?.parentElement
            return [
              item.querySelector('h3')?.textContent ?? '',
              sampleBox ? getComputedStyle(sampleBox).borderTopColor : '',
            ]
          }),
        ),
      )

    // Assert
    // The failure's rose lost to the rest's white, whose rule stands later in the style sheet
    expect(failedEdge).not.toBe(restEdge)
    expect(sampleEdges['Left with a failure']).toBe(failedEdge)
    expect(sampleEdges['All met']).toBe(restEdge)
  })

  test('a masked sample of the key draws its dots as the live box does: 6.2 px apart, one for each character', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PASSWORD_PAGE)
    const partlyMet = page
      .locator('li')
      .filter({ has: page.locator('h3', { hasText: 'Partly met' }) })

    // Act
    const mask = await partlyMet.evaluate((item) => {
      const value = item
        .querySelector('svg')
        ?.closest('span')
        ?.parentElement?.querySelector('span')
      const text = value?.textContent ?? ''
      return {
        dots: Array.from(text).length,
        pitch: (value?.getBoundingClientRect().width ?? 0) / text.length,
      }
    })

    // Assert
    // The samples drew dots 12 px apart and 6 px wide, twice the live box's
    expect(mask.dots).toBe(5)
    expect(mask.pitch).toBeCloseTo(6.2, 1)
  })

  test('on a touch screen a tap on the eye shows the characters @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, PASSWORD_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Show password' }).tap()

    // Assert
    await expect(page.locator('input').first()).toHaveAttribute('type', 'text')
    await phone.close()
  })
})

test.describe('the per-field limits', () => {
  test('counts each box against its own limit and says which box crossed a line', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, LIMITS_PAGE)
    const given = page.getByRole('textbox', { name: /Given name$/u })
    const said = page.getByRole('textbox', {
      name: /Given name, as it is said/u,
    })

    // Act
    await given.fill('Alder-of-the-hall-gate-key')
    await said.fill('Alder-of-the-hall-gate-key')

    // Assert
    await expect(page.locator('[data-counter="given"]')).toHaveText(
      '26 / 20 · 6 over',
    )
    await expect(page.locator('[data-counter="given-said"]')).toHaveText(
      '26 / 40',
    )
    await expect(given).toHaveAttribute('aria-invalid', 'true')
    await expect(said).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('keeps the example inside the box above the value after the box is filled', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, LIMITS_PAGE)
    const given = page.getByRole('textbox', { name: /Given name$/u })

    // Act
    await given.fill('Alder')

    // Assert
    await expect(
      page
        .locator('section[aria-labelledby="tag-heading"]')
        .getByText('e.g. Alder', { exact: true }),
    ).toBeVisible()
  })

  test('has no accessibility violation in the states of the key: empty, near the limit and over it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, LIMITS_PAGE)
    const found: string[] = []

    // Act
    found.push(...(await violationsOf(page)))
    await page
      .getByRole('button', { name: 'Fill the boxes', exact: true })
      .click()
    found.push(...(await violationsOf(page)))
    await page
      .getByRole('textbox', { name: /Given name$/u })
      .fill('Alder-of-the-hall')
    found.push(...(await violationsOf(page)))
    await page.getByRole('button', { name: 'Overfill the boxes' }).click()
    found.push(...(await violationsOf(page)))

    // Assert
    expect(found).toEqual([])
  })

  test('on a touch screen a tap on Overfill the boxes marks all four boxes over their limits @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, LIMITS_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Overfill the boxes' }).tap()

    // Assert
    await expect(page.locator('input[aria-invalid="true"]')).toHaveCount(4)
    await phone.close()
  })
})

test.describe('the browser validation bubble', () => {
  test('a send with an empty box is refused by the browser, which puts the focus in the box, and the page repeats it in words', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BUBBLE_PAGE)

    // Act
    await page.getByRole('button', { name: 'Log in' }).click()

    // Assert
    await expect(page.locator('#email-problem')).toHaveText(
      'Enter your email address.',
    )
    await expect(
      page.getByRole('textbox', { name: 'Email address' }),
    ).toBeFocused()
    await expect(
      page.getByRole('textbox', { name: 'Email address' }),
    ).toHaveAttribute('aria-describedby', 'email-problem')
  })

  test('a wrong address is refused and the page quotes what was typed, and a good address after it says the address is fixed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BUBBLE_PAGE)
    const box = page.getByRole('textbox', { name: 'Email address' })
    await box.fill('alder.brindle')

    // Act
    await page.getByRole('button', { name: 'Log in' }).click()
    const refused = await page.locator('#email-problem').textContent()
    await box.fill('alder@example.com')

    // Assert
    expect(refused).toBe(
      'Include an @ in the address. "alder.brindle" has none.',
    )
    await expect(
      page.locator('form').getByText('Fixed: the address looks right.'),
    ).toBeVisible()
    await expect(page.locator('#email-problem')).toHaveCount(0)
  })

  test('a good address is accepted by the browser and the status line says it was sent', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BUBBLE_PAGE)
    await page
      .getByRole('textbox', { name: 'Email address' })
      .fill('alder@example.com')

    // Act
    await page.getByRole('button', { name: 'Log in' }).click()

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      'Signed in. Nothing leaves this page.',
    )
  })

  test('has no accessibility violation at rest, once refused and once fixed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BUBBLE_PAGE)
    const found: string[] = []

    // Act
    found.push(...(await violationsOf(page)))
    await page.getByRole('button', { name: 'Type a wrong address' }).click()
    await page.getByRole('button', { name: 'Log in' }).click()
    found.push(...(await violationsOf(page)))
    await page.getByRole('button', { name: 'Type a good address' }).click()
    found.push(...(await violationsOf(page)))

    // Assert
    expect(found).toEqual([])
  })

  test('on a touch screen a tap on Log in with an empty box shows the page line @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, BUBBLE_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Log in' }).tap()

    // Assert
    await expect(page.locator('#email-problem')).toBeVisible()
    await phone.close()
  })
})

test.describe('all errors at once, per part', () => {
  test('a refused send of an empty form reports ten parts at once and puts the focus on the first', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, TABLE_PAGE)

    // Act
    await page.getByRole('button', { name: 'Send membership' }).click()

    // Assert
    await expect(page.locator('ul li[id^="message-"]')).toHaveCount(10)
    await expect(page.locator('#part-given')).toBeFocused()
    await expect(page.getByRole('status')).toHaveText(
      '10 parts need attention. The focus is on the first.',
    )
  })

  test('puts the sentence of a split value under the box that is wrong, and takes it away when that box is complete', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, TABLE_PAGE)
    await page.locator('#part-post-area').fill('12')
    await page.getByRole('button', { name: 'Send membership' }).click()

    // Act
    const shownBefore = await page
      .locator('form')
      .getByText('Error: Enter part 2 of the postcode.')
      .isVisible()
    await page.locator('#part-post-block').fill('345')

    // Assert
    expect(shownBefore).toBe(true)
    await expect(
      page.locator('form').getByText('Error: Enter part 2 of the postcode.'),
    ).toHaveCount(0)
    await expect(page.locator('ul li[id^="message-"]')).toHaveCount(8)
  })

  test('keeps the lookup dim until the postcode is complete, and fills the region and the town when it is pressed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, TABLE_PAGE)
    const lookup = page.getByRole('button', { name: 'Look up the address' })
    await expect(lookup).toBeDisabled()

    // Act
    await page.locator('#part-post-area').fill('12')
    await page.locator('#part-post-block').fill('345')
    await expect(lookup).toBeEnabled()
    await lookup.click()

    // Assert
    await expect(page.locator('#part-region')).toHaveValue('Northvale')
    await expect(page.locator('#part-town')).toHaveValue('Alderford')
  })

  test('has no accessibility violation at rest, once refused, partly fixed and whole', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, TABLE_PAGE)
    const found: string[] = []

    // Act
    found.push(...(await violationsOfWholePage(page)))
    await page.getByRole('button', { name: 'Send membership' }).click()
    found.push(...(await violationsOfWholePage(page)))
    await page.locator('#part-given').fill('Alder')
    found.push(...(await violationsOfWholePage(page)))
    await page.locator('#part-family').fill('Brindle')
    await page.locator('#part-post-area').fill('12')
    await page.locator('#part-post-block').fill('345')
    await page.getByRole('button', { name: 'Look up the address' }).click()
    await page.locator('#part-street').fill('4 Mill Row')
    await page.locator('#part-phone-1').fill('123')
    await page.locator('#part-phone-2').fill('456')
    await page.locator('#part-phone-3').fill('7890')
    found.push(...(await violationsOfWholePage(page)))

    // Assert
    expect(found).toEqual([])
  })

  test('on a touch screen a tap on Send membership shows every sentence and keeps each box a 44 px target @chromium', async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, TABLE_PAGE)
    const { page } = phone

    // Act
    await page.getByRole('button', { name: 'Send membership' }).tap()
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    await expect(page.locator('ul li[id^="message-"]')).toHaveCount(10)
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
    await phone.close()
  })
})

/** The two required rows of the badge page, by the id of their box: "Order name" and "Pick-up person". */
const BADGE_ROW_BOXES = ['rb-order', 'rb-person'] as const

/**
 * Measures where the Required badge of a row stands against its label: the gap between the label's words and the badge,
 * and the gap between the badge's right edge and the label cell's right edge.
 *
 * @param page - The page with the badge specimen.
 * @param boxId - The id of the row's box, which its label points at.
 * @returns `gap`: pixels from the end of the words to the start of the badge; `edge`: pixels from the end of the badge to
 * the end of the label cell.
 */
async function badgeAgainstLabel(
  page: Page,
  boxId: string,
): Promise<{ gap: number; edge: number }> {
  return page.locator(`label[for="${boxId}"]`).evaluate((cell) => {
    const words = cell.firstElementChild
    const badge = cell.querySelector('.rb-badge')
    // A row without its words or its badge is a fault of the page, not a number to compare
    if (words === null || badge === null) {
      throw new Error('The label has no words or no badge.')
    }
    return {
      gap:
        badge.getBoundingClientRect().left -
        words.getBoundingClientRect().right,
      edge:
        cell.getBoundingClientRect().right -
        badge.getBoundingClientRect().right,
    }
  })
}

// Under 40rem the rows stack, and the badge follows its label
for (const width of [342, 390]) {
  test(`the Required badge stays within 16 px of its label when the rows stack at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await openSpecimen(page, BADGE_PAGE)

    // Act
    const measures = await Promise.all(
      BADGE_ROW_BOXES.map(async (boxId) => badgeAgainstLabel(page, boxId)),
    )

    // Assert
    for (const { gap } of measures) {
      expect(gap).toBeGreaterThan(0)
      expect(gap).toBeLessThanOrEqual(16)
    }
  })
}

// From 40rem the label cell is a column beside the box, and the badge stands at the cell's edge
for (const width of [768, 1280]) {
  test(`the Required badge stands at the right edge of the label cell beside the box at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 720 })
    await openSpecimen(page, BADGE_PAGE)

    // Act
    const { edge } = await badgeAgainstLabel(page, 'rb-order')

    // Assert
    // The cell's 16 px of padding and its 1 px rule stand between the badge and the cell's edge
    expect(edge).toBeGreaterThan(16.5)
    expect(edge).toBeLessThan(17.5)
  })
}

// protects=axe finds no colour that is too faint in the table form on a touch screen at a tablet's width, with the whole page read (the top of it and its foot), at rest, once refused, partly fixed and whole; fails_when=words of the state key's pinned samples fall under 4.5:1 (the dimmed Look up the address sample was 3.13:1, which the iPad run of the suite read), or a state's picture falls below the window and is not read; no_claim=a pointer's own sizes, which touch.spec.ts holds
for (const size of [
  { width: 768, height: 1024 },
  { width: 1024, height: 1366 },
]) {
  test.describe(`all errors at once, per part, on a touch screen at ${String(size.width)} px`, () => {
    test.use({ hasTouch: true, viewport: size })

    test('has no accessibility violation at rest, once refused, partly fixed and whole, with the page read to its foot', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, TABLE_PAGE)
      const found: string[] = []

      // Act
      found.push(...(await violationsOfWholePage(page)))
      await page.getByRole('button', { name: 'Send membership' }).tap()
      found.push(...(await violationsOfWholePage(page)))
      await page.locator('#part-given').fill('Alder')
      found.push(...(await violationsOfWholePage(page)))
      await page.locator('#part-family').fill('Brindle')
      await page.locator('#part-post-area').fill('12')
      await page.locator('#part-post-block').fill('345')
      await page.getByRole('button', { name: 'Look up the address' }).tap()
      await page.locator('#part-street').fill('4 Mill Row')
      await page.locator('#part-phone-1').fill('123')
      await page.locator('#part-phone-2').fill('456')
      await page.locator('#part-phone-3').fill('7890')
      found.push(...(await violationsOfWholePage(page)))

      // Assert
      expect(found).toEqual([])
    })
  })
}
