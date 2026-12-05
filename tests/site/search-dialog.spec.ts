import { expect, test } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { entryStates } from './content-state.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** A query that no page of the site matches: it has no word the index knows. */
const MISS_QUERY = 'zxqvj kwpf'

/** A question typed as a sentence, with little words, a plural-free list of the words that matter, and a word still being typed. */
const LONG_QUESTION = 'little dot on an icon showing a number'

/** The words of {@link LONG_QUESTION} that the index keeps; a mark begins one of them, and none begins a little word. */
const QUESTION_WORDS = ['little', 'dot', 'on', 'icon', 'showing', 'number']

/** The addresses of the areas with an entry, in the Atlas's order of their folders' names, as the build links them. */
const LIVE_AREA_ADDRESSES = [
  ...new Set(entryStates().map(({ area }) => `/atlas/${area}`)),
].toSorted()

/** The screens the dialog is judged on: a phone, a tablet and a laptop. */
const WIDTHS = [390, 768, 1280]

test.describe('with a mouse and a keyboard', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the dialog names itself after the site, asks for a name or a description, and lists the areas with an entry before a word is typed', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')

    // Act
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Assert
    await expect(dialog.getByRole('combobox')).toHaveAttribute(
      'placeholder',
      'Search or describe a UI',
    )
    await expect(
      dialog.locator('[data-blume-search-results]').getByText('Browse by area'),
    ).toBeVisible()
    const rows = dialog.getByRole('option')
    await expect(rows).toHaveCount(LIVE_AREA_ADDRESSES.length)
    const addresses = await rows.evaluateAll((links) =>
      links.map(
        (link) => new URL(link.getAttribute('href') ?? '', 'http://x').pathname,
      ),
    )
    expect(addresses.toSorted()).toEqual(LIVE_AREA_ADDRESSES)
  })

  test('a search that finds nothing echoes the query, says what to try, and links each area with an entry, by a press of the mouse', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(MISS_QUERY)

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()
    await expect(miss.getByText('0 results for')).toHaveText(
      '0 results for "zxqvj kwpf"',
    )
    await expect(
      miss.getByText(
        'Nothing in the atlas is described with these words yet. Try other words, or browse instead.',
      ),
    ).toBeVisible()
    await expect(miss.getByText('Browse by area')).toBeVisible()
    const links = miss.getByRole('link')
    await expect(links).toHaveCount(LIVE_AREA_ADDRESSES.length)
    const addresses = await links.evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href')),
    )
    expect(addresses.toSorted()).toEqual(LIVE_AREA_ADDRESSES)
    // The results the miss replaces are not on the screen
    await expect(dialog.locator('[data-blume-search-grid]')).toBeHidden()
    await expect(dialog.getByRole('option')).toHaveCount(0)

    // Act
    await miss.getByRole('link', { name: /^Components/u }).click()

    // Assert
    await expect(page).toHaveURL(/\/atlas\/components$/u)
    await expect(dialog).toBeHidden()
  })

  test('a search that finds nothing offers its areas to the keyboard: Tab from the field reaches the first area, and Enter opens it', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    const firstArea = dialog
      .locator('[data-blume-search-miss]')
      .getByRole('link')
      .first()
    await expect(firstArea).toBeVisible()

    // Act
    await pressTab(page)

    // Assert
    await expect(firstArea).toBeFocused()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(/\/atlas\/[a-z-]+$/u)
  })

  test('the miss state goes when the reader types a word that finds something, and comes back for one that does not', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    await field.fill(MISS_QUERY)
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()

    // Act
    await field.fill('drawer')

    // Assert
    await expect(miss).toBeHidden()
    await expect(dialog.getByRole('option').first()).toBeVisible()

    // Act
    await field.fill(`${MISS_QUERY} qwzxv`)

    // Assert
    await expect(miss.getByText('0 results for')).toHaveText(
      '0 results for "zxqvj kwpf qwzxv"',
    )
  })

  test('the miss state shows a query of any length inside the dialog, which it never widens', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const longQuery = `zxqvj${'k'.repeat(300)}`

    // Act
    await dialog.getByRole('combobox').fill(longQuery)

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()
    const widths = await miss.evaluate((element) => ({
      scroll: element.scrollWidth,
      client: element.clientWidth,
    }))
    expect(widths.scroll).toBeLessThanOrEqual(widths.client)
  })

  test('the areas of the miss state are targets of 44 by 44 px or more under a mouse too', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()

    // Act
    const areas = await measureHitAreas(
      dialog.locator('[data-blume-search-miss]'),
    )

    // Assert
    expect(areas).toHaveLength(LIVE_AREA_ADDRESSES.length)
    expect(
      areas.filter((area) => !area.isEnough).map((area) => area.target),
    ).toEqual([])
  })

  test('a little word typed on the way to a longer one finds results and marks the words it begins, where a sentence of little words still finds nothing', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    const miss = dialog.locator('[data-blume-search-miss]')

    // Act
    await field.fill('an')

    // Assert
    await expect(dialog.getByRole('option').first()).toBeVisible()
    await expect(miss).toBeHidden()
    const marked = await dialog
      .locator('mark')
      .evaluateAll((marks) => marks.map((mark) => mark.textContent ?? ''))
    expect(marked.length).toBeGreaterThan(0)
    // Each mark begins with the two letters typed, and no little word of a text is marked
    expect(
      marked.filter((word) => !word.toLowerCase().startsWith('an')),
    ).toEqual([])
    expect(
      marked.filter((word) =>
        ['an', 'and', 'any', 'are', 'as'].includes(word.toLowerCase()),
      ),
    ).toEqual([])

    // Act
    await field.fill('the a of an')

    // Assert
    await expect(miss).toBeVisible()
  })

  test('the result marks stand on whole words the index matched: none on a little word of the question, none on the letters inside another word', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(LONG_QUESTION)
    await expect(dialog.getByRole('option').first()).toBeVisible()
    const marked = await dialog
      .locator('mark')
      .evaluateAll((marks) => marks.map((mark) => mark.textContent ?? ''))

    // Assert
    expect(marked.length).toBeGreaterThan(0)
    // Each mark begins a word of the question that the index keeps: "numbered" for "number", never "an" or "a"
    expect(
      marked.filter(
        (word) =>
          !QUESTION_WORDS.some((questionWord) =>
            word.toLowerCase().startsWith(questionWord),
          ),
      ),
    ).toEqual([])
    // A little word of the question is no mark, unless a word of the question is itself that word
    expect(
      marked.filter((word) =>
        ['a', 'an', 'the', 'in', 'that'].includes(word.toLowerCase()),
      ),
    ).toEqual([])
  })

  test('the marks pass the contrast of text: white on the border grey', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    const mark = dialog.locator('mark').first()
    await expect(mark).toBeVisible()
    const colours = await mark.evaluate((element) => ({
      ink: getComputedStyle(element).color,
      ground: getComputedStyle(element).backgroundColor,
    }))

    // Assert
    expect(colours).toEqual({
      ink: 'rgb(255, 255, 255)',
      ground: 'rgb(58, 58, 58)',
    })
  })

  test('the preview of an entry shows its definition, its other names, its near entries and its use each on a line of its own', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    const preview = await dialog
      .locator('[data-blume-search-preview]')
      .innerText()

    // Assert
    expect(preview).toMatch(/\nAlso called: /u)
    expect(preview).toMatch(/\nNot the same as:\nModal: /u)
    expect(preview).toMatch(/\nUsed for\nA list of orders/u)
  })

  test('the dialog is a panel of the palette: the second surface, the panel corners, no blur, and a scrim of black at 0.72', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await expect(dialog).toBeVisible()

    // Act
    const style = await dialog.evaluate((element) => ({
      ground: getComputedStyle(element).backgroundColor,
      radius: getComputedStyle(element).borderTopLeftRadius,
      blur: getComputedStyle(element).backdropFilter,
      scrim: getComputedStyle(element, '::backdrop').backgroundColor,
    }))

    // Assert
    expect(style).toEqual({
      ground: 'rgb(24, 24, 24)',
      radius: '22px',
      blur: 'none',
      scrim: 'color(srgb 0 0 0 / 0.72)',
    })
  })

  test('under a mouse the dialog shows the Esc key cap and no Close control, and its key hints', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')

    // Act
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Assert
    await expect(dialog.locator('kbd', { hasText: 'Esc' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeHidden()
    await expect(dialog.locator('[data-blume-search-hints]')).toBeVisible()
  })

  // Each screen, and on it each kind of answer: a word with results, a long question, and nothing found
  for (const width of WIDTHS) {
    // Each kind of answer, as a test of its own so that the one that fails names itself
    for (const [name, query] of [
      ['a word with results', 'drawer'],
      ['a long question with results', LONG_QUESTION],
      ['a query with no result', MISS_QUERY],
    ] as const) {
      test(`the page has no accessibility violations that axe finds with the search dialog open on ${name}, at ${String(width)} px`, async ({
        page,
      }) => {
        // Arrange
        // Without motion the page has arrived at once, and axe reads the colours as they end up
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height: 800 })
        await page.goto('/')
        await page.keyboard.press('Control+k')
        const dialog = page.getByRole('dialog', { name: 'Search Design World' })
        await dialog.getByRole('combobox').fill(query)
        // The answer is on the screen: a row, or the miss state
        await expect(
          dialog
            .locator('[role="option"], [data-blume-search-miss]:not([hidden])')
            .first(),
        ).toBeVisible()

        // Act
        const results = await axeResultsOf(page)

        // Assert
        expect(results.violations).toEqual([])
      })
    }
  }
})

// The screens that a finger is the reader's pointer on: a phone, which is a mobile browser, and a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
]) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} every control of the open dialog, with results, is a target that a finger presses over 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toBeVisible()
      await expect(
        dialog.getByRole('button', { name: 'Components' }),
      ).toBeVisible()

      // Act
      const areas = await measureHitAreas(dialog)

      // Assert
      // The field, the Close control, the filter chips and the rows are all there to be judged
      expect(areas.length).toBeGreaterThan(8)
      expect(
        areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      ).toEqual([])
    })

    test(`on ${screen.name} every control of the open dialog, before a word is typed, is a target that a finger presses over 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Act
      const areas = await measureHitAreas(dialog)

      // Assert
      expect(areas.length).toBeGreaterThan(LIVE_AREA_ADDRESSES.length)
      expect(
        areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      ).toEqual([])
    })

    test(`on ${screen.name} every control of the miss state is a target that a finger presses over 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()

      // Act
      const areas = await measureHitAreas(dialog)

      // Assert
      // The field, the Close control and every area
      expect(areas).toHaveLength(LIVE_AREA_ADDRESSES.length + 2)
      expect(
        areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      ).toEqual([])
    })

    test(`on ${screen.name} a tap on Close shuts the dialog and frees the page to scroll`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(page.locator('html')).toHaveAttribute(
        'data-blume-search-dialog-open',
        '',
      )

      // Act
      await dialog.getByRole('button', { name: 'Close' }).tap()

      // Assert
      await expect(dialog).toBeHidden()
      await expect(page.locator('html')).not.toHaveAttribute(
        'data-blume-search-dialog-open',
        '',
      )
    })

    test(`on ${screen.name} a tap on an area of the miss state opens that area`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      const area = dialog
        .locator('[data-blume-search-miss]')
        .getByRole('link', { name: /^Components/u })
      await expect(area).toBeVisible()
      expect((await hitAreaOf(area))?.isEnough).toBe(true)

      // Act
      await area.tap()

      // Assert
      await expect(page).toHaveURL(/\/atlas\/components$/u)
    })

    test(`on ${screen.name} the dialog shows no key cap or key hint, which name keys that a finger has not`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')

      // Act
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Assert
      await expect(dialog.locator('kbd:visible')).toHaveCount(0)
    })
  })
}
