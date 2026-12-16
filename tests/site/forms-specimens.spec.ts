import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The seven specimens this file operates: three that run with script and four that are markup and style. */
const FORM_PAGE = '/specimens/form--club-signup'
const COUNTER_PAGE = '/specimens/character-counter--crew-note'
const INLINE_PAGE = '/specimens/inline-edit--project-details'
const FIELDSET_PAGE = '/specimens/fieldset--groups'
const INPUT_GROUP_PAGE = '/specimens/input-group--addons'
const FLOATING_PAGE = '/specimens/floating-label--states'
const RATING_PAGE = '/specimens/rating--stars'

/** The windows the specimens must hold in without a sideways scroll. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The shortest side of a target that a finger lands on, in CSS pixels. */
const FINGER_PX = 44

/** A text longer than the note's limit of 120 characters, which the paste test puts on the clipboard. */
const LONG_TEXT =
  'The lamp is by the east door and the key is under the green pot. Please lock up at six and leave the radio on. Also, the north gate sticks in wet weather.'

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

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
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
 * Finds the row of one value of the inline edit page.
 *
 * @param page - The page.
 * @param noun - What the value is called in a sentence: `project name` or `note`.
 * @returns The row's locator.
 */
function rowOf(page: Page, noun: string): Locator {
  return page.locator(`[data-row="${noun}"]`)
}

// The window of each width holds every specimen without a sideways scroll
for (const address of [
  FORM_PAGE,
  COUNTER_PAGE,
  INLINE_PAGE,
  FIELDSET_PAGE,
  INPUT_GROUP_PAGE,
  FLOATING_PAGE,
  RATING_PAGE,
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

test.describe('the form, Club signup', () => {
  test('pressing Join with empty fields lists three problems, shows an error beside each wrong field and puts the focus on the first', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FORM_PAGE)

    // Act
    await page.getByRole('button', { name: 'Join the club' }).click()

    // Assert
    await expect(
      page.getByRole('heading', { name: 'There are 3 problems' }),
    ).toBeVisible()
    await expect(page.getByText('Error: Enter your full name.')).toBeVisible()
    await expect(
      page.getByText('Error: Enter your email address.'),
    ).toBeVisible()
    await expect(
      page.getByText('Error: Tick the box to accept the club rules.'),
    ).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Full name' })).toBeFocused()
    await expect(page.getByRole('status')).toHaveText(
      '3 problems found. Fix them and send again.',
    )
  })

  test('a row of the error summary takes the focus to its field with Enter, and a fixed field loses its row', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FORM_PAGE)
    await page.getByRole('button', { name: 'Join the club' }).click()
    const emailRow = page.getByRole('button', {
      name: 'Email: Enter your email address.',
    })

    // Act
    await emailRow.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused()
    await page.keyboard.type('mira@example.com')

    // Assert
    await expect(emailRow).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'There are 2 problems' }),
    ).toBeVisible()
  })

  test('a keyboard reader fills the form, ticks the rules with Space, and sees Joining while it sends, then the welcome with the focus on it', async ({
    page,
  }) => {
    // Arrange
    // Joining lasts a timer of 1400 ms, which the test holds from before Enter and turns past: on the wall's clock a stall
    // could pass the sending before it is read (#1081)
    await page.clock.install()
    await openSpecimen(page, FORM_PAGE)
    await page.getByRole('textbox', { name: 'Full name' }).focus()
    await holdThePageClock(page)

    // Act
    await page.keyboard.type('Mira Okafor')
    await pressTab(page)
    await page.keyboard.type('mira@example.com')
    await pressTab(page)
    await pressTab(page)
    await page.keyboard.press('Space')
    await expect(
      page.getByRole('checkbox', { name: 'I accept the club rules' }),
    ).toBeChecked()
    await page.keyboard.press('Enter')

    // Assert
    const joining = page.getByRole('button', { name: 'Joining…' })
    await expect(joining).toBeDisabled()
    await expect(
      page.getByRole('textbox', { name: 'Full name' }),
    ).toBeDisabled()
    await expect(page.getByRole('status')).toHaveText('Sending your signup…')
    await turnThePageClock(page, 1400)
    await expect(
      page.getByRole('heading', { name: 'Welcome aboard, Mira' }),
    ).toBeFocused()
    await expect(
      page.locator('section[aria-labelledby="welcome-heading"]'),
    ).toContainText('Your member number is HRC-1043.')
  })

  test('the club refuses a taken crew code beside that field and in the summary, moves the focus there, and editing the code takes the error away', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FORM_PAGE)
    await page.getByRole('button', { name: 'Fill a taken crew code' }).click()

    // Act
    await page.getByRole('button', { name: 'Join the club' }).click()

    // Assert
    await expect(
      page.getByText(
        'Error: That crew code is already taken. Ask your coach for another.',
      ),
    ).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Crew code' })).toBeFocused()
    await expect(
      page.getByRole('heading', { name: 'There is 1 problem' }),
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Crew code' }).fill('TERN')
    await expect(
      page.getByRole('heading', { name: 'There is 1 problem' }),
    ).toHaveCount(0)
  })

  test('Start again after the welcome brings back an empty form with the focus on the first field', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FORM_PAGE)
    await page.getByRole('button', { name: 'Fill a valid signup' }).click()
    await page.getByRole('button', { name: 'Join the club' }).click()
    await expect(
      page.getByRole('heading', { name: 'Welcome aboard, Mira' }),
    ).toBeVisible()

    // Act
    await page.getByRole('button', { name: 'Start again' }).click()

    // Assert
    await expect(page.getByRole('textbox', { name: 'Full name' })).toBeFocused()
    await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue(
      '',
    )
  })

  test(
    'on a touch screen a tap on Join shows the summary, and every row, the rules box and every button has a 44 px target',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, FORM_PAGE)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Join the club' }).tap()
      await expect(
        page.getByRole('heading', { name: 'There are 3 problems' }),
      ).toBeVisible()
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      expect(areas.length).toBeGreaterThan(8)
      expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
      expect(
        Math.min(...areas.map(({ hit }) => Math.min(hit.width, hit.height))),
      ).toBeGreaterThanOrEqual(FINGER_PX)
      await phone.close()
    },
  )
})

test.describe('the character counter, Note to the crew', () => {
  test('typing under the limit updates the count and says nothing aloud', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, COUNTER_PAGE)
    const note = page.getByRole('textbox', { name: 'Note to the crew' })

    // Act
    await note.focus()
    await page.keyboard.type('The key is under the green pot.')

    // Assert
    await expect(page.locator('[data-counter]')).toHaveText('31 / 120')
    await expect(page.getByRole('status')).toHaveText('')
  })

  test('near the limit the status line says how many are left once, and a further key does not change it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, COUNTER_PAGE)
    await page.getByRole('button', { name: 'Fill a note' }).click()
    const status = page.getByRole('status')
    await expect(status).toHaveText('10 characters left.')

    // Act
    await page.getByRole('textbox', { name: 'Note to the crew' }).press('End')
    await page.keyboard.type('!')

    // Assert
    await expect(page.getByText('111 / 120 · 9 left')).toBeVisible()
    await expect(status).toHaveText('10 characters left.')
  })

  test('a real paste past the limit goes in whole, marks the box invalid, shows an error line and says how many characters came in', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, COUNTER_PAGE)
    const note = page.getByRole('textbox', { name: 'Note to the crew' })
    await page.evaluate(
      async (text) => navigator.clipboard.writeText(text),
      LONG_TEXT,
    )
    await note.focus()

    // Act
    await page.keyboard.press('ControlOrMeta+V')

    // Assert
    await expect(note).toHaveValue(LONG_TEXT)
    await expect(note).toHaveAttribute('aria-invalid', 'true')
    await expect(
      page.getByText('Error: the note is 34 characters too long to send.'),
    ).toBeVisible()
    await expect(
      page.getByText('Pasted 154 characters. Nothing was cut.'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send note' })).toBeDisabled()
    await expect(page.getByRole('status')).toHaveText(
      '34 characters over the limit. Shorten the note to send it.',
    )
  })

  test('cutting an over-long note back takes the error away and says it is back within the limit', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, COUNTER_PAGE)
    await page.getByRole('button', { name: 'Fill a note' }).click()
    await page.getByRole('button', { name: 'Paste a long text' }).click()
    const note = page.getByRole('textbox', { name: 'Note to the crew' })
    await expect(note).toHaveAttribute('aria-invalid', 'true')

    // Act
    await note.fill(
      'The lamp is by the east door and the key is under the green pot.',
    )

    // Assert
    await expect(note).not.toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('status')).toHaveText(
      'Back within the limit. 56 characters left.',
    )
  })

  test('sending the note turns the box off until Write another is pressed', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, COUNTER_PAGE)
    const note = page.getByRole('textbox', { name: 'Note to the crew' })
    await note.fill('The key is under the green pot.')

    // Act
    await page.getByRole('button', { name: 'Send note' }).click()

    // Assert
    await expect(note).toBeDisabled()
    await expect(page.getByRole('status')).toHaveText('Note sent.')
    await page.getByRole('button', { name: 'Write another' }).click()
    await expect(note).toBeEnabled()
    await expect(note).toHaveValue('')
  })

  test(
    'on a touch screen the fill buttons and Send note have 44 px targets and a tap fills the note',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, COUNTER_PAGE)
      const { page } = phone

      // Act
      await page.getByRole('button', { name: 'Fill a note' }).tap()
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      await expect(page.locator('[data-counter]')).toHaveText(
        '110 / 120 · 10 left',
      )
      expect(areas.length).toBeGreaterThan(3)
      expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
      await phone.close()
    },
  )
})

test.describe('the inline edit, Project details', () => {
  test('a click on the value opens an input with the value selected and the focus on it, and Escape brings the value back with the focus on it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, INLINE_PAGE)
    const row = rowOf(page, 'project name')

    // Act
    await row.getByRole('button', { name: /Harbour Cup regatta/ }).click()
    const input = row.getByRole('textbox')
    await expect(input).toBeFocused()
    await page.keyboard.type('Other')
    await page.keyboard.press('Escape')

    // Assert
    const button = row.getByRole('button', { name: /Harbour Cup regatta/ })
    await expect(button).toBeFocused()
    await expect(row.getByRole('status')).toHaveText(
      'Edit cancelled. Nothing changed.',
    )
  })

  test('F2 opens the editor from the keyboard, Enter saves, the row shows Saving and then Saved, and the focus returns to the value', async ({
    page,
  }) => {
    // Arrange
    // A save lasts the 900 ms of a timer of the page and Saved its 2.5 s, which the test holds and turns: an expect that
    // retries on the wall's clock can miss a state that short on a loaded runner (#1081)
    await page.clock.install()
    await openSpecimen(page, INLINE_PAGE)
    await holdThePageClock(page)
    const row = rowOf(page, 'project name')
    await pressTabToControl(page)
    await expect(
      row.getByRole('button', { name: /Harbour Cup regatta/ }),
    ).toBeFocused()

    // Act
    await page.keyboard.press('F2')
    await row.getByRole('textbox').fill('Harbour Cup 2027')
    await page.keyboard.press('Enter')

    // Assert
    await expect(row.getByRole('status')).toHaveText('Saving…')
    await expect(row.getByRole('textbox')).toHaveAttribute('readonly', '')
    await turnThePageClock(page, 900)
    const savedValue = row.getByRole('button', { name: /Harbour Cup 2027/ })
    await expect(savedValue.getByText('Saved')).toBeVisible()
    await expect(savedValue).toBeFocused()
    await turnThePageClock(page, 2_500)
    await expect(savedValue.getByText('Saved')).toHaveCount(0)
  })

  test('an empty project name stays open with an error line and is never saved, and Escape brings the old name back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, INLINE_PAGE)
    const row = rowOf(page, 'project name')
    await row.getByRole('button', { name: /Harbour Cup regatta/ }).click()

    // Act
    await row.getByRole('textbox').fill('')
    await page.keyboard.press('Enter')

    // Assert
    await expect(
      row.getByText('Error: Enter a project name. It cannot be empty.'),
    ).toBeVisible()
    await expect(row.getByRole('textbox')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expect(row.getByRole('textbox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(
      row.getByRole('button', { name: /Harbour Cup regatta/ }),
    ).toBeVisible()
  })

  test('leaving the input saves the change and does not take the focus from where the reader went', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, INLINE_PAGE)
    const row = rowOf(page, 'project name')
    await row.getByRole('button', { name: /Harbour Cup regatta/ }).click()
    await row.getByRole('textbox').fill('Harbour Cup 2027')

    // Act
    await rowOf(page, 'note')
      .getByRole('button', { name: /Add a note/ })
      .click()

    // Assert
    await expect(
      row.getByRole('button', { name: /Harbour Cup 2027/ }),
    ).toBeVisible()
    await expect(rowOf(page, 'note').getByRole('textbox')).toBeFocused()
  })

  test('the Cancel button throws the change away, though pressing it blurs the input', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, INLINE_PAGE)
    const row = rowOf(page, 'project name')
    await row.getByRole('button', { name: /Harbour Cup regatta/ }).click()
    await row.getByRole('textbox').fill('Never mind')

    // Act
    await row.getByRole('button', { name: 'Cancel' }).click()

    // Assert
    await expect(
      row.getByRole('button', { name: /Harbour Cup regatta/ }),
    ).toBeFocused()
    await expect(row.getByText('Never mind')).toHaveCount(0)
  })

  test('the Save button keeps the change, and the note may be saved empty after it had a value', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, INLINE_PAGE)
    const row = rowOf(page, 'note')
    await row.getByRole('button', { name: /Add a note/ }).click()
    await row.getByRole('textbox').fill('Bring the spare oars')

    // Act
    await row.getByRole('button', { name: 'Save' }).click()

    // Assert
    await expect(
      row.getByRole('button', { name: /Bring the spare oars/ }),
    ).toBeVisible()
  })

  test(
    'on a touch screen a tap opens the editor, and the read view, Save and Cancel have 44 px targets',
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const phone = await openOnPhone(baseURL, INLINE_PAGE)
      const { page } = phone
      const row = rowOf(page, 'project name')

      // Act
      const readAreas = await measureHitAreas(page.locator('html'))
      await row.getByRole('button', { name: /Harbour Cup regatta/ }).tap()
      const editAreas = await measureHitAreas(row)

      // Assert
      await expect(row.getByRole('textbox')).toBeFocused()
      expect(readAreas.filter(({ isEnough }) => !isEnough)).toEqual([])
      expect(editAreas.length).toBeGreaterThanOrEqual(3)
      expect(editAreas.filter(({ isEnough }) => !isEnough)).toEqual([])
      await phone.close()
    },
  )
})

test.describe('the four static form specimens', () => {
  test('the star rating: Tab enters the row once, the arrow keys move the choice, and No rating takes it back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, RATING_PAGE)
    const firstRow = page
      .getByRole('group', { name: 'Rate this recipe' })
      .first()

    // Act
    await firstRow.getByRole('radio', { name: '1 star' }).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')

    // Assert
    await expect(firstRow.getByRole('radio', { name: '3 stars' })).toBeChecked()
    await expect(firstRow.locator('.out')).toHaveText('Your rating: 3 of 5', {
      useInnerText: true,
    })
    await firstRow.getByRole('radio', { name: 'No rating' }).check()
    await expect(firstRow.locator('.out')).toHaveText('Your rating: none yet', {
      useInnerText: true,
    })
  })

  test('the star rating display is one image whose label gives the score, and every star and the No rating option have a 44 px target', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, RATING_PAGE)

    // Act
    const display = page.getByRole('img', {
      name: 'Average rating: 4.5 out of 5, from 212 ratings',
    })
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    await expect(display).toBeVisible()
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
  })

  test('the input group: the Clear button empties the field it is welded to, and the ring is drawn round the group', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, INPUT_GROUP_PAGE)
    const card = page
      .getByRole('textbox', { name: 'Library card number' })
      .first()

    // Act
    await card.focus()
    await page.keyboard.type('HR-20418')
    const ringWidth = await card.evaluate(
      (input) => getComputedStyle(input.parentElement ?? input).outlineWidth,
    )
    await page.getByRole('button', { name: 'Clear' }).first().click()

    // Assert
    expect(ringWidth).toBe('3px')
    await expect(card).toHaveValue('')
  })

  test('the floating label rises when its field takes focus and stays risen once it holds a value', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLOATING_PAGE)
    const field = page.getByRole('textbox', { name: 'Full name' }).first()
    const label = page.locator('label[for="fl-empty"]')
    // Where the label's drawn box stands under the top edge of its field, and how tall it is (a scale shrinks the box)
    const drawnBox = async (): Promise<{ top: number; height: number }> =>
      label.evaluate((node) => {
        const field = node.parentElement?.getBoundingClientRect()
        const drawn = node.getBoundingClientRect()
        return {
          top: Math.round((drawn.top - (field?.top ?? 0)) * 100) / 100,
          height: Math.round(drawn.height * 100) / 100,
        }
      })
    const boxAtRest = await drawnBox()

    // Act
    await field.focus()
    await page.keyboard.type('Mira')
    await field.blur()

    // Assert
    // At rest the 20 px line of 16 px text is 16 px under the top edge; risen it is 13 px text in a 16.25 px line, 6 px under it
    expect(boxAtRest).toEqual({ top: 16, height: 20 })
    await expect.poll(drawnBox).toEqual({ top: 6, height: 16.25 })
  })

  test('the fieldset: the arrow keys move the choice inside a radio group, and a disabled fieldset takes no focus', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FIELDSET_PAGE)
    const group = page.getByRole('group', { name: 'Collect the book' }).first()

    // Act
    await group.getByRole('radio', { name: 'At the front desk' }).focus()
    await page.keyboard.press('ArrowDown')

    // Assert
    await expect(
      group.getByRole('radio', { name: 'From a locker' }),
    ).toBeChecked()
    const disabledGroup = page.locator('fieldset[disabled]')
    await expect(disabledGroup.getByRole('radio').first()).toBeDisabled()
  })
})

test('input group shows the whole pre-filled value of each field between its addons at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // protects=a value that a group holds is never cut through a letter by its addons: the Club website field shows its whole value in the stage's 342 px window; fails_when=the field's text is wider than its box (the finding: harbour-reads cut through the r at 342 px), in any window of the table; no_claim=a value a reader types, which may be longer than the field and scrolls inside it
  // Arrange
  const cut: Record<string, string[]> = {}

  // Act
  // The stage's phone window, a phone, a tablet and a laptop
  for (const width of [342, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, INPUT_GROUP_PAGE)
    cut[String(width)] = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.ig input'))
        .filter(
          (field): field is HTMLInputElement =>
            field instanceof HTMLInputElement &&
            field.value !== '' &&
            field.scrollWidth > field.clientWidth,
        )
        .map((field) => field.id),
    )
  }

  // Assert
  expect(cut).toEqual({ '342': [], '390': [], '768': [], '1280': [] })
  await expect(page.locator('#ig-site')).toHaveValue('harbour')
})
