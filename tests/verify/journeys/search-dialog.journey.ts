import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { journeyTest as test } from '../journey.ts'

/** A question in English that describes the Drawer without naming it. */
const ENGLISH_QUESTION = 'a panel that slides in from the side of the screen'

/** The same kind of question in Japanese. */
const JAPANESE_QUESTION = '画面の端から出てくるパネル'

/** The page the questions describe. */
const DRAWER = '/atlas/components/drawer'

/**
 * Asks the search dialog a question the way a reader types it, and reads the pages of the rows that answer it.
 *
 * The field is emptied first (an emptied field is answered at once, with "Browse by area"), so that the rows read are
 * the answer to this question and never to the one before. Called by the journeys below once the dialog is open and
 * its meaning file has arrived, so that the order on screen is the one a reader keeps (`DESIGN.md`, "Search").
 *
 * @param dialog - The open search dialog.
 * @param question - What the reader types.
 * @returns The addresses of the first three rows.
 *
 * @example
 * ```ts
 * await firstThreePages(dialog, 'drawer') // => ['/atlas/components/drawer', '/atlas/patterns/navigation-drawer', …]
 * ```
 */
async function firstThreePages(
  dialog: Locator,
  question: string,
): Promise<string[]> {
  const field = dialog.getByRole('combobox')
  const results = dialog.getByRole('group', { name: 'Results' })
  await field.fill('')
  await expect(results).toBeHidden()
  await field.fill(question)
  await expect(results).toBeVisible()
  const addresses = await results
    .getByRole('option')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('href') ?? ''))
  return addresses.slice(0, 3)
}

/**
 * Opens the home page and its search dialog the way the reader's device does, and waits for the dialog and for the
 * meaning file it fetches when it first opens, so that the order of the rows read next is the one a reader keeps.
 *
 * @param page - The page a journey drives.
 * @param press - The reader's own way to open the dialog: a key, or a tap on the top bar's Search.
 * @returns The open dialog.
 *
 * @example
 * ```ts
 * const dialog = await openSearch(page, () => page.keyboard.press('ControlOrMeta+k'))
 * ```
 */
async function openSearch(
  page: Page,
  press: () => Promise<void>,
): Promise<Locator> {
  await page.goto('/')
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  const meaning = page.waitForResponse((response) =>
    response.url().endsWith('/search-meaning.bin.gz'),
  )
  await press()
  await expect(dialog).toBeVisible()
  await meaning
  return dialog
}

test(
  'a reader opens search with the keyboard, describes a drawer in English and in Japanese, and finds Drawer among the first three rows each time, then opens its row',
  { tag: '@desktop' },
  async ({ page, evidence }) => {
    // Arrange
    const dialog = await openSearch(page, async () =>
      page.keyboard.press('ControlOrMeta+k'),
    )
    await evidence.capture('dialog-opened-by-keyboard', dialog)

    // Act
    const englishPages = await firstThreePages(dialog, ENGLISH_QUESTION)
    await evidence.capture('english-question-answered', dialog)
    const japanesePages = await firstThreePages(dialog, JAPANESE_QUESTION)
    await evidence.capture('japanese-question-answered', dialog)
    await dialog.locator(`[role="option"][href="${DRAWER}"]`).click()
    await expect(dialog).toBeHidden()
    await evidence.capture('drawer-opened-from-a-row')

    // Assert
    expect(englishPages).toContain(DRAWER)
    expect(japanesePages).toContain(DRAWER)
    await expect(page).toHaveURL(DRAWER)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Drawer' }),
    ).toBeVisible()
  },
)

test(
  'a reader on a phone taps Search, describes a drawer in Japanese and in English, and finds Drawer among the first three rows each time',
  { tag: '@touch' },
  async ({ page, evidence }) => {
    // Arrange
    const dialog = await openSearch(page, async () =>
      page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap(),
    )
    await evidence.capture('dialog-opened-by-tap', dialog)

    // Act
    const japanesePages = await firstThreePages(dialog, JAPANESE_QUESTION)
    await evidence.capture('japanese-question-answered', dialog)
    const englishPages = await firstThreePages(dialog, ENGLISH_QUESTION)
    await evidence.capture('english-question-answered', dialog)
    await dialog.getByRole('button', { name: 'Close' }).tap()
    await evidence.capture('dialog-closed')

    // Assert
    expect(japanesePages).toContain(DRAWER)
    expect(englishPages).toContain(DRAWER)
    await expect(dialog).toBeHidden()
  },
)
