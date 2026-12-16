import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/*
 * A static specimen runs no script, so nothing answers a form's submit, and a form with no `method` sent itself to its
 * own address: Enter in the search field's live fields loaded the specimen again at `?`, lost what was typed and dropped
 * the focus to the page's body, and so did Enter in the form sections' "Request form with errors" (#1064, the class of
 * #677), and Enter in the full-screen sections' field loaded `?#sp-s3`. Every form of a static specimen says
 * `method="dialog"`, which sends nothing outside a dialog (`DESIGN.md`, "A static specimen's form sends nothing";
 * `specimen-rules.test.ts` holds the markup).
 */

/** A live form of a static specimen, by its page and the selector that finds it. */
interface LiveForm {
  readonly variant: string
  readonly form: string
}

/** The live forms of the static specimens that hold a text field. */
const LIVE_FORMS: readonly LiveForm[] = [
  { variant: 'search-field--states', form: 'form[aria-label="Search, empty"]' },
  {
    variant: 'search-field--states',
    form: 'form[aria-label="Search, with text"]',
  },
  {
    variant: 'search-field--states',
    form: 'form[aria-label="Search, no result"]',
  },
  {
    variant: 'form--sections',
    form: 'form[aria-label="Plain sections request form"]',
  },
  {
    variant: 'form--sections',
    form: 'form[aria-label="Request form with errors"]',
  },
  { variant: 'form--sections', form: 'form[aria-label="Steps request form"]' },
  {
    variant: 'form--sections',
    form: 'form[aria-label="Accordion request form"]',
  },
  {
    variant: 'sign-in-page--states',
    form: 'form[aria-label="Sign in, empty"]',
  },
  { variant: 'scroll-snap--full-screen-sections', form: '#sp-s3 form' },
]

/** A field a reader types a line into, which a press of Enter in submits its form. */
const TEXT_FIELD =
  'input:is([type="text"], [type="search"], [type="email"], [type="password"], :not([type])):not([disabled], [readonly])'

// Each live form of a static specimen that holds a text field
for (const { variant, form } of LIVE_FORMS) {
  test(`Enter in the first field of ${form} on ${variant} keeps the page's address, what was typed and the focus (#1064)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, `/specimens/${variant}`)
    const input = page.locator(form).locator(TEXT_FIELD).first()
    const address = page.url()
    await input.click()
    await page.keyboard.press('End')
    await page.keyboard.type('q')
    const typed = await input.inputValue()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(input).toHaveValue(typed)
    await expect(input).toBeFocused()
    expect(page.url()).toBe(address)
  })
}
