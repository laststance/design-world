import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/** The address of the file the dialog fetches beside its index: the table of word vectors and the entries' vectors. */
const MEANING_FILE = '/search-meaning.bin.gz'

/** What the budget of #204 allows over the wire: 4.6 MB. */
const BUDGET_BYTES = 4_600_000

/**
 * A description of a switch. The words alone put the carousel first (a "control" with a "sliding" part); with the
 * meaning layer the switch is first. If a later round changes this order, take another question of
 * `lib/search-reviewers-questions.json` whose first row changes (`pnpm search:dev --words` and `pnpm search:dev`).
 */
const SWITCH_QUESTION =
  'a control with a sliding knob that enables or disables a feature'

/** The pages the question ranks first by the words alone, and by the words and the meaning. */
const FIRST_BY_WORDS = '/atlas/components/carousel'
const FIRST_BY_MEANING = '/atlas/components/switch'

/** The rows the dialog shows for a question: their routes, in order. */
async function rowsOf(dialog: Locator): Promise<string[]> {
  return dialog
    .getByRole('option')
    .evaluateAll((rows) =>
      rows.map((row) => row.getAttribute('href') ?? '').filter(Boolean),
    )
}

/**
 * Holds the answer of the meaning file until the test lets it go, so that the dialog is seen in the moments between
 * the words' answer and the fused one.
 *
 * @param page - The page.
 * @returns A function that lets the held answer through.
 */
async function holdMeaningFile(page: Page): Promise<() => void> {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**${MEANING_FILE}`, async (route) => {
    await gate
    await route.continue()
  })
  return release
}

/**
 * Opens the search dialog with the keyboard, and types the question into its field.
 *
 * @param page - The page, at an address.
 * @param question - What to type.
 * @returns The dialog.
 */
async function askInDialog(page: Page, question: string): Promise<Locator> {
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  await dialog.getByRole('combobox').fill(question)
  await answerIsShown(dialog)
  return dialog
}

/**
 * Waits until the dialog lists the answer to the question typed and no longer the pages it lists for an empty field
 * ("Popular"): the answer is the group "Results", which stands once the index is built and has ranked the question.
 *
 * @param dialog - The search dialog, with a question typed into its field.
 */
async function answerIsShown(dialog: Locator): Promise<void> {
  await expect(dialog.getByRole('group', { name: 'Results' })).toBeVisible()
  await expect(dialog.getByRole('option').first()).toBeVisible()
}

/** Waits until the dialog's client has read the meaning file, which it marks in the page's timeline. */
async function meaningIsRead(page: Page): Promise<void> {
  await page.waitForFunction(
    () => performance.getEntriesByName('blume-search-meaning-ready').length > 0,
  )
}

test.describe('the meaning layer of the search', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('is fetched when the dialog first opens and not by any page before, so that no page weighs more for it', async ({
    page,
  }) => {
    // Arrange
    const requested: string[] = []
    page.on('request', (request) => {
      // Only the meaning file's requests are of interest
      if (request.url().includes('search-meaning')) {
        requested.push(request.url())
      }
    })

    // Act
    await page.goto('/')
    await page.goto('/atlas/components/button')
    await page.waitForLoadState('networkidle')
    const beforeOpening = [...requested]
    await askInDialog(page, 'drawer')
    await meaningIsRead(page)

    // Assert
    expect(beforeOpening).toEqual([])
    expect(requested).toHaveLength(1)
  })

  test('is 4.6 MB or less over the wire and is a gzip file the dialog unzips itself', async ({
    page,
  }) => {
    // Arrange
    const response = await page.request.get(MEANING_FILE)

    // Act
    const body = await response.body()

    // Assert
    expect(response.ok()).toBe(true)
    expect(body.length).toBeLessThanOrEqual(BUDGET_BYTES)
    // The preview server and some hosts send the file with the encoding already undone
    const isStillGzip = body[0] === 0x1f && body[1] === 0x8b
    const isUnzipped = body.subarray(0, 5).toString('utf8') === 'DWSM1'
    expect(isStillGzip || isUnzipped).toBe(true)
  })

  test('shows the words’ list at once, then puts the same twelve rows in the fused order without the dialog or its list changing size', async ({
    page,
  }) => {
    // Arrange
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialog(page, SWITCH_QUESTION)
    const list = dialog.locator('[data-blume-search-results]')
    const wordsRows = await rowsOf(dialog)
    const dialogBefore = await dialog.boundingBox()
    const listBefore = await list.boundingBox()

    // Act
    release()
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      FIRST_BY_MEANING,
    )
    const fusedRows = await rowsOf(dialog)

    // Assert
    expect(wordsRows[0]).toBe(FIRST_BY_WORDS)
    expect(fusedRows).toHaveLength(wordsRows.length)
    expect(await dialog.boundingBox()).toEqual(dialogBefore)
    expect(await list.boundingBox()).toEqual(listBefore)
  })

  test('puts nothing out of place while motion is reduced: the same answer and the same boxes', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialog(page, SWITCH_QUESTION)
    const dialogBefore = await dialog.boundingBox()

    // Act
    release()
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      FIRST_BY_MEANING,
    )

    // Assert
    expect(await dialog.boundingBox()).toEqual(dialogBefore)
  })

  test('leaves the list as it is when the reader has moved in it with the arrow keys before the file arrives', async ({
    page,
  }) => {
    // Arrange
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialog(page, SWITCH_QUESTION)
    const wordsRows = await rowsOf(dialog)
    await page.keyboard.press('ArrowDown')
    await expect(dialog.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    )

    // Act
    release()
    await meaningIsRead(page)
    // A reorder, if one were to come, comes in the frame after the file is read
    await page.evaluate(
      async () => new Promise((resolve) => requestAnimationFrame(resolve)),
    )

    // Assert
    expect(await rowsOf(dialog)).toEqual(wordsRows)
    await expect(dialog.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('answers a question typed after the file has arrived in the fused order at once, and Enter opens the first row', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await meaningIsRead(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(SWITCH_QUESTION)
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      FIRST_BY_MEANING,
    )
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(new RegExp(`${FIRST_BY_MEANING}$`, 'u'))
  })

  test('keeps the pages the words found when the file arrives, so that a name typed alone does not list parts that only sound close to it', async ({
    page,
  }) => {
    // Arrange
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialog(page, 'drawer')
    const wordsRows = await rowsOf(dialog)

    // Act
    release()
    await meaningIsRead(page)
    // The fused list, if it differs, replaces the words' list in the frame after the file is read
    await page.evaluate(
      async () => new Promise((resolve) => requestAnimationFrame(resolve)),
    )
    const fusedRows = await rowsOf(dialog)

    // Assert
    const kept = fusedRows.filter((route) => wordsRows.includes(route))
    expect(wordsRows).toHaveLength(12)
    expect(fusedRows).toHaveLength(12)
    expect(kept.length).toBeGreaterThanOrEqual(10)
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      '/atlas/components/drawer',
    )
  })

  test('has no accessibility violation in the dialog with the fused list, with every row it lists', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await meaningIsRead(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog
      .getByRole('combobox')
      .fill('grey boxes that shimmer where the content will appear')
    await answerIsShown(dialog)

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('still says that nothing matches for a sentence of little words, since the layer never answers alone', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await meaningIsRead(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('the a of an')

    // Assert
    await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()
    await expect(dialog.getByRole('option')).toHaveCount(0)
  })
})

// The screens that a finger is the reader's pointer on: a phone, which is a mobile browser, and a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
]) {
  test.describe(`the meaning layer of the search on ${screen.name}`, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} a dialog opened by a tap puts the same rows in the fused order when the file arrives, without its box changing`, async ({
      page,
    }) => {
      // Arrange
      const release = await holdMeaningFile(page)
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill(SWITCH_QUESTION)
      await answerIsShown(dialog)
      const wordsRows = await rowsOf(dialog)
      const dialogBefore = await dialog.boundingBox()

      // Act
      release()
      await expect(dialog.getByRole('option').first()).toHaveAttribute(
        'href',
        FIRST_BY_MEANING,
      )
      const fusedRows = await rowsOf(dialog)

      // Assert
      expect(wordsRows[0]).toBe(FIRST_BY_WORDS)
      expect(fusedRows).toHaveLength(wordsRows.length)
      expect(await dialog.boundingBox()).toEqual(dialogBefore)
    })
  })
}
